const express = require('express');
const { Op } = require('sequelize');
const router = express.Router();

const { Post, User, Like, Comment, Follow, SavedPost, sequelize } = require('../models');
const { authenticateToken } = require('../middleware/auth');
const { uploadLimiter } = require('../middleware/rateLimiter');
const { sanitizeUploadParams } = require('../middleware/uploadSanitizer');
const { createPostValidation, createCommentValidation } = require('../middleware/validation');
const { asyncHandler } = require('../middleware/errorHandler');
const { uploadPostMedia } = require('../config/cloudinary');
const { extractUploadedUrl } = require('../utils/url');
const { recordPostMetric } = require('../utils/analytics');
const notificationService = require('../services/notificationService');

async function getFollowingIdSet(userId) {
    const rows = await Follow.findAll({
        where: { followerId: userId },
        attributes: ['followingId']
    });
    return new Set(rows.map(r => r.followingId));
}

async function canViewPost(post, viewerId) {
    if (!post) return false;
    if (post.userId === viewerId) return true;
    const owner = post.User || await User.findByPk(post.userId, { attributes: ['id', 'isPrivate'] });
    if (!owner) return false;
    if (!owner.isPrivate) return true;
    const follow = await Follow.findOne({
        where: { followerId: viewerId, followingId: owner.id },
        attributes: ['id']
    });
    return Boolean(follow);
}

async function hydratePostStatuses(posts, viewerId) {
    if (!posts.length) return [];
    const postIds = posts.map(p => p.id);

    const [likes, saves] = await Promise.all([
        Like.findAll({ where: { postId: { [Op.in]: postIds }, userId: viewerId }, attributes: ['postId'] }),
        SavedPost.findAll({ where: { postId: { [Op.in]: postIds }, userId: viewerId }, attributes: ['postId'] })
    ]);

    const likedSet = new Set(likes.map(l => l.postId));
    const savedSet = new Set(saves.map(s => s.postId));

    return posts.map(post => {
        const json = post.toJSON ? post.toJSON() : post;
        return {
            ...json,
            isLiked: likedSet.has(json.id),
            isSaved: savedSet.has(json.id)
        };
    });
}

// Get feed / explore / reels posts (paginated, privacy-filtered, batched)
router.get('/', authenticateToken, asyncHandler(async (req, res) => {
    const { category, mediaType, page = 1, limit = 20, sort = 'recent', scope = 'all' } = req.query;
    const currentUserId = req.user.id;
    const safeLimit = Math.min(Math.max(parseInt(limit, 10) || 20, 1), 50);
    const safePage = Math.max(parseInt(page, 10) || 1, 1);
    const offset = (safePage - 1) * safeLimit;

    const followingSet = await getFollowingIdSet(currentUserId);
    const allowedPrivateOwnerIds = [currentUserId, ...followingSet];

    const whereClause = {};
    if (scope === 'circle') {
        whereClause.userId = { [Op.in]: allowedPrivateOwnerIds };
    } else if (scope === 'discover') {
        whereClause.userId = { [Op.notIn]: [...followingSet] };
    }
    const requestingMusic = category === 'Music' || category === 'music' || mediaType === 'audio';
    if (category && category !== 'For You' && category !== 'All') {
        const categoryMap = {
            Videos: 'video',
            video: 'video',
            Reels: 'video',
            Music: 'music',
            music: 'music',
            Blogs: 'blog',
            blog: 'blog',
            Photos: 'post',
            Posts: 'post',
            post: 'post'
        };
        if (categoryMap[category]) {
            whereClause.category = categoryMap[category];
        }
    }

    if (mediaType && ['image', 'video', 'audio'].includes(mediaType)) {
        whereClause.mediaType = mediaType;
    }

    // Strictly isolate music tracks to the dedicated /music catalog
    if (!requestingMusic) {
        if (!whereClause.category) {
            whereClause.category = { [Op.ne]: 'music' };
        }
        if (!whereClause.mediaType) {
            whereClause.mediaType = { [Op.ne]: 'audio' };
        }
    }

    const order = sort === 'popular'
        ? [['likesCount', 'DESC'], ['createdAt', 'DESC']]
        : sort === 'discussed'
            ? [['commentsCount', 'DESC'], ['createdAt', 'DESC']]
            : [['createdAt', 'DESC']];

    const posts = await Post.findAll({
        where: whereClause,
        include: [{
            model: User,
            attributes: ['id', 'username', 'fullname', 'profilePic', 'isPrivate'],
            where: {
                [Op.or]: [
                    { isPrivate: false },
                    { id: { [Op.in]: allowedPrivateOwnerIds } }
                ]
            }
        }],
        order,
        limit: safeLimit,
        offset
    });

    const hydrated = await hydratePostStatuses(posts, currentUserId);
    res.json(hydrated);
}));

// Dedicated reels endpoint (video posts only)
router.get('/reels', authenticateToken, asyncHandler(async (req, res) => {
    const currentUserId = req.user.id;
    const safeLimit = Math.min(Math.max(parseInt(req.query.limit, 10) || 15, 1), 30);
    const safePage = Math.max(parseInt(req.query.page, 10) || 1, 1);
    const offset = (safePage - 1) * safeLimit;

    const followingSet = await getFollowingIdSet(currentUserId);
    const allowedPrivateOwnerIds = [currentUserId, ...followingSet];

    const posts = await Post.findAll({
        where: {
            [Op.or]: [{ category: 'video' }, { mediaType: 'video' }],
            mediaUrl: { [Op.ne]: null }
        },
        include: [{
            model: User,
            attributes: ['id', 'username', 'fullname', 'profilePic', 'isPrivate'],
            where: {
                [Op.or]: [
                    { isPrivate: false },
                    { id: { [Op.in]: allowedPrivateOwnerIds } }
                ]
            }
        }],
        order: [['createdAt', 'DESC']],
        limit: safeLimit,
        offset
    });

    res.json(await hydratePostStatuses(posts, currentUserId));
}));

// Create a new post
router.post(
    '/',
    authenticateToken,
    uploadLimiter,
    uploadPostMedia.any(),
    sanitizeUploadParams,
    createPostValidation,
    asyncHandler(async (req, res) => {
        const transaction = await sequelize.transaction();
        try {
            const { caption = '', category = 'post', songTitle } = req.body;
            const file = req.files && req.files.length > 0 ? req.files[0] : null;
            const isMusicUpload = category === 'music' || Boolean(file?.mimetype?.startsWith('audio'));

            if (isMusicUpload && !req.user.isAdmin) {
                await transaction.rollback();
                return res.status(403).json({ error: 'Only admins can upload music tracks' });
            }

            if (category !== 'blog' && !file) {
                await transaction.rollback();
                return res.status(400).json({ error: 'Please attach a media file for this post type' });
            }

            if (category === 'blog' && !caption.trim() && !file) {
                await transaction.rollback();
                return res.status(400).json({ error: 'Please write something for your blog post' });
            }

            let mediaUrl = null;
            let mediaType = 'image';

            if (file) {
                mediaUrl = extractUploadedUrl(file);
                if (!mediaUrl) {
                    await transaction.rollback();
                    return res.status(500).json({ error: 'Upload succeeded but no media URL was returned' });
                }
                if (file.mimetype.startsWith('video')) {
                    mediaType = 'video';
                } else if (file.mimetype.startsWith('audio')) {
                    mediaType = 'audio';
                }
            }

            const newPost = await Post.create({
                userId: req.user.id,
                mediaUrl,
                caption: caption.trim() || null,
                songTitle: category === 'music' && songTitle ? songTitle.trim() : null,
                category,
                mediaType: category === 'video' ? 'video' : (category === 'music' && file?.mimetype?.startsWith('audio') ? 'audio' : mediaType)
            }, { transaction });

            await User.increment('postsCount', { where: { id: req.user.id }, transaction });
            await transaction.commit();

            const fullPost = await Post.findByPk(newPost.id, {
                include: [{ model: User, attributes: ['id', 'username', 'fullname', 'profilePic', 'isPrivate'] }]
            });

            res.status(201).json({
                ...fullPost.toJSON(),
                isLiked: false,
                isSaved: false
            });
        } catch (err) {
            await transaction.rollback();
            throw err;
        }
    })
);

// Update post (owner only)
router.put('/:id', authenticateToken, createPostValidation, asyncHandler(async (req, res) => {
    const post = await Post.findByPk(Number(req.params.id), {
        include: [{ model: User, attributes: ['id', 'username', 'fullname', 'profilePic', 'isPrivate'] }]
    });
    if (!post) return res.status(404).json({ error: 'Post not found' });
    const isMusic = post.category === 'music' || post.mediaType === 'audio';
    if (isMusic ? !req.user.isAdmin : post.userId !== req.user.id) {
        return res.status(403).json({ error: isMusic ? 'Only admins can edit music tracks' : 'You can only edit your own posts' });
    }

    const { caption, songTitle } = req.body;
    const updates = {};
    if (caption !== undefined) updates.caption = caption.trim() || null;
    if (songTitle !== undefined && post.category === 'music') updates.songTitle = songTitle.trim() || null;

    await post.update(updates);
    const hydrated = await hydratePostStatuses([post], req.user.id);
    res.json(hydrated[0]);
}));

// Delete a post (owner only)
router.delete('/:id', authenticateToken, asyncHandler(async (req, res) => {
    const transaction = await sequelize.transaction();
    try {
        const post = await Post.findByPk(Number(req.params.id), { transaction });
        if (!post) {
            await transaction.rollback();
            return res.status(404).json({ error: 'Post not found' });
        }
        const isMusic = post.category === 'music' || post.mediaType === 'audio';
        if (isMusic ? !req.user.isAdmin : post.userId !== req.user.id) {
            await transaction.rollback();
            return res.status(403).json({ error: isMusic ? 'Only admins can delete music tracks' : 'You can only delete your own posts' });
        }

        await post.destroy({ transaction });
        const owner = await User.findByPk(req.user.id, { transaction });
        if (owner) {
            await owner.update({ postsCount: Math.max(0, (owner.postsCount || 0) - 1) }, { transaction });
        }

        await transaction.commit();
        res.json({ message: 'Post deleted successfully' });
    } catch (err) {
        await transaction.rollback();
        throw err;
    }
}));

// Get posts by user (respects privacy, paginated)
router.get('/user/:userId', authenticateToken, asyncHandler(async (req, res) => {
    const targetUserId = Number(req.params.userId);
    const targetUser = await User.findByPk(targetUserId, {
        attributes: ['id', 'username', 'profilePic', 'isPrivate']
    });
    if (!targetUser) return res.status(404).json({ error: 'User not found' });

    if (targetUser.isPrivate && targetUserId !== req.user.id) {
        const isFollowing = await Follow.findOne({
            where: { followerId: req.user.id, followingId: targetUserId }
        });
        if (!isFollowing) return res.json([]);
    }

    const posts = await Post.findAll({
        where: {
            userId: targetUserId,
            category: { [Op.ne]: 'music' },
            mediaType: { [Op.ne]: 'audio' }
        },
        include: [{ model: User, attributes: ['id', 'username', 'fullname', 'profilePic', 'isPrivate'] }],
        order: [['createdAt', 'DESC']]
    });

    res.json(await hydratePostStatuses(posts, req.user.id));
}));

// Get single post by ID
router.get('/:id', authenticateToken, asyncHandler(async (req, res) => {
    const post = await Post.findByPk(Number(req.params.id), {
        include: [{ model: User, attributes: ['id', 'username', 'fullname', 'profilePic', 'isPrivate'] }]
    });
    if (!post) return res.status(404).json({ error: 'Post not found' });

    if (!(await canViewPost(post, req.user.id))) {
        return res.status(403).json({ error: 'This post is from a private account' });
    }

    const hydrated = await hydratePostStatuses([post], req.user.id);
    res.json(hydrated[0]);
}));

// Track post view (feeds Analytics)
router.post('/:id/view', authenticateToken, asyncHandler(async (req, res) => {
    const post = await Post.findByPk(Number(req.params.id), {
        include: [{ model: User, attributes: ['id', 'isPrivate'] }]
    });
    if (!post) return res.status(404).json({ error: 'Post not found' });
    if (!(await canViewPost(post, req.user.id))) {
        return res.status(403).json({ error: 'This post is from a private account' });
    }

    if (post.userId !== req.user.id) {
        await post.increment('viewsCount');
        await recordPostMetric(post.id, 'views', 1);
    }
    res.json({ viewsCount: post.viewsCount + (post.userId !== req.user.id ? 1 : 0) });
}));

// Like / Unlike a post
router.post('/:id/like', authenticateToken, asyncHandler(async (req, res) => {
    const postId = Number(req.params.id);
    const userId = req.user.id;
    const transaction = await sequelize.transaction();

    try {
        const post = await Post.findByPk(postId, {
            include: [{ model: User, attributes: ['id', 'isPrivate'] }],
            transaction
        });
        if (!post) {
            await transaction.rollback();
            return res.status(404).json({ error: 'Post not found' });
        }
        if (!(await canViewPost(post, userId))) {
            await transaction.rollback();
            return res.status(403).json({ error: 'This post is from a private account' });
        }

        const existingLike = await Like.findOne({ where: { postId, userId }, transaction });
        let liked = false;

        if (existingLike) {
            await existingLike.destroy({ transaction });
            await post.update({ likesCount: Math.max(0, (post.likesCount || 0) - 1) }, { transaction });
            await recordPostMetric(postId, 'likes', -1, transaction);
        } else {
            await Like.create({ postId, userId }, { transaction });
            await post.update({ likesCount: (post.likesCount || 0) + 1 }, { transaction });
            await recordPostMetric(postId, 'likes', 1, transaction);
            liked = true;

            if (post.userId !== userId) {
                await notificationService.createNotification({
                    userId: post.userId,
                    actorId: userId,
                    type: 'like',
                    referenceId: postId,
                    payload: { postId, preview: post.mediaUrl || null }
                }, { transaction });
            }
        }

        await transaction.commit();
        const fresh = await Post.findByPk(postId, { attributes: ['likesCount'] });
        const likesCount = fresh?.likesCount ?? post.likesCount;

        const io = req.app.get('io');
        if (io) {
            io.to(`post_${postId}`).emit('post:like', { postId, likesCount, liked });
        }

        res.json({ liked, likesCount });
    } catch (err) {
        await transaction.rollback();
        throw err;
    }
}));

// Get users who liked a post
router.get('/:id/likes', authenticateToken, asyncHandler(async (req, res) => {
    const postId = Number(req.params.id);
    const post = await Post.findByPk(postId, {
        include: [{ model: User, attributes: ['id', 'isPrivate'] }]
    });
    if (!post) return res.status(404).json({ error: 'Post not found' });
    if (!(await canViewPost(post, req.user.id))) {
        return res.status(403).json({ error: 'This post is from a private account' });
    }

    const likes = await Like.findAll({
        where: { postId },
        include: [{ model: User, attributes: ['id', 'username', 'fullname', 'profilePic'] }],
        order: [['createdAt', 'DESC']]
    });

    const followingSet = await getFollowingIdSet(req.user.id);
    const users = likes
        .filter(l => l.User)
        .map(like => ({
            ...like.User.toJSON(),
            isFollowing: followingSet.has(like.User.id),
            isCurrentUser: like.User.id === req.user.id
        }));

    res.json(users);
}));

// Comment on a post
router.post('/:id/comments', authenticateToken, createCommentValidation, asyncHandler(async (req, res) => {
    const postId = Number(req.params.id);
    const userId = req.user.id;
    const text = req.body.text.trim();
    const transaction = await sequelize.transaction();

    try {
        const post = await Post.findByPk(postId, {
            include: [{ model: User, attributes: ['id', 'isPrivate'] }],
            transaction
        });
        if (!post) {
            await transaction.rollback();
            return res.status(404).json({ error: 'Post not found' });
        }
        if (!(await canViewPost(post, userId))) {
            await transaction.rollback();
            return res.status(403).json({ error: 'This post is from a private account' });
        }

        const stance = ['note', 'agree', 'counter', 'build'].includes(req.body.stance) ? req.body.stance : 'note';
        const rawTs = req.body.timestampSec;
        const timestampSec = rawTs !== null && rawTs !== undefined && rawTs !== '' && Number.isFinite(Number(rawTs))
            ? Math.max(0, Math.floor(Number(rawTs)))
            : null;

        const comment = await Comment.create({ postId, userId, text, stance, timestampSec }, { transaction });
        await post.update({ commentsCount: (post.commentsCount || 0) + 1 }, { transaction });
        await recordPostMetric(postId, 'comments', 1, transaction);

        if (post.userId !== userId) {
            await notificationService.createNotification({
                userId: post.userId,
                actorId: userId,
                type: 'comment',
                referenceId: postId,
                payload: { postId, text: text.slice(0, 80), preview: post.mediaUrl || null }
            }, { transaction });
        }

        await transaction.commit();

        const [fullComment, freshPost] = await Promise.all([
            Comment.findByPk(comment.id, {
                include: [{ model: User, attributes: ['id', 'username', 'fullname', 'profilePic'] }]
            }),
            Post.findByPk(postId, { attributes: ['commentsCount'] })
        ]);

        const io = req.app.get('io');
        if (io) {
            io.to(`post_${postId}`).emit('post:comment', {
                postId,
                commentsCount: freshPost?.commentsCount ?? post.commentsCount,
                comment: fullComment
            });
        }

        res.status(201).json(fullComment);
    } catch (err) {
        await transaction.rollback();
        throw err;
    }
}));

// Share a post (increment counter + track analytics)
router.post('/:id/share', authenticateToken, asyncHandler(async (req, res) => {
    const postId = Number(req.params.id);
    const transaction = await sequelize.transaction();
    try {
        const post = await Post.findByPk(postId, {
            include: [{ model: User, attributes: ['id', 'isPrivate'] }],
            transaction
        });
        if (!post) {
            await transaction.rollback();
            return res.status(404).json({ error: 'Post not found' });
        }
        if (!(await canViewPost(post, req.user.id))) {
            await transaction.rollback();
            return res.status(403).json({ error: 'This post is from a private account' });
        }

        const nextShares = (post.sharesCount || 0) + 1;
        await post.update({ sharesCount: nextShares }, { transaction });
        await recordPostMetric(postId, 'shares', 1, transaction);
        await transaction.commit();

        const io = req.app.get('io');
        if (io) {
            io.to(`post_${postId}`).emit('post:share', { postId, sharesCount: nextShares });
        }

        res.json({ sharesCount: nextShares });
    } catch (err) {
        await transaction.rollback();
        throw err;
    }
}));

// Save / Unsave a post
router.post('/:id/save', authenticateToken, asyncHandler(async (req, res) => {
    const postId = Number(req.params.id);
    const userId = req.user.id;
    const transaction = await sequelize.transaction();

    try {
        const post = await Post.findByPk(postId, {
            include: [{ model: User, attributes: ['id', 'isPrivate'] }],
            transaction
        });
        if (!post) {
            await transaction.rollback();
            return res.status(404).json({ error: 'Post not found' });
        }
        if (!(await canViewPost(post, userId))) {
            await transaction.rollback();
            return res.status(403).json({ error: 'This post is from a private account' });
        }

        const existingSave = await SavedPost.findOne({ where: { postId, userId }, transaction });
        let saved = false;
        if (existingSave) {
            await existingSave.destroy({ transaction });
        } else {
            await SavedPost.create({ postId, userId }, { transaction });
            saved = true;
        }

        await transaction.commit();
        res.json({ saved });
    } catch (err) {
        await transaction.rollback();
        throw err;
    }
}));

// Get comments for a post (now authenticated + privacy checked)
router.get('/:id/comments', authenticateToken, asyncHandler(async (req, res) => {
    const postId = Number(req.params.id);
    const post = await Post.findByPk(postId, {
        include: [{ model: User, attributes: ['id', 'isPrivate'] }]
    });
    if (!post) return res.status(404).json({ error: 'Post not found' });
    if (!(await canViewPost(post, req.user.id))) {
        return res.status(403).json({ error: 'This post is from a private account' });
    }

    const comments = await Comment.findAll({
        where: { postId },
        include: [{ model: User, attributes: ['id', 'username', 'fullname', 'profilePic'] }],
        order: [['createdAt', 'ASC']]
    });
    res.json(comments);
}));

// Delete a comment (verifies postId match; allowed for comment author or post owner)
router.delete('/:postId/comments/:commentId', authenticateToken, asyncHandler(async (req, res) => {
    const postId = Number(req.params.postId);
    const commentId = Number(req.params.commentId);
    const transaction = await sequelize.transaction();

    try {
        const comment = await Comment.findByPk(commentId, { transaction });
        if (!comment || comment.postId !== postId) {
            await transaction.rollback();
            return res.status(404).json({ error: 'Comment not found on this post' });
        }

        const post = await Post.findByPk(postId, { transaction });
        if (!post) {
            await transaction.rollback();
            return res.status(404).json({ error: 'Post not found' });
        }

        if (comment.userId !== req.user.id && post.userId !== req.user.id) {
            await transaction.rollback();
            return res.status(403).json({ error: 'Not authorized to delete this comment' });
        }

        await comment.destroy({ transaction });
        await post.update({ commentsCount: Math.max(0, (post.commentsCount || 0) - 1) }, { transaction });
        await recordPostMetric(postId, 'comments', -1, transaction);
        await transaction.commit();

        res.json({ message: 'Comment deleted successfully', commentsCount: Math.max(0, post.commentsCount - 1) });
    } catch (err) {
        await transaction.rollback();
        throw err;
    }
}));

module.exports = router;

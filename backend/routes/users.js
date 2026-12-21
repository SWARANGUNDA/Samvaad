const express = require('express');
const { Op, literal } = require('sequelize');
const router = express.Router();

const { User, Follow, FollowRequest, Notification, sequelize } = require('../models');
const { authenticateToken } = require('../middleware/auth');
const { asyncHandler } = require('../middleware/errorHandler');
const notificationService = require('../services/notificationService');

function escapeLike(str) {
    return str.replace(/[\\%_]/g, '\\$&');
}

async function attachFollowFlags(users, currentUserId) {
    if (!users.length) return [];
    const targetIds = users.map(u => u.id);

    const [follows, pendingRequests] = await Promise.all([
        Follow.findAll({
            where: { followerId: currentUserId, followingId: { [Op.in]: targetIds } },
            attributes: ['followingId']
        }),
        FollowRequest.findAll({
            where: { requesterId: currentUserId, targetId: { [Op.in]: targetIds }, status: 'pending' },
            attributes: ['targetId']
        })
    ]);

    const followingSet = new Set(follows.map(f => f.followingId));
    const pendingSet = new Set(pendingRequests.map(r => r.targetId));

    return users.map(user => {
        const json = user.toJSON ? user.toJSON() : user;
        return {
            ...json,
            isFollowing: followingSet.has(json.id),
            followRequestPending: pendingSet.has(json.id),
            isCurrentUser: json.id === currentUserId
        };
    });
}

// Search users (parameterized, case-insensitive, wildcard-safe)
router.get('/search', authenticateToken, asyncHandler(async (req, res) => {
    const raw = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    if (!raw) return res.json([]);

    const escaped = escapeLike(raw);
    const containsPattern = `%${escaped}%`;
    const prefixLower = `${escaped.toLowerCase()}%`;

    const users = await User.findAll({
        where: {
            id: { [Op.ne]: req.user.id },
            [Op.or]: [
                { username: { [Op.iLike]: containsPattern } },
                { fullname: { [Op.iLike]: containsPattern } }
            ]
        },
        attributes: ['id', 'username', 'fullname', 'profilePic', 'bio', 'isPrivate'],
        limit: 20,
        order: [
            [literal(`CASE WHEN LOWER("username") LIKE ${sequelize.escape(prefixLower)} THEN 0 ELSE 1 END`), 'ASC'],
            ['username', 'ASC']
        ]
    });

    // Attach follow flags in batch (no N+1)
    res.json(await attachFollowFlags(users, req.user.id));
}));

// Suggested users
router.get('/suggested', authenticateToken, asyncHandler(async (req, res) => {
    const users = await User.findAll({
        where: { id: { [Op.ne]: req.user.id } },
        attributes: ['id', 'username', 'fullname', 'profilePic', 'bio', 'isPrivate', 'followersCount'],
        limit: 12,
        order: sequelize.random()
    });

    res.json(await attachFollowFlags(users, req.user.id));
}));

// Followers + following combined (for ShareModal & AddMemberModal)
router.get('/followers-following', authenticateToken, asyncHandler(async (req, res) => {
    const userId = req.user.id;
    const [followers, following] = await Promise.all([
        Follow.findAll({ where: { followingId: userId }, attributes: ['followerId'] }),
        Follow.findAll({ where: { followerId: userId }, attributes: ['followingId'] })
    ]);

    const ids = [...new Set([
        ...followers.map(f => f.followerId),
        ...following.map(f => f.followingId)
    ])];

    if (ids.length === 0) return res.json([]);

    const users = await User.findAll({
        where: { id: { [Op.in]: ids } },
        attributes: ['id', 'username', 'fullname', 'profilePic']
    });

    res.json(users);
}));

// Pending incoming follow requests
router.get('/follow-requests', authenticateToken, asyncHandler(async (req, res) => {
    const requests = await FollowRequest.findAll({
        where: { targetId: req.user.id, status: 'pending' },
        include: [{
            model: User,
            as: 'Requester',
            attributes: ['id', 'username', 'fullname', 'profilePic']
        }],
        order: [['createdAt', 'DESC']]
    });

    res.json(requests);
}));

// Accept or decline a follow request
router.post('/follow-requests/:requestId/respond', authenticateToken, asyncHandler(async (req, res) => {
    const { action } = req.body;
    if (!['accept', 'decline'].includes(action)) {
        return res.status(400).json({ error: 'Action must be "accept" or "decline"' });
    }

    const transaction = await sequelize.transaction();
    try {
        const request = await FollowRequest.findOne({
            where: {
                id: Number(req.params.requestId),
                targetId: req.user.id,
                status: 'pending'
            },
            transaction
        });

        if (!request) {
            await transaction.rollback();
            return res.status(404).json({ error: 'Follow request not found' });
        }

        if (action === 'accept') {
            await request.update({ status: 'accepted' }, { transaction });
            const [, created] = await Follow.findOrCreate({
                where: { followerId: request.requesterId, followingId: req.user.id },
                transaction
            });
            if (created) {
                await User.increment('followersCount', { where: { id: req.user.id }, transaction });
                await User.increment('followingCount', { where: { id: request.requesterId }, transaction });
            }
            await notificationService.createNotification({
                userId: request.requesterId,
                actorId: req.user.id,
                type: 'follow',
                referenceId: req.user.id,
                payload: { username: req.user.username, userId: req.user.id, accepted: true }
            }, { transaction });
        } else {
            await request.update({ status: 'declined' }, { transaction });
        }

        await Notification.destroy({
            where: {
                userId: req.user.id,
                actorId: request.requesterId,
                type: 'follow_request'
            },
            transaction
        });

        await transaction.commit();
        res.json({ success: true, status: action === 'accept' ? 'accepted' : 'declined' });
    } catch (err) {
        await transaction.rollback();
        throw err;
    }
}));

// Update privacy setting
router.put('/privacy', authenticateToken, asyncHandler(async (req, res) => {
    const { isPrivate } = req.body;
    if (typeof isPrivate !== 'boolean') {
        return res.status(400).json({ message: 'isPrivate must be a boolean value' });
    }

    const user = await User.findByPk(req.user.id);
    if (!user) return res.status(404).json({ message: 'User not found' });

    user.isPrivate = isPrivate;
    await user.save();

    res.json({
        message: 'Privacy setting updated successfully',
        isPrivate: user.isPrivate
    });
}));

// List followers for a user (respects privacy)
router.get('/:userId/followers', authenticateToken, asyncHandler(async (req, res) => {
    const targetUserId = Number(req.params.userId);
    const targetUser = await User.findByPk(targetUserId, { attributes: ['id', 'isPrivate'] });
    if (!targetUser) return res.status(404).json({ error: 'User not found' });

    if (targetUser.isPrivate && targetUserId !== req.user.id) {
        const isFollowing = await Follow.findOne({
            where: { followerId: req.user.id, followingId: targetUserId }
        });
        if (!isFollowing) return res.status(403).json({ error: 'This account is private' });
    }

    const rows = await Follow.findAll({
        where: { followingId: targetUserId },
        attributes: ['followerId']
    });
    const ids = rows.map(r => r.followerId);
    if (ids.length === 0) return res.json([]);

    const users = await User.findAll({
        where: { id: { [Op.in]: ids } },
        attributes: ['id', 'username', 'fullname', 'profilePic', 'isPrivate']
    });

    res.json(await attachFollowFlags(users, req.user.id));
}));

// List following for a user (respects privacy)
router.get('/:userId/following', authenticateToken, asyncHandler(async (req, res) => {
    const targetUserId = Number(req.params.userId);
    const targetUser = await User.findByPk(targetUserId, { attributes: ['id', 'isPrivate'] });
    if (!targetUser) return res.status(404).json({ error: 'User not found' });

    if (targetUser.isPrivate && targetUserId !== req.user.id) {
        const isFollowing = await Follow.findOne({
            where: { followerId: req.user.id, followingId: targetUserId }
        });
        if (!isFollowing) return res.status(403).json({ error: 'This account is private' });
    }

    const rows = await Follow.findAll({
        where: { followerId: targetUserId },
        attributes: ['followingId']
    });
    const ids = rows.map(r => r.followingId);
    if (ids.length === 0) return res.json([]);

    const users = await User.findAll({
        where: { id: { [Op.in]: ids } },
        attributes: ['id', 'username', 'fullname', 'profilePic', 'isPrivate']
    });

    res.json(await attachFollowFlags(users, req.user.id));
}));

// Get user profile by ID
router.get('/:userId', authenticateToken, asyncHandler(async (req, res) => {
    const targetUserId = Number(req.params.userId);
    if (!Number.isInteger(targetUserId)) {
        return res.status(400).json({ error: 'Invalid user ID' });
    }

    const user = await User.findByPk(targetUserId, {
        attributes: ['id', 'username', 'fullname', 'profilePic', 'bio', 'isPrivate', 'postsCount', 'followersCount', 'followingCount', 'createdAt']
    });
    if (!user) return res.status(404).json({ error: 'User not found' });

    const [isFollowing, followsBack, pendingRequest] = await Promise.all([
        Follow.findOne({ where: { followerId: req.user.id, followingId: targetUserId } }),
        Follow.findOne({ where: { followerId: targetUserId, followingId: req.user.id } }),
        FollowRequest.findOne({ where: { requesterId: req.user.id, targetId: targetUserId, status: 'pending' } })
    ]);

    res.json({
        ...user.toJSON(),
        isFollowing: Boolean(isFollowing),
        followsBack: Boolean(followsBack),
        followRequestPending: Boolean(pendingRequest),
        isOwnProfile: targetUserId === req.user.id
    });
}));

// Follow / Unfollow / Request Follow
router.post('/:id/follow', authenticateToken, asyncHandler(async (req, res) => {
    const targetUserId = Number(req.params.id);
    const currentUserId = req.user.id;

    if (!Number.isInteger(targetUserId) || targetUserId === currentUserId) {
        return res.status(400).json({ error: 'Cannot follow yourself' });
    }

    const transaction = await sequelize.transaction();
    try {
        const targetUser = await User.findByPk(targetUserId, { transaction });
        if (!targetUser) {
            await transaction.rollback();
            return res.status(404).json({ error: 'User not found' });
        }

        const existingFollow = await Follow.findOne({
            where: { followerId: currentUserId, followingId: targetUserId },
            transaction
        });

        if (existingFollow) {
            await existingFollow.destroy({ transaction });
            const nextFollowers = Math.max(0, (targetUser.followersCount || 0) - 1);
            await targetUser.update({ followersCount: nextFollowers }, { transaction });
            const me = await User.findByPk(currentUserId, { transaction });
            if (me) {
                await me.update({ followingCount: Math.max(0, (me.followingCount || 0) - 1) }, { transaction });
            }
            await transaction.commit();
            return res.json({ isFollowing: false, followRequestPending: false, followersCount: nextFollowers });
        }

        // Handle private accounts with real follow request workflow
        if (targetUser.isPrivate) {
            const existingReq = await FollowRequest.findOne({
                where: { requesterId: currentUserId, targetId: targetUserId },
                transaction
            });

            if (existingReq && existingReq.status === 'pending') {
                await existingReq.destroy({ transaction });
                await Notification.destroy({
                    where: { userId: targetUserId, actorId: currentUserId, type: 'follow_request' },
                    transaction
                });
                await transaction.commit();
                return res.json({ isFollowing: false, followRequestPending: false, followersCount: targetUser.followersCount });
            }

            if (existingReq) {
                await existingReq.update({ status: 'pending' }, { transaction });
            } else {
                await FollowRequest.create({
                    requesterId: currentUserId,
                    targetId: targetUserId,
                    status: 'pending'
                }, { transaction });
            }

            await notificationService.createNotification({
                userId: targetUserId,
                actorId: currentUserId,
                type: 'follow_request',
                referenceId: currentUserId,
                payload: { username: req.user.username, userId: currentUserId }
            }, { transaction });

            await transaction.commit();
            return res.json({ isFollowing: false, followRequestPending: true, followersCount: targetUser.followersCount });
        }

        await Follow.create({ followerId: currentUserId, followingId: targetUserId }, { transaction });
        const nextFollowers = (targetUser.followersCount || 0) + 1;
        await targetUser.update({ followersCount: nextFollowers }, { transaction });
        await User.increment('followingCount', { where: { id: currentUserId }, transaction });

        await notificationService.createNotification({
            userId: targetUserId,
            actorId: currentUserId,
            type: 'follow',
            referenceId: currentUserId,
            payload: { username: req.user.username, userId: currentUserId }
        }, { transaction });

        await transaction.commit();
        res.json({ isFollowing: true, followRequestPending: false, followersCount: nextFollowers });
    } catch (err) {
        await transaction.rollback();
        throw err;
    }
}));

module.exports = router;

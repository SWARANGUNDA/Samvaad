const express = require('express');
const { Op } = require('sequelize');
const router = express.Router();

const { User, Post, Like, Comment, SavedPost } = require('../models');
const { authenticateToken } = require('../middleware/auth');
const { asyncHandler } = require('../middleware/errorHandler');

const POST_USER_INCLUDE = {
    model: Post,
    required: true,
    where: {
        category: { [Op.ne]: 'music' },
        mediaType: { [Op.ne]: 'audio' }
    },
    include: [{
        model: User,
        attributes: ['id', 'username', 'fullname', 'profilePic']
    }]
};

router.get('/liked', authenticateToken, asyncHandler(async (req, res) => {
    const liked = await Like.findAll({
        where: { userId: req.user.id },
        include: [POST_USER_INCLUDE],
        order: [['createdAt', 'DESC']],
        limit: 60
    });

    res.json(
        liked
            .filter(item => item.Post)
            .map(item => ({ ...item.Post.toJSON(), likedAt: item.createdAt, isLiked: true }))
    );
}));

router.get('/commented', authenticateToken, asyncHandler(async (req, res) => {
    const comments = await Comment.findAll({
        where: { userId: req.user.id },
        include: [POST_USER_INCLUDE],
        order: [['createdAt', 'DESC']],
        limit: 60
    });

    const uniquePosts = [];
    const seen = new Set();
    for (const comment of comments) {
        if (comment.Post && !seen.has(comment.postId)) {
            seen.add(comment.postId);
            uniquePosts.push({
                ...comment.Post.toJSON(),
                commentedAt: comment.createdAt,
                lastComment: comment.text
            });
        }
    }

    res.json(uniquePosts);
}));

router.get('/saved', authenticateToken, asyncHandler(async (req, res) => {
    const saved = await SavedPost.findAll({
        where: { userId: req.user.id },
        include: [POST_USER_INCLUDE],
        order: [['createdAt', 'DESC']],
        limit: 60
    });

    res.json(
        saved
            .filter(item => item.Post)
            .map(item => ({ ...item.Post.toJSON(), savedAt: item.createdAt, isSaved: true }))
    );
}));

module.exports = router;

const express = require('express');
const { Op } = require('sequelize');
const router = express.Router();

const { Post, PostAnalytics, Like, Comment } = require('../models');
const { authenticateToken } = require('../middleware/auth');
const { asyncHandler } = require('../middleware/errorHandler');

// Get creator analytics for current user
router.get('/posts', authenticateToken, asyncHandler(async (req, res) => {
    const userId = req.user.id;
    const rawDays = parseInt(req.query.days, 10);
    const days = Number.isFinite(rawDays) ? Math.min(Math.max(rawDays, 1), 365) : 7;

    const userPosts = await Post.findAll({
        where: { userId },
        attributes: ['id', 'caption', 'category', 'mediaType', 'mediaUrl', 'likesCount', 'commentsCount', 'sharesCount', 'viewsCount', 'createdAt'],
        order: [['likesCount', 'DESC']]
    });

    const postIds = userPosts.map(p => p.id);

    const endDate = new Date();
    const startDate = new Date();
    startDate.setDate(endDate.getDate() - (days - 1));
    startDate.setHours(0, 0, 0, 0);

    const dailyMap = {};
    for (let i = 0; i < days; i++) {
        const d = new Date(startDate);
        d.setDate(startDate.getDate() + i);
        const dateStr = d.toISOString().split('T')[0];
        dailyMap[dateStr] = { date: dateStr, likes: 0, comments: 0, shares: 0, views: 0 };
    }

    if (postIds.length === 0) {
        return res.json({
            summary: {
                totalLikes: 0,
                totalComments: 0,
                totalShares: 0,
                totalViews: 0,
                totalPosts: 0,
                engagementRate: 0
            },
            dailyData: Object.values(dailyMap),
            topPosts: []
        });
    }

    const startDateStr = startDate.toISOString().split('T')[0];

    const [analyticsRows, recentLikes, recentComments] = await Promise.all([
        PostAnalytics.findAll({
            where: { postId: { [Op.in]: postIds }, date: { [Op.gte]: startDateStr } }
        }),
        Like.findAll({
            where: { postId: { [Op.in]: postIds }, createdAt: { [Op.gte]: startDate } },
            attributes: ['createdAt']
        }),
        Comment.findAll({
            where: { postId: { [Op.in]: postIds }, createdAt: { [Op.gte]: startDate } },
            attributes: ['createdAt']
        })
    ]);

    // Seed likes/comments from authoritative tables (handles pre-existing posts cleanly)
    for (const like of recentLikes) {
        const dateStr = new Date(like.createdAt).toISOString().split('T')[0];
        if (dailyMap[dateStr]) dailyMap[dateStr].likes += 1;
    }
    for (const comment of recentComments) {
        const dateStr = new Date(comment.createdAt).toISOString().split('T')[0];
        if (dailyMap[dateStr]) dailyMap[dateStr].comments += 1;
    }

    // Add real shares & views from PostAnalytics daily buckets
    for (const row of analyticsRows) {
        if (dailyMap[row.date]) {
            dailyMap[row.date].shares += row.shares || 0;
            dailyMap[row.date].views += row.views || 0;
        }
    }

    const totalLikes = userPosts.reduce((sum, p) => sum + (p.likesCount || 0), 0);
    const totalComments = userPosts.reduce((sum, p) => sum + (p.commentsCount || 0), 0);
    const totalShares = userPosts.reduce((sum, p) => sum + (p.sharesCount || 0), 0);
    const totalViews = userPosts.reduce((sum, p) => sum + (p.viewsCount || 0), 0);

    const interactions = totalLikes + totalComments + totalShares;
    const engagementRate = totalViews > 0
        ? Number(((interactions / totalViews) * 100).toFixed(1))
        : 0;

    const topPosts = userPosts.slice(0, 5).map(p => ({
        id: p.id,
        caption: p.caption || `${p.category} post`,
        category: p.category,
        mediaType: p.mediaType,
        mediaUrl: p.mediaUrl,
        likesCount: p.likesCount || 0,
        commentsCount: p.commentsCount || 0,
        sharesCount: p.sharesCount || 0,
        viewsCount: p.viewsCount || 0
    }));

    res.json({
        summary: {
            totalLikes,
            totalComments,
            totalShares,
            totalViews,
            totalPosts: postIds.length,
            engagementRate
        },
        dailyData: Object.values(dailyMap),
        topPosts
    });
}));

module.exports = router;

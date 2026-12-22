const express = require('express');
const router = express.Router();

const { authenticateToken } = require('../middleware/auth');
const { uploadLimiter } = require('../middleware/rateLimiter');
const { sanitizeUploadParams } = require('../middleware/uploadSanitizer');
const { asyncHandler } = require('../middleware/errorHandler');
const { uploadChatMedia } = require('../config/cloudinary');
const { extractUploadedUrl } = require('../utils/url');
const leftListService = require('../services/leftListService');
const chatService = require('../services/chatService');
const PresenceService = require('../services/presenceService');

// Upload chat media
router.post(
    '/upload',
    authenticateToken,
    uploadLimiter,
    uploadChatMedia.single('file'),
    sanitizeUploadParams,
    asyncHandler(async (req, res) => {
        if (!req.file) return res.status(400).json({ error: 'No file uploaded' });
        const url = extractUploadedUrl(req.file);
        if (!url) return res.status(500).json({ error: 'Upload succeeded but no URL was returned' });

        const cleanType = (req.file.mimetype || '').split(';')[0].trim().toLowerCase();
        res.json({ url, type: cleanType });
    })
);

// Get chat sidebar list with online presence
router.get('/list', authenticateToken, asyncHandler(async (req, res) => {
    const list = await leftListService.getLeftList(req.user.id);

    const userIds = list
        .filter(item => item.type === 'direct' && item.user)
        .map(item => item.user.id);

    if (userIds.length > 0) {
        const onlineStatusMap = await PresenceService.getOnlineStatusMap(userIds);
        list.forEach(item => {
            if (item.type === 'direct' && item.user) {
                item.user.isOnline = Boolean(onlineStatusMap[item.user.id]);
            }
        });
    }

    res.json(list);
}));

// Get messages for a conversation (membership verified)
router.get('/:conversationId/messages', authenticateToken, asyncHandler(async (req, res) => {
    const conversationId = Number(req.params.conversationId);
    const allowed = await chatService.isMember(conversationId, req.user.id);
    if (!allowed) {
        return res.status(403).json({ error: 'You are not a member of this conversation' });
    }

    const messages = await chatService.getMessages(conversationId, {
        limit: req.query.limit || 50,
        offset: req.query.offset || 0,
        order: 'DESC'
    });
    res.json(messages);
}));

module.exports = router;

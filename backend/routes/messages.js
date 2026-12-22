const express = require('express');
const { Op } = require('sequelize');
const router = express.Router();

const { User, Message, Conversation, GroupMember } = require('../models');
const { authenticateToken } = require('../middleware/auth');
const { sendMessageValidation } = require('../middleware/validation');
const { asyncHandler } = require('../middleware/errorHandler');
const chatService = require('../services/chatService');
const notificationService = require('../services/notificationService');

// Get all conversations for current user
router.get('/conversations', authenticateToken, asyncHandler(async (req, res) => {
    const userId = req.user.id;
    const user = await User.findByPk(userId, {
        include: [{
            model: Conversation,
            include: [
                {
                    model: User,
                    attributes: ['id', 'username', 'profilePic', 'fullname'],
                    required: false
                },
                {
                    model: Message,
                    as: 'LastMessage',
                    required: false,
                    attributes: ['id', 'text', 'mediaType', 'sharedPostId', 'senderId', 'createdAt']
                }
            ]
        }]
    });

    if (!user) return res.json([]);

    const formatted = user.Conversations.map(conv => {
        const otherUser = conv.type === 'direct'
            ? conv.Users.find(u => u.id !== userId) || null
            : null;
        return {
            id: conv.id,
            type: conv.type,
            groupName: conv.groupName,
            groupIcon: conv.groupIcon,
            otherUser,
            lastMessage: conv.LastMessage ? {
                id: conv.LastMessage.id,
                text: conv.LastMessage.text,
                mediaType: conv.LastMessage.mediaType,
                sharedPostId: conv.LastMessage.sharedPostId,
                senderId: conv.LastMessage.senderId,
                createdAt: conv.LastMessage.createdAt
            } : null,
            updatedAt: conv.lastMessageAt || conv.updatedAt
        };
    });

    formatted.sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
    res.json(formatted);
}));

// Get total unread message count (SQL COUNT, includes groups)
router.get('/unread-count', authenticateToken, asyncHandler(async (req, res) => {
    const count = await chatService.getUnreadTotal(req.user.id);
    res.json({ count });
}));

// Reset all unread messages to read for current user
router.put('/reset-all-read', authenticateToken, asyncHandler(async (req, res) => {
    const userId = req.user.id;
    const now = new Date();
    const user = await User.findByPk(userId, {
        include: [{ model: Conversation, attributes: ['id', 'type'] }]
    });

    if (!user) return res.json({ success: true, updatedCount: 0 });

    let totalUpdated = 0;
    for (const conv of user.Conversations) {
        if (conv.type === 'group') {
            await GroupMember.update(
                { lastReadAt: now },
                { where: { conversationId: conv.id, userId, leftAt: null } }
            );
        } else {
            const [cnt] = await Message.update(
                { status: 'read', readAt: now },
                { where: { conversationId: conv.id, senderId: { [Op.ne]: userId }, status: { [Op.ne]: 'read' } } }
            );
            totalUpdated += cnt;
        }
    }

    const io = req.app.get('io');
    if (io) io.to(`user_${userId}`).emit('message:count:update', { count: 0 });

    res.json({ success: true, updatedCount: totalUpdated });
}));

// Start or get direct conversation with a user
router.post('/conversations', authenticateToken, asyncHandler(async (req, res) => {
    const targetUserId = Number(req.body.targetUserId);
    const conversation = await chatService.findOrCreateDirectConversation(req.user.id, targetUserId);
    res.json({ conversationId: conversation.id });
}));

// Get messages for a conversation (membership verified, paginated)
router.get('/conversations/:id/messages', authenticateToken, asyncHandler(async (req, res) => {
    const conversationId = Number(req.params.id);
    const allowed = await chatService.isMember(conversationId, req.user.id);
    if (!allowed) {
        return res.status(403).json({ error: 'You are not a member of this conversation' });
    }

    const messages = await chatService.getMessages(conversationId, {
        limit: req.query.limit || 50,
        offset: req.query.offset || 0,
        order: 'ASC'
    });
    res.json(messages);
}));

// Mark messages as read (membership verified)
router.put('/conversations/:id/mark-read', authenticateToken, asyncHandler(async (req, res) => {
    const conversationId = Number(req.params.id);
    const updatedCount = await chatService.markConversationRead(conversationId, req.user.id);

    const io = req.app.get('io');
    if (io) {
        const unreadCount = await chatService.getUnreadTotal(req.user.id);
        io.to(`user_${req.user.id}`).emit('message:count:update', { count: unreadCount });
        if (updatedCount > 0) {
            io.to(`conversation_${conversationId}`).emit('conversation:read', {
                conversationId,
                readBy: req.user.id,
                readAt: new Date().toISOString()
            });
        }
    }

    res.json({ success: true, updatedCount });
}));

// Send a message (membership verified, supports text, media, voice notes, replies, sharedPostId)
router.post('/conversations/:id/messages', authenticateToken, sendMessageValidation, asyncHandler(async (req, res) => {
    const conversationId = Number(req.params.id);
    const { text, mediaUrl, mediaType, sharedPostId, replyToId, attachments } = req.body;

    if (!text?.trim() && !mediaUrl && !sharedPostId) {
        return res.status(400).json({ error: 'Message must contain text, media, or a shared post' });
    }

    const { message: fullMessage, conversation } = await chatService.sendMessage({
        senderId: req.user.id,
        conversationId,
        text,
        mediaUrl,
        mediaType,
        sharedPostId,
        replyToId,
        attachments
    });

    const memberIds = await chatService.getConversationMemberIds(conversation.id);
    const io = req.app.get('io');
    const isVoice = Array.isArray(fullMessage.attachments) && fullMessage.attachments.some(a => a && a.type === 'voice');
    const preview = text?.trim()
        ? text.trim().slice(0, 80)
        : (sharedPostId ? 'Shared a post' : (isVoice ? 'Sent a voice note' : 'Sent an attachment'));

    for (const memberId of memberIds) {
        if (io) {
            io.to(`user_${memberId}`).emit('message:new', fullMessage);
        }
        if (memberId !== req.user.id) {
            const unreadCount = await chatService.getUnreadTotal(memberId);
            if (io) {
                io.to(`user_${memberId}`).emit('message:count:update', { count: unreadCount });
            }
            await notificationService.createNotification({
                userId: memberId,
                actorId: req.user.id,
                type: 'message',
                referenceId: conversation.id,
                payload: {
                    text: preview,
                    conversationId: conversation.id,
                    messageId: fullMessage.id,
                    senderUsername: req.user.username
                }
            });
        }
    }

    if (io) {
        io.to(`conversation_${conversation.id}`).emit('message:new', fullMessage);
    }

    res.status(201).json(fullMessage);
}));

module.exports = router;

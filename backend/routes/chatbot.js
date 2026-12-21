const express = require('express');
const router = express.Router();

const { authenticateToken } = require('../middleware/auth');
const ChatbotConversation = require('../models/ChatbotConversation');
const chatbotService = require('../services/chatbotService');
const { chatbotLimiter } = require('../middleware/rateLimiter');
const { chatbotMessageValidation, elaborateSuggestionValidation } = require('../middleware/validation');
const { asyncHandler } = require('../middleware/errorHandler');

// Send message to Bittu AI companion
router.post('/message', authenticateToken, chatbotLimiter, chatbotMessageValidation, asyncHandler(async (req, res) => {
    const userId = req.user.id;
    const text = req.body.message.trim();

    await ChatbotConversation.create({ userId, message: text, sender: 'user' });

    const recent = await ChatbotConversation.findAll({
        where: { userId },
        order: [['createdAt', 'DESC']],
        limit: 10
    });
    const contextHistory = recent.reverse();

    const { text: botResponse, isFallback } = await chatbotService.generateResponse(text, contextHistory);

    const botMessage = await ChatbotConversation.create({
        userId,
        message: botResponse,
        sender: 'bot',
        metadata: { isFallback }
    });

    res.json({
        success: true,
        isFallback,
        message: botMessage,
        response: botResponse
    });
}));

// Generate content ideas for a topic
router.post('/content-suggestions', authenticateToken, chatbotLimiter, chatbotMessageValidation, asyncHandler(async (req, res) => {
    const { text, isFallback } = await chatbotService.generateContentSuggestions(req.body.message.trim());
    res.json({ success: true, isFallback, response: text });
}));

// Get trending topics
router.get('/trending-topics', authenticateToken, chatbotLimiter, asyncHandler(async (_req, res) => {
    const { text, isFallback } = await chatbotService.generateTrendingTopics();
    res.json({ success: true, isFallback, response: text });
}));

// Elaborate a specific content idea
router.post('/elaborate-suggestion', authenticateToken, chatbotLimiter, elaborateSuggestionValidation, asyncHandler(async (req, res) => {
    const { text, isFallback } = await chatbotService.elaborateContentSuggestion(req.body.suggestion.trim());
    res.json({ success: true, isFallback, analysis: text });
}));

// Quick starter suggestions
router.get('/suggestions', authenticateToken, (_req, res) => {
    res.json({
        success: true,
        suggestions: [
            'Give me 3 creative Reel ideas for this weekend',
            'Help me write a catchy caption for a sunset photo',
            'How can I grow engagement on Samvaad?',
            'Suggest a topic for my next blog post',
            'What can you help me with?'
        ]
    });
});

// Get latest conversation history (newest N rows in chronological order)
router.get('/history', authenticateToken, asyncHandler(async (req, res) => {
    const rawLimit = parseInt(req.query.limit, 10);
    const limit = Number.isFinite(rawLimit) ? Math.min(Math.max(rawLimit, 1), 100) : 50;

    const latest = await ChatbotConversation.findAll({
        where: { userId: req.user.id },
        order: [['createdAt', 'DESC']],
        limit
    });

    res.json({
        success: true,
        history: latest.reverse()
    });
}));

// Summarize a post's stance dialogue thread
router.post('/summarize-thread', authenticateToken, chatbotLimiter, asyncHandler(async (req, res) => {
    const { Post, Comment, User } = require('../models');
    const postId = Number(req.body.postId);
    if (!Number.isInteger(postId) || postId < 1) {
        return res.status(400).json({ error: 'Valid postId is required' });
    }

    const post = await Post.findByPk(postId, { attributes: ['id', 'caption', 'category'] });
    if (!post) return res.status(404).json({ error: 'Post not found' });

    const comments = await Comment.findAll({
        where: { postId },
        include: [{ model: User, attributes: ['username'] }],
        order: [['createdAt', 'ASC']],
        limit: 40
    });

    const lines = comments.map((c) => {
        const tag = c.stance && c.stance !== 'note' ? `[${c.stance.toUpperCase()}] ` : '';
        return `@${c.User?.username || 'member'}: ${tag}${c.text}`;
    });

    const { text, isFallback } = await chatbotService.summarizeTranscript(
        'thread',
        post.caption || `${post.category} post`,
        lines
    );

    res.json({ success: true, summary: text, isFallback, count: comments.length });
}));

// Catch-me-up summary for a DM or group chat room
router.post('/summarize-conversation', authenticateToken, chatbotLimiter, asyncHandler(async (req, res) => {
    const { Message, User, Conversation } = require('../models');
    const chatService = require('../services/chatService');
    const conversationId = Number(req.body.conversationId);
    if (!Number.isInteger(conversationId) || conversationId < 1) {
        return res.status(400).json({ error: 'Valid conversationId is required' });
    }

    const allowed = await chatService.isMember(conversationId, req.user.id);
    if (!allowed) return res.status(403).json({ error: 'Not a member of this conversation' });

    const conv = await Conversation.findByPk(conversationId, { attributes: ['id', 'type', 'groupName'] });
    const latest = await Message.findAll({
        where: { conversationId },
        include: [{ model: User, as: 'Sender', attributes: ['username'] }],
        order: [['createdAt', 'DESC']],
        limit: 40
    });

    const lines = latest
        .reverse()
        .filter((m) => m.text)
        .map((m) => `@${m.Sender?.username || 'member'}: ${m.text}`);

    const { text, isFallback } = await chatbotService.summarizeTranscript(
        'chat',
        conv?.groupName || 'Direct conversation',
        lines
    );

    res.json({ success: true, summary: text, isFallback, count: lines.length });
}));

// Clear chat history
router.delete('/clear', authenticateToken, asyncHandler(async (req, res) => {
    await ChatbotConversation.destroy({ where: { userId: req.user.id } });
    res.json({ success: true, message: 'Chat history cleared' });
}));

module.exports = router;

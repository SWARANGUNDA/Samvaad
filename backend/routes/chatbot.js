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

// Clear chat history
router.delete('/clear', authenticateToken, asyncHandler(async (req, res) => {
    await ChatbotConversation.destroy({ where: { userId: req.user.id } });
    res.json({ success: true, message: 'Chat history cleared' });
}));

module.exports = router;

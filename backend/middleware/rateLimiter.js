const rateLimit = require('express-rate-limit');

const isDev = process.env.NODE_ENV !== 'production';

// General API rate limiter
const apiLimiter = rateLimit({
    windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS || String(15 * 60 * 1000), 10),
    max: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS || (isDev ? '2000' : '600'), 10),
    message: { error: 'Too many requests from this IP, please try again later.' },
    standardHeaders: true,
    legacyHeaders: false
});

// Strict limiter for authentication & password reset endpoints
const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: isDev ? 50 : 15,
    message: { error: 'Too many authentication attempts. Please try again after 15 minutes.' },
    standardHeaders: true,
    legacyHeaders: false,
    skipSuccessfulRequests: true
});

// Chatbot / AI studio limiter
const chatbotLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 30,
    message: { error: 'You are sending AI requests too quickly. Please slow down.' },
    standardHeaders: true,
    legacyHeaders: false
});

// Upload limiter
const uploadLimiter = rateLimit({
    windowMs: 60 * 60 * 1000,
    max: isDev ? 200 : 60,
    message: { error: 'Too many uploads, please try again later.' },
    standardHeaders: true,
    legacyHeaders: false
});

module.exports = {
    apiLimiter,
    authLimiter,
    chatbotLimiter,
    uploadLimiter
};

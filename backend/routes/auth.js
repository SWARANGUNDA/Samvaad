const express = require('express');
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const { Op } = require('sequelize');
const router = express.Router();

const { User, LoginActivity, PasswordResetToken } = require('../models');
const { authenticateToken, signToken } = require('../middleware/auth');
const { authLimiter, uploadLimiter } = require('../middleware/rateLimiter');
const {
    signupValidation,
    loginValidation,
    changePasswordValidation,
    forgotPasswordValidation,
    resetPasswordValidation,
    updateProfileValidation
} = require('../middleware/validation');
const { asyncHandler } = require('../middleware/errorHandler');
const { sanitizeUploadParams } = require('../middleware/uploadSanitizer');
const { uploadAvatar } = require('../config/cloudinary');
const { extractUploadedUrl } = require('../utils/url');
const { sendPasswordResetEmail } = require('../utils/email');

function sanitizeUser(user) {
    return {
        id: user.id,
        username: user.username,
        email: user.email,
        fullname: user.fullname,
        profilePic: user.profilePic,
        bio: user.bio,
        postsCount: user.postsCount || 0,
        followersCount: user.followersCount || 0,
        followingCount: user.followingCount || 0,
        isPrivate: Boolean(user.isPrivate),
        isAdmin: Boolean(user.isAdmin),
        createdAt: user.createdAt
    };
}

// Register
router.post('/register', authLimiter, signupValidation, asyncHandler(async (req, res) => {
    const { username, email, password, fullname } = req.body;

    const existing = await User.findOne({
        where: {
            [Op.or]: [
                { username: { [Op.iLike]: username } },
                { email: { [Op.iLike]: email } }
            ]
        }
    });

    if (existing) {
        return res.status(409).json({ message: 'An account with that username or email already exists' });
    }

    const hashedPassword = await bcrypt.hash(password, 12);
    const user = await User.create({
        username,
        email: email.toLowerCase(),
        password: hashedPassword,
        fullname: fullname || username
    });

    const token = signToken(user);

    res.status(201).json({
        message: 'User registered successfully',
        token,
        user: sanitizeUser(user)
    });
}));

// Login (supports username OR email)
router.post('/login', authLimiter, loginValidation, asyncHandler(async (req, res) => {
    const { username, password } = req.body;

    const user = await User.findOne({
        where: {
            [Op.or]: [
                { username: { [Op.iLike]: username } },
                { email: { [Op.iLike]: username } }
            ]
        }
    });

    if (!user) {
        return res.status(401).json({ message: 'Invalid credentials' });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
        return res.status(401).json({ message: 'Invalid credentials' });
    }

    const userAgent = req.headers['user-agent'] || '';
    const deviceType = /mobile/i.test(userAgent) ? 'Mobile' : /tablet/i.test(userAgent) ? 'Tablet' : 'Desktop';

    await LoginActivity.create({
        userId: user.id,
        loginTime: new Date(),
        ipAddress: req.ip || null,
        userAgent: userAgent.slice(0, 500),
        deviceType,
        location: null
    });

    const token = signToken(user);

    res.json({
        token,
        user: sanitizeUser(user)
    });
}));

// Logout (stateless JWT client cleanup; optionally bumps tokenVersion if ?allDevices=true)
router.post('/logout', authenticateToken, asyncHandler(async (req, res) => {
    if (req.body?.allDevices) {
        await User.increment('tokenVersion', { where: { id: req.user.id } });
    }
    res.json({ message: 'Logged out successfully' });
}));

// Current user
router.get('/me', authenticateToken, asyncHandler(async (req, res) => {
    const user = await User.findByPk(req.user.id, {
        attributes: { exclude: ['password', 'tokenVersion'] }
    });
    if (!user) return res.status(404).json({ message: 'User not found' });
    res.json(user);
}));

// Update profile
router.put(
    '/me',
    authenticateToken,
    uploadLimiter,
    uploadAvatar.single('profilePic'),
    sanitizeUploadParams,
    updateProfileValidation,
    asyncHandler(async (req, res) => {
        const { bio, fullname, username } = req.body;
        const user = await User.findByPk(req.user.id);
        if (!user) return res.status(404).json({ message: 'User not found' });

        if (bio !== undefined) user.bio = bio;
        if (fullname !== undefined) user.fullname = fullname;

        if (username !== undefined && username.trim() !== user.username) {
            const cleanUsername = username.trim();
            const taken = await User.findOne({
                where: {
                    username: { [Op.iLike]: cleanUsername },
                    id: { [Op.ne]: user.id }
                }
            });
            if (taken) {
                return res.status(409).json({ message: 'Username already taken' });
            }
            user.username = cleanUsername;
        }

        if (req.file) {
            const uploadedUrl = extractUploadedUrl(req.file);
            if (!uploadedUrl) {
                return res.status(500).json({ message: 'Avatar upload succeeded but no URL was returned' });
            }
            user.profilePic = uploadedUrl;
        }

        await user.save();

        res.json({
            message: 'Profile updated successfully',
            user: sanitizeUser(user)
        });
    })
);

// Change password (invalidates previous sessions and returns fresh JWT)
router.post('/change-password', authLimiter, authenticateToken, changePasswordValidation, asyncHandler(async (req, res) => {
    const { oldPassword, newPassword } = req.body;

    const user = await User.findByPk(req.user.id);
    if (!user) return res.status(404).json({ message: 'User not found' });

    const isMatch = await bcrypt.compare(oldPassword, user.password);
    if (!isMatch) {
        return res.status(400).json({ message: 'Current password is incorrect' });
    }

    user.password = await bcrypt.hash(newPassword, 12);
    user.tokenVersion = (user.tokenVersion || 0) + 1;
    await user.save();

    const token = signToken(user);

    res.json({
        message: 'Password changed successfully',
        token
    });
}));

// Request password reset
router.post('/forgot-password', authLimiter, forgotPasswordValidation, asyncHandler(async (req, res) => {
    const { email } = req.body;
    const user = await User.findOne({ where: { email: { [Op.iLike]: email } } });

    let emailDelivery = { delivered: true };
    if (user) {
        // Invalidate previous unused tokens for this user
        await PasswordResetToken.destroy({
            where: { userId: user.id, usedAt: null }
        });

        const rawToken = crypto.randomBytes(32).toString('hex');
        const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
        const expiresAt = new Date(Date.now() + 30 * 60 * 1000); // 30 minutes

        await PasswordResetToken.create({
            userId: user.id,
            tokenHash,
            expiresAt
        });

        const clientUrl = (process.env.CLIENT_URL || 'http://localhost:5173').replace(/\/$/, '');
        const resetUrl = `${clientUrl}/reset-password?token=${encodeURIComponent(rawToken)}`;

        emailDelivery = await sendPasswordResetEmail({
            to: user.email,
            username: user.username,
            resetUrl
        });
    }

    res.json({
        message: emailDelivery.reason === 'smtp_not_configured' && process.env.NODE_ENV !== 'production'
            ? 'SMTP is not configured in this environment. If that email exists, a reset link was logged to the backend server console.'
            : 'If an account matches that email, a password reset link has been sent.'
    });
}));

// Complete password reset
router.post('/reset-password', authLimiter, resetPasswordValidation, asyncHandler(async (req, res) => {
    const { token, newPassword } = req.body;
    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');

    const record = await PasswordResetToken.findOne({
        where: {
            tokenHash,
            usedAt: null,
            expiresAt: { [Op.gt]: new Date() }
        }
    });

    if (!record) {
        return res.status(400).json({ message: 'Reset link is invalid or has expired' });
    }

    const user = await User.findByPk(record.userId);
    if (!user) {
        return res.status(404).json({ message: 'User account not found' });
    }

    user.password = await bcrypt.hash(newPassword, 12);
    user.tokenVersion = (user.tokenVersion || 0) + 1;
    await user.save();

    record.usedAt = new Date();
    await record.save();

    res.json({ message: 'Password reset successfully. You can now sign in.' });
}));

// Login activity
router.get('/login-activity', authenticateToken, asyncHandler(async (req, res) => {
    const activities = await LoginActivity.findAll({
        where: { userId: req.user.id },
        order: [['loginTime', 'DESC']],
        limit: 20,
        attributes: ['id', 'loginTime', 'ipAddress', 'deviceType', 'location']
    });

    res.json(activities);
}));

module.exports = router;

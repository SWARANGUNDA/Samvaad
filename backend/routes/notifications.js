const express = require('express');
const router = express.Router();

const notificationService = require('../services/notificationService');
const { authenticateToken } = require('../middleware/auth');
const { asyncHandler } = require('../middleware/errorHandler');

// Get all notifications (includes messages)
router.get('/', authenticateToken, asyncHandler(async (req, res) => {
    const notifications = await notificationService.getNotifications(
        req.user.id,
        req.query.limit || 30,
        req.query.offset || 0
    );
    res.json(notifications);
}));

// Get activity notifications only (excludes messages)
router.get('/activity', authenticateToken, asyncHandler(async (req, res) => {
    const notifications = await notificationService.getActivityNotifications(
        req.user.id,
        req.query.limit || 30,
        req.query.offset || 0
    );
    res.json(notifications);
}));

// Get activity unread count only (excludes messages)
router.get('/activity/unread-count', authenticateToken, asyncHandler(async (req, res) => {
    const count = await notificationService.getActivityUnreadCount(req.user.id);
    res.json({ count });
}));

// Get total unread count
router.get('/unread-count', authenticateToken, asyncHandler(async (req, res) => {
    const count = await notificationService.getUnreadCount(req.user.id);
    res.json({ count });
}));

// Mark one notification as read
router.put('/:id/read', authenticateToken, asyncHandler(async (req, res) => {
    const ok = await notificationService.markAsRead(Number(req.params.id), req.user.id);
    if (!ok) return res.status(404).json({ error: 'Notification not found' });
    res.json({ success: true });
}));

// Mark all notifications as read (excludes messages by default unless ?includeMessages=true)
router.put('/read-all', authenticateToken, asyncHandler(async (req, res) => {
    const excludeMessages = req.query.includeMessages !== 'true';
    await notificationService.markAllAsRead(req.user.id, { excludeMessages });
    res.json({ success: true });
}));

// Delete a notification
router.delete('/:id', authenticateToken, asyncHandler(async (req, res) => {
    const ok = await notificationService.removeNotification(Number(req.params.id), req.user.id);
    if (!ok) return res.status(404).json({ error: 'Notification not found' });
    res.json({ success: true });
}));

module.exports = router;

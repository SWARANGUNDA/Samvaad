const { Op } = require('sequelize');
const { Notification, User, sequelize } = require('../models');
const { getIO } = require('../socket');
const logger = require('../utils/logger');

function safeGetIO() {
    try {
        return getIO();
    } catch {
        return null;
    }
}

class NotificationService {
    async createNotification({ userId, actorId, type, referenceId = null, payload = {} }, options = {}) {
        const targetId = Number(userId);
        const fromId = Number(actorId);
        if (!targetId || !fromId || targetId === fromId) {
            return null;
        }

        const t = options.transaction || await sequelize.transaction();
        let notification = null;
        let shouldEmit = false;

        try {
            // For message & follow_request notifications, refresh existing row so repeated
            // messages in a conversation always surface as unread with latest preview.
            const existing = await Notification.findOne({
                where: {
                    userId: targetId,
                    actorId: fromId,
                    type,
                    referenceId
                },
                transaction: t
            });

            if (existing) {
                if (type === 'message' || type === 'follow_request') {
                    await existing.update({
                        payload,
                        isRead: false,
                        createdAt: new Date()
                    }, { transaction: t });
                    notification = existing;
                    shouldEmit = true;
                } else {
                    notification = existing;
                }
            } else {
                notification = await Notification.create({
                    userId: targetId,
                    actorId: fromId,
                    type,
                    referenceId,
                    payload,
                    isRead: false
                }, { transaction: t });
                shouldEmit = true;
            }

            if (!options.transaction) await t.commit();
        } catch (err) {
            if (!options.transaction) await t.rollback();
            logger.error(`Error creating notification: ${err.message}`);
            return null;
        }

        if (shouldEmit) {
            const emitAsync = async () => {
                try {
                    const io = safeGetIO();
                    if (!io) return;

                    const actor = await User.findByPk(fromId, {
                        attributes: ['id', 'username', 'fullname', 'profilePic']
                    });

                    const notificationData = {
                        id: notification.id,
                        type: notification.type,
                        actor,
                        Actor: actor,
                        referenceId: notification.referenceId,
                        payload: notification.payload,
                        createdAt: notification.updatedAt || notification.createdAt,
                        isRead: false
                    };

                    io.to(`user_${targetId}`).emit('notification:new', notificationData);

                    const activityCount = await this.getActivityUnreadCount(targetId);
                    const totalCount = await this.getUnreadCount(targetId);
                    io.to(`user_${targetId}`).emit('notification:count:update', {
                        count: activityCount,
                        totalCount
                    });
                } catch (socketErr) {
                    logger.error(`Socket emission error in createNotification: ${socketErr.message}`);
                }
            };

            if (options.transaction && typeof options.transaction.afterCommit === 'function') {
                options.transaction.afterCommit(emitAsync);
            } else {
                await emitAsync();
            }
        }

        return notification;
    }

    async getNotifications(userId, limit = 30, offset = 0) {
        return Notification.findAll({
            where: { userId },
            include: [{ model: User, as: 'Actor', attributes: ['id', 'username', 'fullname', 'profilePic'] }],
            order: [['createdAt', 'DESC']],
            limit: Math.min(Math.max(Number(limit) || 30, 1), 100),
            offset: Math.max(Number(offset) || 0, 0)
        });
    }

    async getActivityNotifications(userId, limit = 30, offset = 0) {
        return Notification.findAll({
            where: {
                userId,
                type: { [Op.ne]: 'message' }
            },
            include: [{ model: User, as: 'Actor', attributes: ['id', 'username', 'fullname', 'profilePic'] }],
            order: [['createdAt', 'DESC']],
            limit: Math.min(Math.max(Number(limit) || 30, 1), 100),
            offset: Math.max(Number(offset) || 0, 0)
        });
    }

    async getUnreadCount(userId) {
        return Notification.count({ where: { userId, isRead: false } });
    }

    async getActivityUnreadCount(userId) {
        return Notification.count({
            where: {
                userId,
                isRead: false,
                type: { [Op.ne]: 'message' }
            }
        });
    }

    async markAsRead(notificationId, userId) {
        const notification = await Notification.findOne({
            where: { id: notificationId, userId }
        });

        if (!notification) return false;
        if (!notification.isRead) {
            await notification.update({ isRead: true });
            const io = safeGetIO();
            if (io) {
                const count = await this.getActivityUnreadCount(userId);
                const totalCount = await this.getUnreadCount(userId);
                io.to(`user_${userId}`).emit('notification:count:update', { count, totalCount });
            }
        }
        return true;
    }

    async markAllAsRead(userId, { excludeMessages = true } = {}) {
        const where = { userId, isRead: false };
        if (excludeMessages) {
            where.type = { [Op.ne]: 'message' };
        }
        await Notification.update({ isRead: true }, { where });

        const io = safeGetIO();
        if (io) {
            const count = await this.getActivityUnreadCount(userId);
            const totalCount = await this.getUnreadCount(userId);
            io.to(`user_${userId}`).emit('notification:count:update', { count, totalCount });
        }
        return true;
    }

    async removeNotification(notificationId, userId) {
        const deleted = await Notification.destroy({ where: { id: notificationId, userId } });
        if (deleted) {
            const io = safeGetIO();
            if (io) {
                const count = await this.getActivityUnreadCount(userId);
                const totalCount = await this.getUnreadCount(userId);
                io.to(`user_${userId}`).emit('notification:count:update', { count, totalCount });
            }
        }
        return deleted > 0;
    }
}

module.exports = new NotificationService();

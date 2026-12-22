const { Op } = require('sequelize');
const {
    Message,
    Conversation,
    ConversationAttempt,
    GroupMember,
    User,
    Post,
    sequelize
} = require('../models');
const { isSafeUrl } = require('../utils/url');

const MESSAGE_INCLUDE = [
    { model: User, as: 'Sender', attributes: ['id', 'username', 'fullname', 'profilePic'] },
    {
        model: Post,
        as: 'SharedPost',
        required: false,
        include: [{ model: User, attributes: ['id', 'username', 'fullname', 'profilePic'] }]
    }
];

class ChatService {
    /**
     * Checks whether a user is an active member of a direct or group conversation.
     */
    async isMember(conversationId, userId, transaction = null) {
        const convId = Number(conversationId);
        const uid = Number(userId);
        if (!Number.isInteger(convId) || !Number.isInteger(uid)) return false;

        const opts = transaction ? { transaction } : {};
        const conversation = await Conversation.findByPk(convId, {
            attributes: ['id', 'type'],
            ...opts
        });
        if (!conversation) return false;

        if (conversation.type === 'group') {
            const active = await GroupMember.findOne({
                where: { conversationId: convId, userId: uid, leftAt: null },
                attributes: ['id'],
                ...opts
            });
            return Boolean(active);
        }

        const rows = await sequelize.query(
            `SELECT 1 FROM "UserConversations" WHERE "conversationId" = :convId AND "userId" = :uid LIMIT 1`,
            {
                replacements: { convId, uid },
                type: sequelize.QueryTypes.SELECT,
                ...(transaction ? { transaction } : {})
            }
        );
        return rows.length > 0;
    }

    async getUnreadTotal(userId) {
        const uid = Number(userId);
        const directUnread = await sequelize.query(
            `SELECT COUNT(m.id)::int AS count
             FROM "Messages" m
             JOIN "Conversations" c ON c.id = m."conversationId"
             JOIN "UserConversations" uc ON uc."conversationId" = c.id AND uc."userId" = :uid
             WHERE c.type = 'direct'
               AND m."senderId" != :uid
               AND m.status != 'read'`,
            { replacements: { uid }, type: sequelize.QueryTypes.SELECT }
        );

        const groupUnread = await sequelize.query(
            `SELECT COUNT(m.id)::int AS count
             FROM "Messages" m
             JOIN "Conversations" c ON c.id = m."conversationId"
             JOIN "GroupMembers" gm ON gm."conversationId" = c.id AND gm."userId" = :uid AND gm."leftAt" IS NULL
             WHERE c.type = 'group'
               AND m."senderId" != :uid
               AND (gm."lastReadAt" IS NULL OR m."createdAt" > gm."lastReadAt")`,
            { replacements: { uid }, type: sequelize.QueryTypes.SELECT }
        );

        return (directUnread[0]?.count || 0) + (groupUnread[0]?.count || 0);
    }

    async getConversationMemberIds(conversationId, transaction = null) {
        const convId = Number(conversationId);
        const opts = transaction ? { transaction } : {};
        const conversation = await Conversation.findByPk(convId, {
            attributes: ['id', 'type'],
            ...opts
        });
        if (!conversation) return [];

        if (conversation.type === 'group') {
            const members = await GroupMember.findAll({
                where: { conversationId: convId, leftAt: null },
                attributes: ['userId'],
                ...opts
            });
            return members.map(m => m.userId);
        }

        const rows = await sequelize.query(
            `SELECT "userId" FROM "UserConversations" WHERE "conversationId" = :convId`,
            {
                replacements: { convId },
                type: sequelize.QueryTypes.SELECT,
                ...(transaction ? { transaction } : {})
            }
        );
        return rows.map(r => r.userId);
    }

    async findOrCreateDirectConversation(userId, targetUserId, externalTransaction = null) {
        const uid = Number(userId);
        const tid = Number(targetUserId);
        if (!Number.isInteger(uid) || !Number.isInteger(tid) || uid === tid) {
            const err = new Error('Invalid recipient user ID');
            err.statusCode = 400;
            throw err;
        }

        const ownTx = !externalTransaction;
        const transaction = externalTransaction || await sequelize.transaction();
        try {
            const target = await User.findByPk(tid, { attributes: ['id'], transaction });
            if (!target) {
                const err = new Error('Recipient user not found');
                err.statusCode = 404;
                throw err;
            }

            const existing = await sequelize.query(
                `SELECT c.id
                 FROM "Conversations" c
                 JOIN "UserConversations" uc1 ON uc1."conversationId" = c.id AND uc1."userId" = :uid
                 JOIN "UserConversations" uc2 ON uc2."conversationId" = c.id AND uc2."userId" = :tid
                 WHERE c.type = 'direct'
                 LIMIT 1`,
                {
                    replacements: { uid, tid },
                    type: sequelize.QueryTypes.SELECT,
                    transaction
                }
            );

            let conversation;
            if (existing.length > 0) {
                conversation = await Conversation.findByPk(existing[0].id, { transaction });
            } else {
                conversation = await Conversation.create({ type: 'direct' }, { transaction });
                await conversation.addUsers([uid, tid], { transaction });
            }

            if (ownTx) await transaction.commit();
            return conversation;
        } catch (err) {
            if (ownTx) await transaction.rollback();
            throw err;
        }
    }

    async sendMessage({ senderId, receiverId, text, mediaUrl, mediaType, conversationId, sharedPostId, clientMessageId, replyToId, attachments, allowCallAttachment = false }) {
        const transaction = await sequelize.transaction();
        try {
            const sid = Number(senderId);
            let conversation;
            let resolvedReceiverId = receiverId ? Number(receiverId) : null;

            if (conversationId) {
                const convId = Number(conversationId);
                conversation = await Conversation.findByPk(convId, { transaction });
                if (!conversation) {
                    const err = new Error('Conversation not found');
                    err.statusCode = 404;
                    throw err;
                }
                const allowed = await this.isMember(convId, sid, transaction);
                if (!allowed) {
                    const err = new Error('You are not a member of this conversation');
                    err.statusCode = 403;
                    throw err;
                }
                if (conversation.type === 'direct' && !resolvedReceiverId) {
                    const members = await this.getConversationMemberIds(convId, transaction);
                    resolvedReceiverId = members.find(id => id !== sid) || null;
                }
                if (conversation.type === 'group') {
                    resolvedReceiverId = null;
                }
            } else {
                if (!resolvedReceiverId) {
                    const err = new Error('Receiver ID or conversation ID is required');
                    err.statusCode = 400;
                    throw err;
                }
                conversation = await this.findOrCreateDirectConversation(sid, resolvedReceiverId, transaction);
            }

            if (mediaUrl && !isSafeUrl(mediaUrl)) {
                const err = new Error('Invalid media URL');
                err.statusCode = 400;
                throw err;
            }

            const cleanMediaType = mediaUrl && ['image', 'video', 'file'].includes(mediaType)
                ? mediaType
                : null;

            if (sharedPostId) {
                const postExists = await Post.findByPk(Number(sharedPostId), { attributes: ['id'], transaction });
                if (!postExists) {
                    const err = new Error('Shared post not found');
                    err.statusCode = 404;
                    throw err;
                }
            }

            // Build validated attachments JSONB array (supports voice note duration & server-verified reply quote)
            const safeAttachments = [];
            if (Array.isArray(attachments)) {
                for (const item of attachments.slice(0, 5)) {
                    if (item && item.type === 'voice') {
                        const dur = Number(item.durationSec);
                        safeAttachments.push({
                            type: 'voice',
                            durationSec: Number.isFinite(dur) ? Math.max(0, Math.min(3600, Math.round(dur))) : 0
                        });
                    } else if (allowCallAttachment && item && item.type === 'call') {
                        const dur = Number(item.durationSec);
                        safeAttachments.push({
                            type: 'call',
                            callType: item.callType === 'video' ? 'video' : 'audio',
                            status: ['completed', 'missed', 'declined', 'offline'].includes(item.status) ? item.status : 'completed',
                            durationSec: Number.isFinite(dur) ? Math.max(0, Math.min(86400, Math.round(dur))) : 0
                        });
                    }
                }
            }

            if (replyToId) {
                const parent = await Message.findOne({
                    where: { id: Number(replyToId), conversationId: conversation.id },
                    include: [{ model: User, as: 'Sender', attributes: ['id', 'username', 'fullname'] }],
                    transaction
                });
                if (parent) {
                    const parentIsVoice = Array.isArray(parent.attachments)
                        && parent.attachments.some((a) => a && a.type === 'voice');
                    safeAttachments.push({
                        type: 'reply',
                        messageId: parent.id,
                        senderId: parent.senderId,
                        senderUsername: parent.Sender?.username || 'user',
                        text: parent.text ? parent.text.slice(0, 160) : null,
                        mediaType: parent.mediaType || null,
                        isVoice: parentIsVoice
                    });
                }
            }

            const message = await Message.create({
                conversationId: conversation.id,
                senderId: sid,
                receiverId: resolvedReceiverId,
                text: typeof text === 'string' && text.trim() ? text.trim() : null,
                mediaUrl: mediaUrl || null,
                mediaType: cleanMediaType,
                sharedPostId: sharedPostId ? Number(sharedPostId) : null,
                clientMessageId: clientMessageId || null,
                attachments: safeAttachments,
                status: 'sent'
            }, { transaction });

            await conversation.update({
                lastMessageAt: message.createdAt || new Date(),
                lastMessageId: message.id
            }, { transaction });

            if (conversation.type === 'direct' && resolvedReceiverId) {
                await ConversationAttempt.upsert({
                    initiatorId: sid,
                    targetId: resolvedReceiverId,
                    lastAttemptedAt: new Date()
                }, { transaction });
            }

            await transaction.commit();

            const fullMessage = await Message.findByPk(message.id, { include: MESSAGE_INCLUDE });
            return { message: fullMessage, conversation };
        } catch (err) {
            await transaction.rollback();
            throw err;
        }
    }

    async markAsRead(messageId, userId) {
        const message = await Message.findByPk(Number(messageId));
        if (!message) return null;

        const allowed = await this.isMember(message.conversationId, userId);
        if (!allowed || message.senderId === Number(userId)) return null;

        if (message.receiverId === Number(userId) && !message.readAt) {
            await message.update({ status: 'read', readAt: new Date() });
            return message;
        }
        return null;
    }

    async markConversationRead(conversationId, userId) {
        const convId = Number(conversationId);
        const uid = Number(userId);
        const allowed = await this.isMember(convId, uid);
        if (!allowed) {
            const err = new Error('You are not a member of this conversation');
            err.statusCode = 403;
            throw err;
        }

        const conversation = await Conversation.findByPk(convId, { attributes: ['id', 'type'] });
        const now = new Date();

        if (conversation.type === 'group') {
            await GroupMember.update(
                { lastReadAt: now },
                { where: { conversationId: convId, userId: uid, leftAt: null } }
            );
            return 1;
        }

        const [updatedCount] = await Message.update(
            { status: 'read', readAt: now },
            {
                where: {
                    conversationId: convId,
                    senderId: { [Op.ne]: uid },
                    status: { [Op.ne]: 'read' }
                }
            }
        );
        return updatedCount;
    }

    async getMessages(conversationId, { limit = 50, offset = 0, order = 'ASC' } = {}) {
        const safeLimit = Math.min(Math.max(Number(limit) || 50, 1), 100);
        const safeOffset = Math.max(Number(offset) || 0, 0);
        const dir = order === 'DESC' ? 'DESC' : 'ASC';

        return Message.findAll({
            where: { conversationId: Number(conversationId) },
            order: [['createdAt', dir]],
            limit: safeLimit,
            offset: safeOffset,
            include: MESSAGE_INCLUDE
        });
    }

    // ===== GROUP CHAT METHODS =====

    async createGroupConversation({ creatorId, memberIds, groupName, groupIcon }) {
        const transaction = await sequelize.transaction();
        try {
            const safeIcon = groupIcon && isSafeUrl(groupIcon) ? groupIcon.trim() : null;
            const uniqueMemberIds = [...new Set([Number(creatorId), ...memberIds.map(Number).filter(Boolean)])];

            const existingUsers = await User.findAll({
                where: { id: uniqueMemberIds },
                attributes: ['id'],
                transaction
            });
            const validIds = existingUsers.map(u => u.id);
            if (!validIds.includes(Number(creatorId)) || validIds.length < 2) {
                const err = new Error('Please select at least one valid member');
                err.statusCode = 400;
                throw err;
            }

            const conversation = await Conversation.create({
                type: 'group',
                groupName: groupName.trim(),
                groupIcon: safeIcon,
                createdBy: Number(creatorId)
            }, { transaction });

            await GroupMember.bulkCreate(
                validIds.map(uid => ({
                    conversationId: conversation.id,
                    userId: uid,
                    role: uid === Number(creatorId) ? 'admin' : 'member',
                    joinedAt: new Date(),
                    leftAt: null
                })),
                { transaction }
            );

            await conversation.addUsers(validIds, { transaction });
            await transaction.commit();
            return conversation;
        } catch (err) {
            await transaction.rollback();
            throw err;
        }
    }

    async assertActiveAdmin(conversationId, userId, transaction = null) {
        const opts = transaction ? { transaction } : {};
        const membership = await GroupMember.findOne({
            where: {
                conversationId: Number(conversationId),
                userId: Number(userId),
                leftAt: null
            },
            ...opts
        });
        if (!membership || membership.role !== 'admin') {
            const err = new Error('Only active group admins can perform this action');
            err.statusCode = 403;
            throw err;
        }
        return membership;
    }

    async addGroupMembers({ conversationId, memberIds, addedBy }) {
        const transaction = await sequelize.transaction();
        try {
            const convId = Number(conversationId);
            await this.assertActiveAdmin(convId, addedBy, transaction);

            const conversation = await Conversation.findByPk(convId, { transaction });
            if (!conversation || conversation.type !== 'group') {
                const err = new Error('Group not found');
                err.statusCode = 404;
                throw err;
            }

            const cleanIds = [...new Set(memberIds.map(Number).filter(Boolean))];
            const validUsers = await User.findAll({
                where: { id: cleanIds },
                attributes: ['id'],
                transaction
            });
            const validIds = validUsers.map(u => u.id);

            for (const userId of validIds) {
                const existing = await GroupMember.findOne({
                    where: { conversationId: convId, userId },
                    transaction
                });
                if (existing) {
                    if (existing.leftAt) {
                        await existing.update({ leftAt: null, role: 'member', joinedAt: new Date() }, { transaction });
                    }
                } else {
                    await GroupMember.create({
                        conversationId: convId,
                        userId,
                        role: 'member',
                        joinedAt: new Date()
                    }, { transaction });
                }
            }

            await conversation.addUsers(validIds, { transaction });
            await transaction.commit();
            return validIds;
        } catch (err) {
            await transaction.rollback();
            throw err;
        }
    }

    async removeGroupMember({ conversationId, userId, removedBy }) {
        const transaction = await sequelize.transaction();
        try {
            const convId = Number(conversationId);
            const targetId = Number(userId);
            await this.assertActiveAdmin(convId, removedBy, transaction);

            await GroupMember.update(
                { leftAt: new Date(), role: 'member' },
                { where: { conversationId: convId, userId: targetId, leftAt: null }, transaction }
            );

            await sequelize.query(
                `DELETE FROM "UserConversations" WHERE "conversationId" = :convId AND "userId" = :targetId`,
                { replacements: { convId, targetId }, transaction }
            );

            await transaction.commit();
            return true;
        } catch (err) {
            await transaction.rollback();
            throw err;
        }
    }

    async leaveGroup({ conversationId, userId }) {
        const transaction = await sequelize.transaction();
        try {
            const convId = Number(conversationId);
            const uid = Number(userId);

            await GroupMember.update(
                { leftAt: new Date(), role: 'member' },
                { where: { conversationId: convId, userId: uid, leftAt: null }, transaction }
            );

            await sequelize.query(
                `DELETE FROM "UserConversations" WHERE "conversationId" = :convId AND "userId" = :uid`,
                { replacements: { convId, uid }, transaction }
            );

            // Promote oldest remaining member if no active admin remains
            const activeAdmins = await GroupMember.count({
                where: { conversationId: convId, leftAt: null, role: 'admin' },
                transaction
            });
            if (activeAdmins === 0) {
                const nextMember = await GroupMember.findOne({
                    where: { conversationId: convId, leftAt: null },
                    order: [['joinedAt', 'ASC']],
                    transaction
                });
                if (nextMember) {
                    await nextMember.update({ role: 'admin' }, { transaction });
                }
            }

            await transaction.commit();
            return true;
        } catch (err) {
            await transaction.rollback();
            throw err;
        }
    }

    async updateGroupInfo({ conversationId, groupName, groupIcon, updatedBy }) {
        const convId = Number(conversationId);
        await this.assertActiveAdmin(convId, updatedBy);

        const conversation = await Conversation.findByPk(convId);
        if (!conversation || conversation.type !== 'group') {
            const err = new Error('Group not found');
            err.statusCode = 404;
            throw err;
        }

        const updates = {};
        if (typeof groupName === 'string' && groupName.trim()) {
            updates.groupName = groupName.trim().slice(0, 100);
        }
        if (groupIcon !== undefined) {
            if (groupIcon === null || groupIcon === '') {
                updates.groupIcon = null;
            } else if (isSafeUrl(groupIcon)) {
                updates.groupIcon = groupIcon.trim();
            } else {
                const err = new Error('Invalid group icon URL');
                err.statusCode = 400;
                throw err;
            }
        }

        await conversation.update(updates);
        return conversation;
    }

    async getGroupMembers({ conversationId }) {
        return GroupMember.findAll({
            where: { conversationId: Number(conversationId), leftAt: null },
            include: [{ model: User, attributes: ['id', 'username', 'fullname', 'profilePic'] }],
            order: [['role', 'DESC'], ['joinedAt', 'ASC']]
        });
    }

    async deleteGroup({ conversationId, deletedBy }) {
        const transaction = await sequelize.transaction();
        try {
            const convId = Number(conversationId);
            await this.assertActiveAdmin(convId, deletedBy, transaction);

            const conversation = await Conversation.findByPk(convId, { transaction });
            if (!conversation || conversation.type !== 'group') {
                const err = new Error('Group not found');
                err.statusCode = 404;
                throw err;
            }

            await conversation.destroy({ transaction });
            await transaction.commit();
            return true;
        } catch (err) {
            await transaction.rollback();
            throw err;
        }
    }
}

module.exports = new ChatService();

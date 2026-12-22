const { Op } = require('sequelize');
const { User, Conversation, Message, ConversationAttempt, Follow, GroupMember, sequelize } = require('../models');

class LeftListService {
    async getLeftList(userId) {
        const uid = Number(userId);

        // 1. Collect all peer user IDs from follows and attempted chats
        const [following, attempts] = await Promise.all([
            Follow.findAll({ where: { followerId: uid }, attributes: ['followingId'] }),
            ConversationAttempt.findAll({
                where: { [Op.or]: [{ initiatorId: uid }, { targetId: uid }] },
                attributes: ['initiatorId', 'targetId']
            })
        ]);

        const peerIdSet = new Set([
            ...following.map(f => f.followingId),
            ...attempts.map(a => (a.initiatorId === uid ? a.targetId : a.initiatorId))
        ]);
        peerIdSet.delete(uid);

        // 2. Single batched query for all existing direct conversations involving current user
        const directRows = await sequelize.query(
            `SELECT c.id AS "conversationId",
                    uc_other."userId" AS "otherUserId",
                    c."lastMessageAt",
                    m.text AS "lastMessageText",
                    m."mediaType" AS "lastMediaType",
                    m."sharedPostId" AS "lastSharedPostId",
                    m.attachments AS "lastAttachments",
                    m."createdAt" AS "messageTime",
                    COALESCE(unread.cnt, 0)::int AS "unreadCount"
             FROM "Conversations" c
             JOIN "UserConversations" uc_me ON uc_me."conversationId" = c.id AND uc_me."userId" = :uid
             JOIN "UserConversations" uc_other ON uc_other."conversationId" = c.id AND uc_other."userId" != :uid
             LEFT JOIN "Messages" m ON c."lastMessageId" = m.id
             LEFT JOIN (
                 SELECT "conversationId", COUNT(*) AS cnt
                 FROM "Messages"
                 WHERE "senderId" != :uid AND status != 'read'
                 GROUP BY "conversationId"
             ) unread ON unread."conversationId" = c.id
             WHERE c.type = 'direct'`,
            { replacements: { uid }, type: sequelize.QueryTypes.SELECT }
        );

        const directByPeerId = new Map();
        for (const row of directRows) {
            directByPeerId.set(row.otherUserId, row);
            peerIdSet.add(row.otherUserId);
        }

        const allPeerIds = [...peerIdSet];
        let directChats = [];
        if (allPeerIds.length > 0) {
            const users = await User.findAll({
                where: { id: { [Op.in]: allPeerIds } },
                attributes: ['id', 'username', 'profilePic', 'fullname']
            });

            directChats = users.map(user => {
                const convo = directByPeerId.get(user.id);
                const callAtt = convo && Array.isArray(convo.lastAttachments)
                    ? convo.lastAttachments.find(a => a && a.type === 'call')
                    : null;
                const callLabel = callAtt
                    ? (callAtt.status === 'completed'
                        ? (callAtt.callType === 'video' ? 'Video call' : 'Audio call')
                        : (callAtt.callType === 'video' ? 'Missed video call' : 'Missed audio call'))
                    : null;
                const isVoice = convo && Array.isArray(convo.lastAttachments)
                    && convo.lastAttachments.some(a => a && a.type === 'voice');
                const lastMessage = convo
                    ? (convo.lastMessageText || callLabel || (convo.lastSharedPostId ? 'Shared a post' : (isVoice ? 'Voice note' : (convo.lastMediaType === 'image' ? 'Photo' : (convo.lastMediaType === 'video' ? 'Video' : (convo.lastMediaType ? 'Attachment' : null))))))
                    : null;
                return {
                    type: 'direct',
                    user: {
                        id: user.id,
                        username: user.username,
                        profilePic: user.profilePic,
                        fullname: user.fullname
                    },
                    conversationId: convo ? convo.conversationId : null,
                    lastMessage,
                    lastMessageAt: convo ? (convo.messageTime || convo.lastMessageAt) : null,
                    unreadCount: convo ? convo.unreadCount : 0
                };
            });
        }

        // 3. Single batched query for active group chats + unread counts
        const groupRows = await sequelize.query(
            `SELECT c.id AS "conversationId",
                    c."groupName",
                    c."groupIcon",
                    c."lastMessageAt",
                    m.text AS "lastMessageText",
                    m."mediaType" AS "lastMediaType",
                    m."sharedPostId" AS "lastSharedPostId",
                    m.attachments AS "lastAttachments",
                    m."createdAt" AS "messageTime",
                    (
                        SELECT COUNT(*)::int
                        FROM "Messages" msg
                        WHERE msg."conversationId" = c.id
                          AND msg."senderId" != :uid
                          AND (gm."lastReadAt" IS NULL OR msg."createdAt" > gm."lastReadAt")
                    ) AS "unreadCount",
                    (
                        SELECT COUNT(*)::int
                        FROM "GroupMembers" gm2
                        WHERE gm2."conversationId" = c.id AND gm2."leftAt" IS NULL
                    ) AS "memberCount"
             FROM "GroupMembers" gm
             JOIN "Conversations" c ON c.id = gm."conversationId" AND c.type = 'group'
             LEFT JOIN "Messages" m ON c."lastMessageId" = m.id
             WHERE gm."userId" = :uid AND gm."leftAt" IS NULL`,
            { replacements: { uid }, type: sequelize.QueryTypes.SELECT }
        );

        const groupChats = groupRows.map(convo => {
            const isVoice = Array.isArray(convo.lastAttachments)
                && convo.lastAttachments.some(a => a && a.type === 'voice');
            return {
                type: 'group',
                conversationId: convo.conversationId,
                groupName: convo.groupName,
                groupIcon: convo.groupIcon,
                memberCount: convo.memberCount || 0,
                lastMessage: convo.lastMessageText || (convo.lastSharedPostId ? 'Shared a post' : (isVoice ? 'Voice note' : (convo.lastMediaType === 'image' ? 'Photo' : (convo.lastMediaType === 'video' ? 'Video' : (convo.lastMediaType ? 'Attachment' : null))))),
                lastMessageAt: convo.messageTime || convo.lastMessageAt,
                unreadCount: convo.unreadCount || 0
            };
        });

        // 4. Combine and sort by recency
        const allChats = [...directChats, ...groupChats];
        allChats.sort((a, b) => new Date(b.lastMessageAt || 0).getTime() - new Date(a.lastMessageAt || 0).getTime());

        return allChats;
    }
}

module.exports = new LeftListService();

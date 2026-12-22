const socketIo = require('socket.io');
const { createAdapter } = require('socket.io-redis-adapter');
const { createClient } = require('redis');
const jwt = require('jsonwebtoken');

const { User } = require('./models');
const { getJwtSecret } = require('./middleware/auth');
const logger = require('./utils/logger');

let io;

// Live in-memory playback & chat state per active Watch/Listen Party code
const partyRoomsState = new Map();
// Track active socket count per user so closing one tab keeps them online
const userSocketCounts = new Map();

function ensurePartyState(code) {
    const key = String(code || '').toUpperCase();
    if (!partyRoomsState.has(key)) {
        partyRoomsState.set(key, {
            isPlaying: false,
            currentTime: 0,
            updatedAt: Date.now(),
            participants: new Map(), // socketId -> { id, username, fullname, profilePic }
            messages: []
        });
    }
    return partyRoomsState.get(key);
}

function serializePartyState(code) {
    const state = partyRoomsState.get(String(code || '').toUpperCase());
    if (!state) return null;
    const elapsed = state.isPlaying ? Math.max(0, (Date.now() - state.updatedAt) / 1000) : 0;
    const uniqueUsers = [...new Map([...state.participants.values()].map((u) => [u.id, u])).values()];
    return {
        isPlaying: state.isPlaying,
        currentTime: Number((state.currentTime + elapsed).toFixed(2)),
        participants: uniqueUsers,
        messages: state.messages.slice(-40)
    };
}

function getPartyLiveState(code) {
    return serializePartyState(code);
}

function getAllowedOrigins() {
    const raw = process.env.CORS_ORIGINS || 'http://localhost:5173,http://127.0.0.1:5173,http://localhost:5174,http://127.0.0.1:5174,http://localhost:8080';
    return raw.split(',').map(o => o.trim()).filter(Boolean);
}

const initSocket = async (server) => {
    const allowedOrigins = getAllowedOrigins();
    io = socketIo(server, {
        cors: {
            origin: allowedOrigins,
            methods: ['GET', 'POST'],
            credentials: true
        }
    });

    // Optional Redis adapter for horizontal scaling
    if (process.env.REDIS_ENABLED === 'true') {
        const pubClient = createClient({
            url: process.env.REDIS_URL || 'redis://localhost:6379',
            socket: { reconnectStrategy: false, connectTimeout: 3000 }
        });
        const subClient = pubClient.duplicate();
        pubClient.on('error', (err) => logger.warn(`Socket Redis pub error: ${err.message}`));
        subClient.on('error', (err) => logger.warn(`Socket Redis sub error: ${err.message}`));

        try {
            await Promise.all([pubClient.connect(), subClient.connect()]);
            io.adapter(createAdapter(pubClient, subClient));
            logger.info('Socket.IO Redis adapter initialized');
        } catch (err) {
            logger.warn(`Socket.IO Redis adapter skipped: ${err.message}`);
        }
    }

    // Authenticate every socket connection and check tokenVersion
    io.use(async (socket, next) => {
        try {
            const token = socket.handshake.auth?.token;
            if (!token) {
                return next(new Error('Authentication error: No token provided'));
            }
            const decoded = jwt.verify(token, getJwtSecret());
            const user = await User.findByPk(decoded.id, {
                attributes: ['id', 'username', 'fullname', 'profilePic', 'tokenVersion']
            });
            if (!user || (decoded.tokenVersion || 0) !== (user.tokenVersion || 0)) {
                return next(new Error('Authentication error: Session expired'));
            }
            socket.user = {
                id: user.id,
                username: user.username,
                fullname: user.fullname,
                profilePic: user.profilePic
            };
            next();
        } catch {
            next(new Error('Authentication error: Invalid token'));
        }
    });

    io.on('connection', async (socket) => {
        const chatService = require('./services/chatService');
        const PresenceService = require('./services/presenceService');
        const notificationService = require('./services/notificationService');

        logger.info(`Socket connected: user ${socket.user.id}`);
        socket.join(`user_${socket.user.id}`);

        const prevCount = userSocketCounts.get(socket.user.id) || 0;
        userSocketCounts.set(socket.user.id, prevCount + 1);

        try {
            await PresenceService.setUserOnline(socket.user.id);
            if (prevCount === 0) {
                socket.broadcast.emit('presence:update', { userId: socket.user.id, status: 'online' });
            }
        } catch (err) {
            logger.warn(`Presence online update failed: ${err.message}`);
        }

        // Join a conversation room (membership verified)
        socket.on('conversation:join', async (conversationId, ack) => {
            try {
                const convId = Number(conversationId);
                const allowed = await chatService.isMember(convId, socket.user.id);
                if (!allowed) {
                    if (typeof ack === 'function') ack({ error: 'Not a member of this conversation' });
                    return;
                }
                socket.join(`conversation_${convId}`);
                if (typeof ack === 'function') ack({ status: 'ok' });
            } catch {
                if (typeof ack === 'function') ack({ error: 'Failed to join conversation' });
            }
        });

        socket.on('conversation:leave', (conversationId) => {
            const convId = Number(conversationId);
            if (Number.isInteger(convId)) {
                socket.leave(`conversation_${convId}`);
            }
        });

        // Subscribe to live post updates
        socket.on('post:join', (postId) => {
            const id = Number(postId);
            if (Number.isInteger(id)) socket.join(`post_${id}`);
        });

        socket.on('post:leave', (postId) => {
            const id = Number(postId);
            if (Number.isInteger(id)) socket.leave(`post_${id}`);
        });

        // Send a new message
        socket.on('message:new', async (payload = {}, ack) => {
            try {
                const { conversationId, receiverId, text, mediaUrl, mediaType, sharedPostId, clientMessageId, replyToId, attachments } = payload;

                if (!text?.trim() && !mediaUrl && !sharedPostId) {
                    if (typeof ack === 'function') ack({ error: 'Message must have text, media, or shared post' });
                    return;
                }

                const { message: fullMessage, conversation } = await chatService.sendMessage({
                    senderId: socket.user.id,
                    receiverId,
                    text,
                    mediaUrl,
                    mediaType,
                    conversationId,
                    sharedPostId,
                    clientMessageId,
                    replyToId,
                    attachments
                });

                const memberIds = await chatService.getConversationMemberIds(conversation.id);
                const isVoice = Array.isArray(fullMessage.attachments) && fullMessage.attachments.some(a => a && a.type === 'voice');
                const preview = text?.trim()
                    ? text.trim().slice(0, 80)
                    : (sharedPostId ? 'Shared a post' : (isVoice ? 'Sent a voice note' : 'Sent an attachment'));

                // Emit once to each member's user room + conversation room
                memberIds.forEach(memberId => {
                    io.to(`user_${memberId}`).emit('message:new', fullMessage);
                });
                io.to(`conversation_${conversation.id}`).emit('message:new', fullMessage);

                // Update unread message badges and create notifications for recipients
                for (const memberId of memberIds) {
                    if (memberId === socket.user.id) continue;
                    try {
                        const unreadCount = await chatService.getUnreadTotal(memberId);
                        io.to(`user_${memberId}`).emit('message:count:update', { count: unreadCount });

                        await notificationService.createNotification({
                            userId: memberId,
                            actorId: socket.user.id,
                            type: 'message',
                            referenceId: conversation.id,
                            payload: {
                                text: preview,
                                conversationId: conversation.id,
                                messageId: fullMessage.id,
                                senderUsername: socket.user.username
                            }
                        });
                    } catch (notifErr) {
                        logger.warn(`Failed to notify user ${memberId}: ${notifErr.message}`);
                    }
                }

                if (typeof ack === 'function') {
                    ack({ status: 'ok', data: fullMessage });
                }
            } catch (err) {
                logger.error(`Socket message:new error: ${err.message}`);
                if (typeof ack === 'function') {
                    ack({ error: err.statusCode && err.statusCode < 500 ? err.message : 'Failed to send message' });
                }
            }
        });

        // Mark single message read (membership verified)
        socket.on('message:read', async (payload = {}) => {
            try {
                const { messageId, conversationId } = payload;
                const message = await chatService.markAsRead(messageId, socket.user.id);
                if (!message) return;

                const convId = Number(conversationId) || message.conversationId;
                const readEvent = {
                    messageId: message.id,
                    conversationId: convId,
                    readAt: message.readAt
                };

                io.to(`conversation_${convId}`).emit('message:read', readEvent);
                io.to(`user_${message.senderId}`).emit('message:read', readEvent);

                const unreadCount = await chatService.getUnreadTotal(socket.user.id);
                io.to(`user_${socket.user.id}`).emit('message:count:update', { count: unreadCount });
            } catch (err) {
                logger.warn(`Socket message:read error: ${err.message}`);
            }
        });

        // Typing indicators (membership verified)
        socket.on('typing:start', async (payload = {}) => {
            const convId = Number(payload.conversationId);
            if (!Number.isInteger(convId)) return;
            const allowed = await chatService.isMember(convId, socket.user.id);
            if (!allowed) return;
            socket.to(`conversation_${convId}`).emit('typing:start', {
                conversationId: convId,
                userId: socket.user.id,
                username: socket.user.username
            });
        });

        socket.on('typing:stop', async (payload = {}) => {
            const convId = Number(payload.conversationId);
            if (!Number.isInteger(convId)) return;
            const allowed = await chatService.isMember(convId, socket.user.id);
            if (!allowed) return;
            socket.to(`conversation_${convId}`).emit('typing:stop', {
                conversationId: convId,
                userId: socket.user.id,
                username: socket.user.username
            });
        });

        socket.on('presence:heartbeat', async () => {
            try {
                await PresenceService.heartbeat(socket.user.id);
            } catch {
                // Non-fatal
            }
        });

        // ===== WATCH & LISTEN PARTY SYNC =====
        socket.on('party:join', (code) => {
            const key = String(code || '').toUpperCase().trim();
            if (!key) return;
            socket.join(`party_${key}`);
            const state = ensurePartyState(key);
            state.participants.set(socket.id, {
                id: socket.user.id,
                username: socket.user.username,
                fullname: socket.user.fullname,
                profilePic: socket.user.profilePic
            });
            socket.data.partyCode = key;
            io.to(`party_${key}`).emit('party:state', serializePartyState(key));
        });

        socket.on('party:leave', (code) => {
            const key = String(code || socket.data.partyCode || '').toUpperCase().trim();
            if (!key) return;
            socket.leave(`party_${key}`);
            const state = partyRoomsState.get(key);
            if (state) {
                state.participants.delete(socket.id);
                io.to(`party_${key}`).emit('party:state', serializePartyState(key));
            }
            if (socket.data.partyCode === key) socket.data.partyCode = null;
        });

        socket.on('party:sync', (payload = {}) => {
            const key = String(payload.code || socket.data.partyCode || '').toUpperCase().trim();
            if (!key) return;
            const state = ensurePartyState(key);
            if (typeof payload.isPlaying === 'boolean') state.isPlaying = payload.isPlaying;
            if (typeof payload.currentTime === 'number' && Number.isFinite(payload.currentTime)) {
                state.currentTime = Math.max(0, payload.currentTime);
            }
            state.updatedAt = Date.now();
            socket.to(`party_${key}`).emit('party:sync', {
                isPlaying: state.isPlaying,
                currentTime: state.currentTime,
                by: socket.user.username
            });
        });

        socket.on('party:chat', (payload = {}) => {
            const key = String(payload.code || socket.data.partyCode || '').toUpperCase().trim();
            const text = typeof payload.text === 'string' ? payload.text.trim().slice(0, 400) : '';
            if (!key || !text) return;
            const state = ensurePartyState(key);
            const msg = {
                id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                userId: socket.user.id,
                username: socket.user.username,
                profilePic: socket.user.profilePic,
                text,
                createdAt: new Date().toISOString()
            };
            state.messages.push(msg);
            if (state.messages.length > 80) state.messages.shift();
            io.to(`party_${key}`).emit('party:chat', msg);
        });

        socket.on('party:react', (payload = {}) => {
            const key = String(payload.code || socket.data.partyCode || '').toUpperCase().trim();
            const allowed = new Set(['🔥', '⚡', '❤️', '😂', '👏', '🎵', '🤯']);
            const emoji = allowed.has(payload.emoji) ? payload.emoji : '⚡';
            if (!key) return;
            io.to(`party_${key}`).emit('party:react', {
                id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                emoji,
                username: socket.user.username
            });
        });

        socket.on('disconnect', async () => {
            if (socket.data.partyCode) {
                const state = partyRoomsState.get(socket.data.partyCode);
                if (state) {
                    state.participants.delete(socket.id);
                    io.to(`party_${socket.data.partyCode}`).emit('party:state', serializePartyState(socket.data.partyCode));
                }
            }
            logger.info(`Socket disconnected: user ${socket.user.id}`);
            const nextCount = Math.max(0, (userSocketCounts.get(socket.user.id) || 1) - 1);
            if (nextCount === 0) {
                userSocketCounts.delete(socket.user.id);
                try {
                    await PresenceService.setUserOffline(socket.user.id);
                    socket.broadcast.emit('presence:update', { userId: socket.user.id, status: 'offline' });
                } catch {
                    // Non-fatal
                }
            } else {
                userSocketCounts.set(socket.user.id, nextCount);
            }
        });
    });

    return io;
};

const getIO = () => {
    if (!io) {
        throw new Error('Socket.IO not initialized');
    }
    return io;
};

module.exports = { initSocket, getIO, getAllowedOrigins, getPartyLiveState };

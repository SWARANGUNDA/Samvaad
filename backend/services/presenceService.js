const { createClient } = require('redis');
const logger = require('../utils/logger');

const PRESENCE_TTL = 60; // seconds
const memoryPresence = new Map(); // userId -> expiry timestamp ms

let redisClient = null;
let redisConnectPromise = null;
let redisFailed = false;

async function getRedisClient() {
    if (process.env.REDIS_ENABLED !== 'true' || redisFailed) return null;
    if (redisClient && redisClient.isOpen) return redisClient;

    if (!redisConnectPromise) {
        redisConnectPromise = (async () => {
            try {
                const client = createClient({
                    url: process.env.REDIS_URL || 'redis://localhost:6379',
                    socket: { reconnectStrategy: false, connectTimeout: 3000 }
                });
                client.on('error', (err) => {
                    logger.warn(`Presence Redis unavailable, using in-memory fallback: ${err.message}`);
                });
                await client.connect();
                redisClient = client;
                return client;
            } catch (err) {
                redisFailed = true;
                logger.warn(`Presence Redis connection failed, falling back to in-memory map: ${err.message}`);
                return null;
            } finally {
                redisConnectPromise = null;
            }
        })();
    }

    return redisConnectPromise;
}

function isMemoryOnline(userId) {
    const expiresAt = memoryPresence.get(Number(userId));
    if (!expiresAt) return false;
    if (Date.now() > expiresAt) {
        memoryPresence.delete(Number(userId));
        return false;
    }
    return true;
}

const PresenceService = {
    async setUserOnline(userId) {
        const id = Number(userId);
        const client = await getRedisClient();
        if (client) {
            await client.set(`presence:user:${id}`, 'online', { EX: PRESENCE_TTL });
        } else {
            memoryPresence.set(id, Date.now() + PRESENCE_TTL * 1000);
        }
    },

    async setUserOffline(userId) {
        const id = Number(userId);
        const client = await getRedisClient();
        if (client) {
            await client.del(`presence:user:${id}`);
        }
        memoryPresence.delete(id);
    },

    async isUserOnline(userId) {
        const id = Number(userId);
        const client = await getRedisClient();
        if (client) {
            const status = await client.get(`presence:user:${id}`);
            return status === 'online';
        }
        return isMemoryOnline(id);
    },

    async getOnlineUsers(userIds) {
        const map = await this.getOnlineStatusMap(userIds);
        return userIds.filter(id => map[id]);
    },

    async getOnlineStatusMap(userIds) {
        if (!Array.isArray(userIds) || userIds.length === 0) return {};
        const client = await getRedisClient();
        if (client) {
            const pipeline = client.multi();
            userIds.forEach(id => pipeline.get(`presence:user:${Number(id)}`));
            const results = await pipeline.exec();
            return userIds.reduce((acc, id, index) => {
                acc[id] = results[index] === 'online';
                return acc;
            }, {});
        }
        return userIds.reduce((acc, id) => {
            acc[id] = isMemoryOnline(id);
            return acc;
        }, {});
    },

    async heartbeat(userId) {
        return this.setUserOnline(userId);
    }
};

module.exports = PresenceService;

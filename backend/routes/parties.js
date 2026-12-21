const express = require('express');
const crypto = require('crypto');
const router = express.Router();

const { PartyRoom, User, Post } = require('../models');
const { authenticateToken } = require('../middleware/auth');
const { asyncHandler } = require('../middleware/errorHandler');
const { isSafeUrl } = require('../utils/url');
const { getPartyLiveState } = require('../socket');

function makeCode() {
    return crypto.randomBytes(4).toString('hex').toUpperCase();
}

// List active Watch & Listen Parties
router.get('/', authenticateToken, asyncHandler(async (_req, res) => {
    const rooms = await PartyRoom.findAll({
        where: { isActive: true },
        include: [
            { model: User, as: 'Host', attributes: ['id', 'username', 'fullname', 'profilePic'] },
            { model: Post, attributes: ['id', 'caption', 'category', 'songTitle', 'mediaType', 'mediaUrl'], required: false }
        ],
        order: [['createdAt', 'DESC']],
        limit: 30
    });

    res.json(rooms.map((room) => {
        const json = room.toJSON();
        const live = getPartyLiveState(json.code);
        return {
            ...json,
            liveCount: live ? live.participants.length : 0,
            isPlaying: live ? live.isPlaying : false
        };
    }));
}));

// Create a new Watch or Listen Party room
router.post('/', authenticateToken, asyncHandler(async (req, res) => {
    const { title, postId, mediaUrl, mediaType } = req.body;
    const cleanTitle = typeof title === 'string' && title.trim() ? title.trim().slice(0, 120) : '';

    let resolvedUrl = null;
    let resolvedType = mediaType === 'audio' ? 'audio' : 'video';
    let linkedPostId = null;

    if (postId) {
        const post = await Post.findByPk(Number(postId));
        if (!post || !post.mediaUrl) {
            return res.status(404).json({ error: 'Media post not found for party room' });
        }
        if (post.mediaType !== 'video' && post.mediaType !== 'audio' && post.category !== 'video' && post.category !== 'music') {
            return res.status(400).json({ error: 'Only video or audio posts can be streamed in a Party' });
        }
        resolvedUrl = post.mediaUrl;
        resolvedType = post.mediaType === 'audio' || post.category === 'music' ? 'audio' : 'video';
        linkedPostId = post.id;
    } else if (mediaUrl && isSafeUrl(mediaUrl)) {
        resolvedUrl = mediaUrl.trim();
    } else {
        return res.status(400).json({ error: 'Choose a Samvaad video/track or provide a valid media URL' });
    }

    const code = makeCode();
    const room = await PartyRoom.create({
        code,
        title: cleanTitle || (resolvedType === 'audio' ? 'Listening Session' : 'Watch Party'),
        mediaUrl: resolvedUrl,
        mediaType: resolvedType,
        hostId: req.user.id,
        postId: linkedPostId,
        isActive: true
    });

    const full = await PartyRoom.findByPk(room.id, {
        include: [
            { model: User, as: 'Host', attributes: ['id', 'username', 'fullname', 'profilePic'] },
            { model: Post, attributes: ['id', 'caption', 'category', 'songTitle', 'mediaType', 'mediaUrl'], required: false }
        ]
    });

    const io = req.app.get('io');
    if (io) io.emit('party:created', full);

    res.status(201).json({ ...full.toJSON(), liveCount: 0, isPlaying: false });
}));

// Get single party room by code
router.get('/:code', authenticateToken, asyncHandler(async (req, res) => {
    const code = String(req.params.code || '').toUpperCase().trim();
    const room = await PartyRoom.findOne({
        where: { code },
        include: [
            { model: User, as: 'Host', attributes: ['id', 'username', 'fullname', 'profilePic'] },
            { model: Post, attributes: ['id', 'caption', 'category', 'songTitle', 'mediaType', 'mediaUrl'], required: false }
        ]
    });

    if (!room) return res.status(404).json({ error: 'Party room not found' });

    const live = getPartyLiveState(code);
    res.json({
        ...room.toJSON(),
        liveState: live || { isPlaying: false, currentTime: 0, participants: [], messages: [] }
    });
}));

// Close party room (host only)
router.delete('/:code', authenticateToken, asyncHandler(async (req, res) => {
    const code = String(req.params.code || '').toUpperCase().trim();
    const room = await PartyRoom.findOne({ where: { code } });
    if (!room) return res.status(404).json({ error: 'Party room not found' });
    if (room.hostId !== req.user.id) {
        return res.status(403).json({ error: 'Only the host can end this party' });
    }

    await room.update({ isActive: false });
    const io = req.app.get('io');
    if (io) io.to(`party_${code}`).emit('party:ended', { code });

    res.json({ success: true });
}));

module.exports = router;

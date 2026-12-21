const express = require('express');
const { Op } = require('sequelize');
const router = express.Router();

const { MusicPlaylist, MusicPlaylistTrack, Post, User, Like, SavedPost } = require('../models');
const { authenticateToken } = require('../middleware/auth');
const { asyncHandler } = require('../middleware/errorHandler');

const COVER_THEMES = ['emerald', 'crimson', 'violet', 'amber', 'ocean', 'rose', 'midnight', 'sunset'];
const VALID_CATEGORIES = ['playlist', 'podcast', 'audiobook'];

async function hydratePlaylists(playlists, viewerId) {
    if (!playlists.length) return [];
    const postIds = new Set();
    for (const pl of playlists) {
        for (const entry of pl.Entries || []) {
            if (entry.Track?.id) postIds.add(entry.Track.id);
        }
    }
    const idList = [...postIds];
    const [likes, saves] = idList.length
        ? await Promise.all([
            Like.findAll({ where: { postId: { [Op.in]: idList }, userId: viewerId }, attributes: ['postId'] }),
            SavedPost.findAll({ where: { postId: { [Op.in]: idList }, userId: viewerId }, attributes: ['postId'] })
        ])
        : [[], []];
    const likedSet = new Set(likes.map((l) => l.postId));
    const savedSet = new Set(saves.map((s) => s.postId));

    return playlists.map((pl) => {
        const json = pl.toJSON ? pl.toJSON() : pl;
        const tracks = (json.Entries || [])
            .filter((e) => e.Track && e.Track.mediaUrl)
            .sort((a, b) => a.position - b.position)
            .map((e) => ({
                ...e.Track,
                isLiked: likedSet.has(e.Track.id),
                isSaved: savedSet.has(e.Track.id)
            }));
        delete json.Entries;
        return {
            ...json,
            tracks,
            trackCount: tracks.length,
            isOwner: json.userId === viewerId
        };
    });
}

const PLAYLIST_INCLUDE = [
    { model: User, as: 'Owner', attributes: ['id', 'username', 'fullname', 'profilePic'] },
    {
        model: MusicPlaylistTrack,
        as: 'Entries',
        required: false,
        include: [{
            model: Post,
            as: 'Track',
            required: false,
            include: [{ model: User, attributes: ['id', 'username', 'fullname', 'profilePic'] }]
        }]
    }
];

// List viewer's own playlists + public curated playlists
router.get('/', authenticateToken, asyncHandler(async (req, res) => {
    const viewerId = req.user.id;
    const playlists = await MusicPlaylist.findAll({
        where: {
            [Op.or]: [
                { userId: viewerId },
                { isPublic: true }
            ]
        },
        include: PLAYLIST_INCLUDE,
        order: [['createdAt', 'ASC']]
    });

    res.json(await hydratePlaylists(playlists, viewerId));
}));

// Get a single playlist
router.get('/:id', authenticateToken, asyncHandler(async (req, res) => {
    const id = parseInt(req.params.id, 10);
    if (!Number.isFinite(id)) return res.status(400).json({ error: 'Invalid playlist ID' });

    const playlist = await MusicPlaylist.findByPk(id, { include: PLAYLIST_INCLUDE });
    if (!playlist) return res.status(404).json({ error: 'Playlist not found' });
    if (!playlist.isPublic && playlist.userId !== req.user.id) {
        return res.status(403).json({ error: 'This playlist is private' });
    }

    const [hydrated] = await hydratePlaylists([playlist], req.user.id);
    res.json(hydrated);
}));

// Create a new playlist
router.post('/', authenticateToken, asyncHandler(async (req, res) => {
    const { title, description, coverTheme, category, isPublic = true, trackIds = [] } = req.body;
    const cleanTitle = typeof title === 'string' ? title.trim().slice(0, 120) : '';
    if (!cleanTitle) return res.status(400).json({ error: 'Playlist title is required' });

    const theme = COVER_THEMES.includes(coverTheme)
        ? coverTheme
        : COVER_THEMES[Math.floor(Math.random() * COVER_THEMES.length)];
    const safeCategory = VALID_CATEGORIES.includes(category) ? category : 'playlist';

    const playlist = await MusicPlaylist.create({
        title: cleanTitle,
        description: typeof description === 'string' ? description.trim().slice(0, 500) : null,
        coverTheme: theme,
        category: safeCategory,
        isPublic: Boolean(isPublic),
        userId: req.user.id
    });

    if (Array.isArray(trackIds) && trackIds.length > 0) {
        const cleanIds = [...new Set(trackIds.map((v) => parseInt(v, 10)).filter(Number.isFinite))].slice(0, 100);
        if (cleanIds.length) {
            const validPosts = await Post.findAll({
                where: {
                    id: { [Op.in]: cleanIds },
                    mediaUrl: { [Op.ne]: null },
                    [Op.or]: [{ mediaType: 'audio' }, { category: 'music' }]
                },
                attributes: ['id']
            });
            await MusicPlaylistTrack.bulkCreate(
                validPosts.map((p, idx) => ({ playlistId: playlist.id, postId: p.id, position: idx })),
                { ignoreDuplicates: true }
            );
        }
    }

    const full = await MusicPlaylist.findByPk(playlist.id, { include: PLAYLIST_INCLUDE });
    const [hydrated] = await hydratePlaylists([full], req.user.id);
    res.status(201).json(hydrated);
}));

// Update own playlist
router.patch('/:id', authenticateToken, asyncHandler(async (req, res) => {
    const id = parseInt(req.params.id, 10);
    if (!Number.isFinite(id)) return res.status(400).json({ error: 'Invalid playlist ID' });

    const playlist = await MusicPlaylist.findByPk(id);
    if (!playlist) return res.status(404).json({ error: 'Playlist not found' });
    if (playlist.userId !== req.user.id) return res.status(403).json({ error: 'Only the owner can edit this playlist' });

    const updates = {};
    if (typeof req.body.title === 'string' && req.body.title.trim()) {
        updates.title = req.body.title.trim().slice(0, 120);
    }
    if (typeof req.body.description === 'string') {
        updates.description = req.body.description.trim().slice(0, 500);
    }
    if (COVER_THEMES.includes(req.body.coverTheme)) {
        updates.coverTheme = req.body.coverTheme;
    }
    if (VALID_CATEGORIES.includes(req.body.category)) {
        updates.category = req.body.category;
    }
    if (typeof req.body.isPublic === 'boolean') {
        updates.isPublic = req.body.isPublic;
    }

    await playlist.update(updates);
    const full = await MusicPlaylist.findByPk(playlist.id, { include: PLAYLIST_INCLUDE });
    const [hydrated] = await hydratePlaylists([full], req.user.id);
    res.json(hydrated);
}));

// Delete own playlist
router.delete('/:id', authenticateToken, asyncHandler(async (req, res) => {
    const id = parseInt(req.params.id, 10);
    if (!Number.isFinite(id)) return res.status(400).json({ error: 'Invalid playlist ID' });

    const playlist = await MusicPlaylist.findByPk(id);
    if (!playlist) return res.status(404).json({ error: 'Playlist not found' });
    if (playlist.userId !== req.user.id) return res.status(403).json({ error: 'Only the owner can delete this playlist' });

    await playlist.destroy();
    res.json({ deleted: true, id });
}));

// Add a track to own playlist
router.post('/:id/tracks', authenticateToken, asyncHandler(async (req, res) => {
    const id = parseInt(req.params.id, 10);
    const postId = parseInt(req.body.postId, 10);
    if (!Number.isFinite(id) || !Number.isFinite(postId)) {
        return res.status(400).json({ error: 'Invalid playlist or track ID' });
    }

    const playlist = await MusicPlaylist.findByPk(id);
    if (!playlist) return res.status(404).json({ error: 'Playlist not found' });
    if (playlist.userId !== req.user.id) return res.status(403).json({ error: 'Only the owner can modify this playlist' });

    const post = await Post.findByPk(postId);
    if (!post || !post.mediaUrl || (post.mediaType !== 'audio' && post.category !== 'music')) {
        return res.status(404).json({ error: 'Audio track not found' });
    }

    const existing = await MusicPlaylistTrack.findOne({ where: { playlistId: id, postId } });
    if (existing) {
        return res.json({ added: false, alreadyExists: true });
    }

    const maxPos = await MusicPlaylistTrack.max('position', { where: { playlistId: id } });
    await MusicPlaylistTrack.create({
        playlistId: id,
        postId,
        position: Number.isFinite(maxPos) ? maxPos + 1 : 0
    });

    const full = await MusicPlaylist.findByPk(id, { include: PLAYLIST_INCLUDE });
    const [hydrated] = await hydratePlaylists([full], req.user.id);
    res.status(201).json({ added: true, playlist: hydrated });
}));

// Remove a track from own playlist
router.delete('/:id/tracks/:postId', authenticateToken, asyncHandler(async (req, res) => {
    const id = parseInt(req.params.id, 10);
    const postId = parseInt(req.params.postId, 10);
    if (!Number.isFinite(id) || !Number.isFinite(postId)) {
        return res.status(400).json({ error: 'Invalid playlist or track ID' });
    }

    const playlist = await MusicPlaylist.findByPk(id);
    if (!playlist) return res.status(404).json({ error: 'Playlist not found' });
    if (playlist.userId !== req.user.id) return res.status(403).json({ error: 'Only the owner can modify this playlist' });

    await MusicPlaylistTrack.destroy({ where: { playlistId: id, postId } });
    const full = await MusicPlaylist.findByPk(id, { include: PLAYLIST_INCLUDE });
    const [hydrated] = await hydratePlaylists([full], req.user.id);
    res.json({ removed: true, playlist: hydrated });
}));

module.exports = router;

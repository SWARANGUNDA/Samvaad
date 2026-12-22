const express = require('express');
const { Op } = require('sequelize');
const router = express.Router();

const { User, Post, MusicPlaylist } = require('../models');
const { authenticateToken } = require('../middleware/auth');
const { asyncHandler } = require('../middleware/errorHandler');

// Verified embeddable YouTube catalog used when YOUTUBE_API_KEY is not configured
const CURATED_VIDEOS = [
    {
        videoId: 'Ke90Tje7VS0',
        title: 'React JS - React Tutorial for Beginners',
        channelTitle: 'Programming with Mosh',
        category: 'Web Dev',
        description: 'Complete beginner guide covering components, state, props, and hooks.'
    },
    {
        videoId: 'fBNz5xF-Kx4',
        title: 'Node.js Crash Course',
        channelTitle: 'Traversy Media',
        category: 'Web Dev',
        description: 'Learn Express, modules, HTTP servers, and REST APIs in Node.js.'
    },
    {
        videoId: 'bUHFg8CZFws',
        title: 'System Design Interview Fundamentals',
        channelTitle: 'ByteByteGo',
        category: 'System Design',
        description: 'Core distributed systems, caching, load balancing, and scaling concepts.'
    },
    {
        videoId: 'c0KYU2j0TM4',
        title: 'How WebSockets Work Under the Hood',
        channelTitle: 'Hussein Nasser',
        category: 'System Design',
        description: 'Deep dive into full-duplex real-time messaging and scaling WebSockets.'
    },
    {
        videoId: 'p0bGHP-PXD4',
        title: 'Build a Modern Responsive Website UI',
        channelTitle: 'Traversy Media',
        category: 'Design & UI',
        description: 'Grid, flexbox, typography, and modern layout techniques.'
    },
    {
        videoId: 'PkZNo7MFNFg',
        title: 'Learn JavaScript - Full Course for Beginners',
        channelTitle: 'freeCodeCamp.org',
        category: 'Web Dev',
        description: 'Interactive fundamentals of modern JavaScript from scratch.'
    },
    {
        videoId: '8mAITcNt710',
        title: 'Harvard CS50 – Full Computer Science Course',
        channelTitle: 'freeCodeCamp.org',
        category: 'System Design',
        description: 'Classic introduction to computer science, algorithms, and software craft.'
    },
    {
        videoId: 'eRzh2lT1lO0',
        title: 'Blender Open Movie – Big Buck Bunny (4K)',
        channelTitle: 'Blender',
        category: 'Music Live',
        description: 'Iconic open-source animated short film for testing HD playback.'
    }
];

function formatCurated(v) {
    return {
        id: `yt-${v.videoId}`,
        videoId: v.videoId,
        source: 'youtube',
        title: v.title,
        channelTitle: v.channelTitle,
        category: v.category,
        description: v.description,
        thumbnail: `https://i.ytimg.com/vi/${v.videoId}/hqdefault.jpg`,
        embedUrl: `https://www.youtube.com/embed/${v.videoId}?autoplay=1&rel=0`,
        externalUrl: `https://www.youtube.com/watch?v=${v.videoId}`
    };
}

function stripHtml(str = '') {
    return String(str).replace(/<[^>]*>/g, '').replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/&#039;/g, "'").trim();
}

// Official YouTube Data API v3 search (with clean curated fallback when key is unset)
router.get('/youtube-search', authenticateToken, asyncHandler(async (req, res) => {
    const q = String(req.query.q || '').trim().slice(0, 120);
    const apiKey = process.env.YOUTUBE_API_KEY;

    if (apiKey && q) {
        try {
            const url = `https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&videoEmbeddable=true&safeSearch=moderate&maxResults=12&q=${encodeURIComponent(q)}&key=${encodeURIComponent(apiKey)}`;
            const apiRes = await fetch(url, { signal: AbortSignal.timeout(7000) });
            if (apiRes.ok) {
                const json = await apiRes.json();
                const items = (json.items || [])
                    .filter((it) => it.id?.videoId)
                    .map((it) => {
                        const vid = it.id.videoId;
                        return {
                            id: `yt-${vid}`,
                            videoId: vid,
                            source: 'youtube',
                            title: stripHtml(it.snippet?.title || 'Untitled'),
                            channelTitle: stripHtml(it.snippet?.channelTitle || 'YouTube'),
                            description: stripHtml(it.snippet?.description || ''),
                            thumbnail: it.snippet?.thumbnails?.high?.url || it.snippet?.thumbnails?.medium?.url || `https://i.ytimg.com/vi/${vid}/hqdefault.jpg`,
                            publishedAt: it.snippet?.publishedAt || null,
                            embedUrl: `https://www.youtube.com/embed/${vid}?autoplay=1&rel=0`,
                            externalUrl: `https://www.youtube.com/watch?v=${vid}`
                        };
                    });
                return res.json({ source: 'youtube_api', configured: true, items });
            }
        } catch {
            // Fall back to curated embeddable shelf cleanly
        }
    }

    const lower = q.toLowerCase();
    const matched = lower
        ? CURATED_VIDEOS.filter((v) => `${v.title} ${v.channelTitle} ${v.category} ${v.description}`.toLowerCase().includes(lower))
        : CURATED_VIDEOS;

    res.json({
        source: 'curated',
        configured: Boolean(apiKey),
        items: matched.map(formatCurated)
    });
}));

// Built-in Web Search using official zero-key Wikipedia + DuckDuckGo Instant Answer JSON APIs
router.get('/web-search', authenticateToken, asyncHandler(async (req, res) => {
    const q = String(req.query.q || '').trim().slice(0, 140);
    if (!q) {
        return res.json({ query: '', instantAnswer: null, results: [] });
    }

    const wikiUrl = `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(q)}&srlimit=8&utf8=1&format=json`;
    const ddgUrl = `https://api.duckduckgo.com/?q=${encodeURIComponent(q)}&format=json&no_html=1&skip_disambig=1`;

    const [wikiOutcome, ddgOutcome] = await Promise.allSettled([
        fetch(wikiUrl, {
            headers: { 'User-Agent': 'SamvaadApp/2.0 (Educational Multimedia Platform)' },
            signal: AbortSignal.timeout(6000)
        }).then((r) => (r.ok ? r.json() : null)),
        fetch(ddgUrl, {
            headers: { 'User-Agent': 'SamvaadApp/2.0 (Educational Multimedia Platform)' },
            signal: AbortSignal.timeout(6000)
        }).then((r) => (r.ok ? r.json() : null))
    ]);

    const wikiData = wikiOutcome.status === 'fulfilled' ? wikiOutcome.value : null;
    const ddgData = ddgOutcome.status === 'fulfilled' ? ddgOutcome.value : null;

    const results = [];
    if (wikiData?.query?.search) {
        for (const item of wikiData.query.search) {
            results.push({
                id: `wiki-${item.pageid}`,
                source: 'wikipedia',
                title: stripHtml(item.title),
                snippet: stripHtml(item.snippet),
                url: `https://en.wikipedia.org/wiki/${encodeURIComponent(item.title.replace(/ /g, '_'))}`,
                wikiTitle: item.title
            });
        }
    }

    let instantAnswer = null;
    if (ddgData && (ddgData.AbstractText || ddgData.Answer)) {
        instantAnswer = {
            heading: stripHtml(ddgData.Heading || q),
            text: stripHtml(ddgData.AbstractText || ddgData.Answer),
            source: stripHtml(ddgData.AbstractSource || 'DuckDuckGo'),
            url: ddgData.AbstractURL || null,
            image: ddgData.Image
                ? (ddgData.Image.startsWith('http') ? ddgData.Image : `https://duckduckgo.com${ddgData.Image}`)
                : null
        };
    }

    // Include related topics if Wikipedia returned few items
    if (ddgData?.RelatedTopics && Array.isArray(ddgData.RelatedTopics)) {
        for (const rt of ddgData.RelatedTopics) {
            if (results.length >= 12) break;
            if (rt && rt.Text && rt.FirstURL) {
                results.push({
                    id: `ddg-${results.length}`,
                    source: 'duckduckgo',
                    title: stripHtml(rt.Text.split(' - ')[0]).slice(0, 80),
                    snippet: stripHtml(rt.Text),
                    url: rt.FirstURL,
                    wikiTitle: null
                });
            }
        }
    }

    res.json({ query: q, instantAnswer, results });
}));

// Readable in-app Wikipedia article summary (keeps users inside Samvaad!)
router.get('/wiki-article', authenticateToken, asyncHandler(async (req, res) => {
    const title = String(req.query.title || '').trim().slice(0, 160);
    if (!title) return res.status(400).json({ error: 'Article title is required' });

    const url = `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title.replace(/ /g, '_'))}`;
    const apiRes = await fetch(url, {
        headers: { 'User-Agent': 'SamvaadApp/2.0 (Educational Multimedia Platform)' },
        signal: AbortSignal.timeout(6000)
    });
    if (!apiRes.ok) {
        return res.status(404).json({ error: 'Article summary unavailable' });
    }
    const data = await apiRes.json();
    res.json({
        title: data.title,
        description: data.description || '',
        extract: data.extract || '',
        thumbnail: data.thumbnail?.source || null,
        url: data.content_urls?.desktop?.page || `https://en.wikipedia.org/wiki/${encodeURIComponent(title.replace(/ /g, '_'))}`
    });
}));

// Unified Samvaad platform search (People + Tweets + Videos + Music + Playlists)
router.get('/search-all', authenticateToken, asyncHandler(async (req, res) => {
    const q = String(req.query.q || '').trim().slice(0, 100);
    if (!q) {
        return res.json({ users: [], tweets: [], videos: [], music: [], playlists: [] });
    }
    const like = { [Op.iLike]: `%${q}%` };

    const [users, tweets, videos, music, playlists] = await Promise.all([
        User.findAll({
            where: {
                id: { [Op.ne]: req.user.id },
                [Op.or]: [{ username: like }, { fullname: like }]
            },
            attributes: ['id', 'username', 'fullname', 'profilePic', 'bio'],
            limit: 6
        }),
        Post.findAll({
            where: { category: 'blog', caption: like },
            include: [{ model: User, attributes: ['id', 'username', 'fullname', 'profilePic'] }],
            order: [['createdAt', 'DESC']],
            limit: 6
        }),
        Post.findAll({
            where: {
                [Op.or]: [{ category: 'video' }, { mediaType: 'video' }],
                mediaUrl: { [Op.ne]: null },
                caption: like
            },
            include: [{ model: User, attributes: ['id', 'username', 'fullname', 'profilePic'] }],
            order: [['createdAt', 'DESC']],
            limit: 6
        }),
        Post.findAll({
            where: {
                [Op.or]: [{ category: 'music' }, { mediaType: 'audio' }],
                mediaUrl: { [Op.ne]: null },
                [Op.or]: [{ songTitle: like }, { caption: like }]
            },
            include: [{ model: User, attributes: ['id', 'username', 'fullname', 'profilePic'] }],
            order: [['createdAt', 'DESC']],
            limit: 6
        }),
        MusicPlaylist.findAll({
            where: {
                [Op.or]: [{ isPublic: true }, { userId: req.user.id }],
                [Op.or]: [{ title: like }, { description: like }]
            },
            attributes: ['id', 'title', 'category', 'coverTheme'],
            limit: 5
        })
    ]);

    res.json({ users, tweets, videos, music, playlists });
}));

module.exports = router;

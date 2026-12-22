const express = require('express');
const dns = require('dns').promises;
const net = require('net');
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

// ===== SAMVAAD BROWSER / READER APIS (Official Public APIs + SSRF-Safe Reader) =====

const UA = 'SamvaadBrowser/2.0 (Educational Multimedia Platform)';

function isPrivateIp(ip) {
    if (!net.isIP(ip)) return true;
    if (ip === '::1' || ip.startsWith('fc') || ip.startsWith('fd') || ip.startsWith('fe80:')) return true;
    const v4 = ip.startsWith('::ffff:') ? ip.slice(7) : ip;
    if (!net.isIPv4(v4)) return false;
    const parts = v4.split('.').map(Number);
    if (parts[0] === 0 || parts[0] === 10 || parts[0] === 127) return true;
    if (parts[0] === 169 && parts[1] === 254) return true;
    if (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) return true;
    if (parts[0] === 192 && parts[1] === 168) return true;
    if (parts[0] >= 224) return true;
    return false;
}

function htmlToParagraphs(html = '') {
    const cleaned = String(html)
        .replace(/<(script|style|noscript|svg|iframe|form|nav|footer|header)[^>]*>[\s\S]*?<\/\1>/gi, ' ')
        .replace(/<\/(p|div|h1|h2|h3|h4|li|blockquote|br)>/gi, '\n\n')
        .replace(/<[^>]+>/g, ' ')
        .replace(/&nbsp;/g, ' ')
        .replace(/&amp;/g, '&')
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&quot;/g, '"')
        .replace(/&#0?39;/g, "'");
    return cleaned
        .split(/\n{2,}/)
        .map((p) => p.replace(/\s+/g, ' ').trim())
        .filter((p) => p.length > 24)
        .slice(0, 60);
}

// Live Browser New-Tab Feed (Hacker News + Dev.to official public JSON APIs)
router.get('/browse-feed', authenticateToken, asyncHandler(async (_req, res) => {
    const [hnRes, devRes] = await Promise.allSettled([
        fetch('https://hn.algolia.com/api/v1/search?tags=front_page&hitsPerPage=8', {
            headers: { 'User-Agent': UA },
            signal: AbortSignal.timeout(6000)
        }).then((r) => (r.ok ? r.json() : null)),
        fetch('https://dev.to/api/articles?per_page=8&top=7', {
            headers: { 'User-Agent': UA },
            signal: AbortSignal.timeout(6000)
        }).then((r) => (r.ok ? r.json() : null))
    ]);

    const hnItems = (hnRes.status === 'fulfilled' && Array.isArray(hnRes.value?.hits))
        ? hnRes.value.hits.map((h) => ({
            id: `hn-${h.objectID}`,
            kind: 'hn',
            sourceId: h.objectID,
            source: 'Hacker News',
            title: h.title || 'Story',
            snippet: `${h.points || 0} points · ${h.num_comments || 0} comments · by ${h.author || 'hn'}`,
            url: h.url || `https://news.ycombinator.com/item?id=${h.objectID}`,
            thumbnail: null
        }))
        : [];

    const devItems = (devRes.status === 'fulfilled' && Array.isArray(devRes.value))
        ? devRes.value.map((a) => ({
            id: `devto-${a.id}`,
            kind: 'devto',
            sourceId: String(a.id),
            source: 'Dev.to',
            title: a.title || 'Article',
            snippet: a.description || `By ${a.user?.name || 'author'} · ${a.reading_time_minutes || 3} min read`,
            url: a.url,
            thumbnail: a.cover_image || a.social_image || null
        }))
        : [];

    res.json({ hn: hnItems, devto: devItems });
}));

// Multi-Source Browser Search (Wikipedia + DuckDuckGo + HN + Dev.to + GitHub)
router.get('/browse-search', authenticateToken, asyncHandler(async (req, res) => {
    const q = String(req.query.q || '').trim().slice(0, 140);
    if (!q) return res.json({ query: '', instantAnswer: null, results: [], repos: [] });

    const enc = encodeURIComponent(q);
    const [wikiO, ddgO, hnO, devO, ghO] = await Promise.allSettled([
        fetch(`https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${enc}&srlimit=6&utf8=1&format=json`, {
            headers: { 'User-Agent': UA },
            signal: AbortSignal.timeout(6000)
        }).then((r) => (r.ok ? r.json() : null)),
        fetch(`https://api.duckduckgo.com/?q=${enc}&format=json&no_html=1&skip_disambig=1`, {
            headers: { 'User-Agent': UA },
            signal: AbortSignal.timeout(6000)
        }).then((r) => (r.ok ? r.json() : null)),
        fetch(`https://hn.algolia.com/api/v1/search?query=${enc}&tags=story&hitsPerPage=5`, {
            headers: { 'User-Agent': UA },
            signal: AbortSignal.timeout(6000)
        }).then((r) => (r.ok ? r.json() : null)),
        fetch(`https://dev.to/api/articles?tag=${enc.toLowerCase().replace(/[^a-z0-9]/g, '')}&per_page=4`, {
            headers: { 'User-Agent': UA },
            signal: AbortSignal.timeout(6000)
        }).then((r) => (r.ok ? r.json() : null)),
        fetch(`https://api.github.com/search/repositories?q=${enc}&per_page=4&sort=stars`, {
            headers: { 'User-Agent': UA, Accept: 'application/vnd.github+json' },
            signal: AbortSignal.timeout(6000)
        }).then((r) => (r.ok ? r.json() : null))
    ]);

    const ddg = ddgO.status === 'fulfilled' ? ddgO.value : null;
    const instantAnswer = ddg && (ddg.AbstractText || ddg.Answer) ? {
        heading: stripHtml(ddg.Heading || q),
        text: stripHtml(ddg.AbstractText || ddg.Answer),
        source: stripHtml(ddg.AbstractSource || 'DuckDuckGo'),
        url: ddg.AbstractURL || null
    } : null;

    const results = [];
    if (wikiO.status === 'fulfilled' && wikiO.value?.query?.search) {
        for (const item of wikiO.value.query.search) {
            results.push({
                id: `wiki-${item.pageid}`,
                kind: 'wiki',
                sourceId: item.title,
                source: 'Wikipedia',
                title: stripHtml(item.title),
                snippet: stripHtml(item.snippet),
                url: `https://en.wikipedia.org/wiki/${encodeURIComponent(item.title.replace(/ /g, '_'))}`,
                thumbnail: null
            });
        }
    }
    if (devO.status === 'fulfilled' && Array.isArray(devO.value)) {
        for (const a of devO.value) {
            results.push({
                id: `devto-${a.id}`,
                kind: 'devto',
                sourceId: String(a.id),
                source: 'Dev.to',
                title: a.title || 'Article',
                snippet: a.description || `By ${a.user?.name || 'author'}`,
                url: a.url,
                thumbnail: a.cover_image || null
            });
        }
    }
    if (hnO.status === 'fulfilled' && Array.isArray(hnO.value?.hits)) {
        for (const h of hnO.value.hits) {
            results.push({
                id: `hn-${h.objectID}`,
                kind: 'hn',
                sourceId: h.objectID,
                source: 'Hacker News',
                title: h.title || 'Discussion',
                snippet: `${h.points || 0} points · ${h.num_comments || 0} comments · by ${h.author || 'hn'}`,
                url: h.url || `https://news.ycombinator.com/item?id=${h.objectID}`,
                thumbnail: null
            });
        }
    }

    const repos = (ghO.status === 'fulfilled' && Array.isArray(ghO.value?.items))
        ? ghO.value.items.map((r) => ({
            id: `gh-${r.id}`,
            name: r.full_name,
            description: r.description || 'Open-source repository',
            stars: r.stargazers_count || 0,
            language: r.language || 'Code',
            url: r.html_url
        }))
        : [];

    res.json({ query: q, instantAnswer, results, repos });
}));

// In-App Reader for Wikipedia, Dev.to, and Hacker News items
router.get('/browse-item', authenticateToken, asyncHandler(async (req, res) => {
    const kind = String(req.query.kind || '').trim();
    const id = String(req.query.id || '').trim().slice(0, 180);
    if (!kind || !id) return res.status(400).json({ error: 'kind and id are required' });

    if (kind === 'wiki') {
        const apiRes = await fetch(`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(id.replace(/ /g, '_'))}`, {
            headers: { 'User-Agent': UA },
            signal: AbortSignal.timeout(6000)
        });
        if (!apiRes.ok) return res.status(404).json({ error: 'Wikipedia page not found' });
        const d = await apiRes.json();
        return res.json({
            kind: 'wiki',
            source: 'Wikipedia',
            title: d.title,
            subtitle: d.description || '',
            thumbnail: d.thumbnail?.source || null,
            paragraphs: d.extract ? d.extract.split(/\n+/).filter(Boolean) : [],
            url: d.content_urls?.desktop?.page || `https://en.wikipedia.org/wiki/${encodeURIComponent(id.replace(/ /g, '_'))}`
        });
    }

    if (kind === 'devto' && /^\d+$/.test(id)) {
        const apiRes = await fetch(`https://dev.to/api/articles/${id}`, {
            headers: { 'User-Agent': UA },
            signal: AbortSignal.timeout(6000)
        });
        if (!apiRes.ok) return res.status(404).json({ error: 'Article not found' });
        const a = await apiRes.json();
        return res.json({
            kind: 'devto',
            source: 'Dev.to',
            title: a.title,
            subtitle: `By ${a.user?.name || a.user?.username || 'author'} · ${a.reading_time_minutes || 3} min read`,
            thumbnail: a.cover_image || null,
            paragraphs: htmlToParagraphs(a.body_html || a.description || ''),
            url: a.url
        });
    }

    if (kind === 'hn' && /^\d+$/.test(id)) {
        const apiRes = await fetch(`https://hn.algolia.com/api/v1/items/${id}`, {
            headers: { 'User-Agent': UA },
            signal: AbortSignal.timeout(6000)
        });
        if (!apiRes.ok) return res.status(404).json({ error: 'Discussion not found' });
        const item = await apiRes.json();
        const comments = (item.children || [])
            .filter((c) => c && c.text && c.author)
            .slice(0, 12)
            .map((c) => ({
                id: c.id,
                author: c.author,
                text: htmlToParagraphs(c.text).join(' ') || stripHtml(c.text)
            }));
        return res.json({
            kind: 'hn',
            source: 'Hacker News',
            title: item.title || 'Discussion',
            subtitle: `${item.points || 0} points · by ${item.author || 'hn'}`,
            thumbnail: null,
            paragraphs: item.text ? htmlToParagraphs(item.text) : [],
            comments,
            url: item.url || `https://news.ycombinator.com/item?id=${id}`,
            hnUrl: `https://news.ycombinator.com/item?id=${id}`
        });
    }

    return res.status(400).json({ error: 'Unsupported item kind' });
}));

// SSRF-Hardened Safe Public HTTPS Reader Mode (extracts plain-text article inside Samvaad Browser)
router.get('/reader', authenticateToken, asyncHandler(async (req, res) => {
    const rawUrl = String(req.query.url || '').trim();
    let parsed;
    try {
        parsed = new URL(rawUrl);
    } catch {
        return res.status(400).json({ error: 'Please enter a valid https:// URL' });
    }
    if (parsed.protocol !== 'https:') {
        return res.status(400).json({ error: 'Only HTTPS public pages are supported in Reader Mode' });
    }
    if (parsed.hostname === 'localhost' || parsed.hostname.endsWith('.local')) {
        return res.status(403).json({ error: 'Local addresses are blocked' });
    }

    try {
        const records = await dns.lookup(parsed.hostname, { all: true });
        if (!records.length || records.some((r) => isPrivateIp(r.address))) {
            return res.status(403).json({ error: 'Private or internal network addresses are blocked' });
        }
    } catch {
        return res.status(400).json({ error: 'Could not resolve hostname' });
    }

    try {
        const pageRes = await fetch(parsed.toString(), {
            headers: {
                'User-Agent': UA,
                Accept: 'text/html,application/xhtml+xml,text/plain'
            },
            redirect: 'manual',
            signal: AbortSignal.timeout(6000)
        });
        if (pageRes.status >= 300 && pageRes.status < 400) {
            return res.status(400).json({ error: 'This site redirected to another address. Open it directly instead.' });
        }
        if (!pageRes.ok) {
            return res.status(502).json({ error: `External site returned HTTP ${pageRes.status}` });
        }
        const ct = (pageRes.headers.get('content-type') || '').toLowerCase();
        if (!ct.includes('text/html') && !ct.includes('text/plain')) {
            return res.status(415).json({ error: 'Only readable HTML or plain-text pages are supported' });
        }

        const reader = pageRes.body?.getReader?.();
        let bytes = 0;
        const chunks = [];
        const MAX_BYTES = 512 * 1024;
        if (reader) {
            while (bytes < MAX_BYTES) {
                const { done, value } = await reader.read();
                if (done) break;
                chunks.push(Buffer.from(value));
                bytes += value.length;
            }
            reader.cancel().catch(() => {});
        }
        const html = Buffer.concat(chunks).toString('utf8');
        const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
        const title = titleMatch ? stripHtml(titleMatch[1]).slice(0, 140) : parsed.hostname;
        const paragraphs = ct.includes('text/plain')
            ? html.split(/\n{2,}/).map((p) => p.trim()).filter(Boolean).slice(0, 60)
            : htmlToParagraphs(html);

        if (!paragraphs.length) {
            return res.status(422).json({ error: 'This page requires JavaScript or blocked Reader Mode.' });
        }

        return res.json({
            kind: 'reader',
            source: parsed.hostname,
            title,
            subtitle: `Reader Mode · ${parsed.hostname}`,
            thumbnail: null,
            paragraphs,
            url: parsed.toString()
        });
    } catch {
        return res.status(502).json({ error: 'Could not retrieve page in time' });
    }
}));

module.exports = router;

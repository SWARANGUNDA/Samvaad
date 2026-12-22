import { useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
    FiSearch,
    FiPlay,
    FiX,
    FiExternalLink,
    FiRadio,
    FiFilm,
    FiPlayCircle,
    FiInfo
} from 'react-icons/fi';
import { apiFetch, getMediaUrl, formatCount } from '../config/api';
import { useMusic } from '../context/MusicContext';
import { useToast } from '../context/ToastContext';
import Avatar from '../components/ui/Avatar';
import { Spinner, EmptyState } from '../components/ui/Feedback';

const CATEGORIES = ['All', 'Samvaad Originals', 'Web Dev', 'System Design', 'Design & UI', 'Music Live'];

function extractYouTubeId(input = '') {
    const raw = input.trim();
    if (/^[a-zA-Z0-9_-]{11}$/.test(raw)) return raw;
    try {
        const u = new URL(raw);
        if (u.hostname.includes('youtu.be')) {
            const id = u.pathname.replace('/', '').split('/')[0];
            return /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : null;
        }
        if (u.hostname.includes('youtube.com')) {
            const v = u.searchParams.get('v');
            if (v && /^[a-zA-Z0-9_-]{11}$/.test(v)) return v;
            const parts = u.pathname.split('/').filter(Boolean);
            if (['embed', 'shorts', 'live'].includes(parts[0]) && /^[a-zA-Z0-9_-]{11}$/.test(parts[1] || '')) {
                return parts[1];
            }
        }
    } catch {
        return null;
    }
    return null;
}

export default function Videos() {
    const [searchParams, setSearchParams] = useSearchParams();
    const navigate = useNavigate();
    const toast = useToast();
    const music = useMusic();

    const [queryInput, setQueryInput] = useState('');
    const [activeQuery, setActiveQuery] = useState('');
    const [category, setCategory] = useState('All');

    const [ytItems, setYtItems] = useState([]);
    const [ytConfigured, setYtConfigured] = useState(false);
    const [samvaadVideos, setSamvaadVideos] = useState([]);
    const [loading, setLoading] = useState(true);
    const [activeVideo, setActiveVideo] = useState(null);

    const loadCatalog = useCallback(async (q = '') => {
        setLoading(true);
        try {
            const [ytRes, localRes] = await Promise.all([
                apiFetch(`/media/youtube-search?q=${encodeURIComponent(q)}`).catch(() => ({ items: [], configured: false })),
                apiFetch('/posts?category=Videos&sort=recent&limit=30').catch(() => [])
            ]);
            setYtItems(Array.isArray(ytRes?.items) ? ytRes.items : []);
            setYtConfigured(Boolean(ytRes?.configured));

            const normalizedLocal = (Array.isArray(localRes) ? localRes : [])
                .filter((p) => p.mediaUrl)
                .map((p) => ({
                    id: `sv-${p.id}`,
                    postId: p.id,
                    source: 'samvaad',
                    title: p.caption || 'Samvaad Video',
                    channelTitle: `@${p.User?.username || 'creator'}`,
                    channelPic: p.User?.profilePic || null,
                    category: 'Samvaad Originals',
                    description: p.caption || '',
                    mediaUrl: getMediaUrl(p.mediaUrl),
                    viewsCount: p.viewsCount || 0,
                    likesCount: p.likesCount || 0,
                    rawPost: p
                }));
            setSamvaadVideos(normalizedLocal);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        loadCatalog(activeQuery);
    }, [activeQuery, loadCatalog]);

    // Deep link from Unified Search (?yt=ID or ?post=ID)
    useEffect(() => {
        const ytId = searchParams.get('yt');
        const postId = searchParams.get('post');
        if (ytId && /^[a-zA-Z0-9_-]{11}$/.test(ytId)) {
            const match = ytItems.find((v) => v.videoId === ytId);
            setActiveVideo(match || {
                id: `yt-${ytId}`,
                videoId: ytId,
                source: 'youtube',
                title: 'YouTube Video',
                channelTitle: 'YouTube',
                description: 'Playing inside Samvaad Watch Stage.',
                thumbnail: `https://i.ytimg.com/vi/${ytId}/hqdefault.jpg`,
                embedUrl: `https://www.youtube.com/embed/${ytId}?autoplay=1&rel=0`,
                externalUrl: `https://www.youtube.com/watch?v=${ytId}`
            });
            if (music?.isPlaying) music.togglePlay();
        } else if (postId && samvaadVideos.length > 0) {
            const found = samvaadVideos.find((v) => String(v.postId) === String(postId));
            if (found) {
                setActiveVideo(found);
                if (music?.isPlaying) music.togglePlay();
            }
        }
    }, [searchParams, ytItems, samvaadVideos]); // eslint-disable-line react-hooks/exhaustive-deps

    const selectVideo = (video) => {
        if (music?.isPlaying) music.togglePlay();
        setActiveVideo(video);
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    const handleSearchSubmit = (e) => {
        e.preventDefault();
        const trimmed = queryInput.trim();
        const pastedId = extractYouTubeId(trimmed);
        if (pastedId) {
            selectVideo({
                id: `yt-${pastedId}`,
                videoId: pastedId,
                source: 'youtube',
                title: 'YouTube Video',
                channelTitle: 'Embedded Playback',
                description: 'Loaded directly inside Samvaad without redirecting.',
                thumbnail: `https://i.ytimg.com/vi/${pastedId}/hqdefault.jpg`,
                embedUrl: `https://www.youtube.com/embed/${pastedId}?autoplay=1&rel=0`,
                externalUrl: `https://www.youtube.com/watch?v=${pastedId}`
            });
            return;
        }
        setActiveQuery(trimmed);
    };

    const handleStartWatchParty = async (video) => {
        if (!video?.postId) return;
        try {
            const party = await apiFetch('/parties', {
                method: 'POST',
                body: { title: (video.title || 'Watch Party').slice(0, 120), postId: video.postId }
            });
            toast.success('Watch Party is live!');
            navigate(`/parties/${party.code}`);
        } catch (err) {
            toast.error(err.message || 'Could not start Watch Party');
        }
    };

    const allCombined = useMemo(() => {
        const lower = activeQuery.toLowerCase();
        const filteredLocal = lower
            ? samvaadVideos.filter((v) => `${v.title} ${v.channelTitle}`.toLowerCase().includes(lower))
            : samvaadVideos;

        const merged = [...filteredLocal, ...ytItems];
        if (category === 'All') return merged;
        if (category === 'Samvaad Originals') return filteredLocal;
        return ytItems.filter((v) => v.category === category);
    }, [samvaadVideos, ytItems, category, activeQuery]);

    const upNext = useMemo(
        () => allCombined.filter((v) => v.id !== activeVideo?.id).slice(0, 10),
        [allCombined, activeVideo?.id]
    );

    return (
        <div className="max-w-[1440px] mx-auto px-3 sm:px-6 pt-4 pb-16 space-y-6">
            {/* YouTube-Style Top Search Header */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="flex items-center gap-3 shrink-0">
                    <span className="w-10 h-10 rounded-2xl bg-[#ff0033] text-white flex items-center justify-center shadow-md">
                        <FiPlayCircle className="w-6 h-6" />
                    </span>
                    <div>
                        <h1 className="font-display text-2xl font-black tracking-tight text-ink leading-none">
                            Videos
                        </h1>
                        <p className="text-[11px] font-bold text-muted mt-0.5">
                            Watch inside Samvaad · Zero redirects
                        </p>
                    </div>
                </div>

                <form onSubmit={handleSearchSubmit} className="flex-1 max-w-2xl flex items-center gap-2">
                    <div className="relative flex-1">
                        <FiSearch className="w-4 h-4 text-muted absolute left-4 top-1/2 -translate-y-1/2" />
                        <input
                            type="text"
                            value={queryInput}
                            onChange={(e) => setQueryInput(e.target.value)}
                            placeholder="Search videos or paste any YouTube URL..."
                            className="w-full h-11 pl-11 pr-9 rounded-full bg-surface border-2 border-line focus:border-[#ff0033] text-sm text-ink placeholder:text-muted outline-none transition"
                        />
                        {queryInput && (
                            <button
                                type="button"
                                onClick={() => {
                                    setQueryInput('');
                                    setActiveQuery('');
                                }}
                                aria-label="Clear search"
                                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted hover:text-ink"
                            >
                                <FiX className="w-4 h-4" />
                            </button>
                        )}
                    </div>
                    <button
                        type="submit"
                        className="h-11 px-5 rounded-full bg-[#ff0033] hover:bg-[#dc002c] text-white text-sm font-extrabold transition shrink-0"
                    >
                        {extractYouTubeId(queryInput) ? 'Play URL' : 'Search'}
                    </button>
                </form>
            </div>

            {/* Category Filter Chips */}
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
                {CATEGORIES.map((cat) => (
                    <button
                        key={cat}
                        type="button"
                        onClick={() => setCategory(cat)}
                        className={`shrink-0 px-4 py-1.5 rounded-full text-xs font-extrabold border-2 transition ${
                            category === cat
                                ? 'bg-ink text-canvas border-ink'
                                : 'bg-surface border-line text-ink hover:border-ink/40'
                        }`}
                    >
                        {cat}
                    </button>
                ))}
            </div>

            {/* Honest API Setup Hint when YOUTUBE_API_KEY is unset */}
            {!ytConfigured && (
                <div className="rounded-2xl bg-subtle/80 border border-line px-4 py-2.5 flex items-center gap-2.5 text-xs text-muted">
                    <FiInfo className="w-4 h-4 text-[#ff0033] shrink-0" />
                    <span>
                        Showing <strong>Samvaad Originals</strong> + curated YouTube shelf. <strong>Paste any YouTube link</strong> above to watch immediately inside Samvaad, or set <code className="px-1.5 py-0.5 rounded bg-surface border border-line text-ink font-mono">YOUTUBE_API_KEY</code> in <code className="font-mono">backend/.env</code> for live YouTube search.
                    </span>
                </div>
            )}

            {/* IN-APP YOUTUBE WATCH THEATER STAGE */}
            {activeVideo && (
                <section className="grid lg:grid-cols-12 gap-5 items-start">
                    <div className="lg:col-span-8 space-y-4">
                        <div className="aspect-video w-full rounded-[24px] overflow-hidden bg-black border-2 border-line shadow-2xl">
                            {activeVideo.source === 'youtube' ? (
                                <iframe
                                    src={activeVideo.embedUrl}
                                    title={activeVideo.title}
                                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                                    allowFullScreen
                                    className="w-full h-full border-0"
                                />
                            ) : (
                                <video
                                    src={activeVideo.mediaUrl}
                                    controls
                                    autoPlay
                                    className="w-full h-full object-contain bg-black"
                                />
                            )}
                        </div>

                        <div className="rounded-[24px] bg-surface border-2 border-line p-5 space-y-3 card-shadow">
                            <div className="flex flex-wrap items-start justify-between gap-3">
                                <div className="space-y-1 min-w-0 flex-1">
                                    <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider ${
                                        activeVideo.source === 'youtube'
                                            ? 'bg-[#ff0033]/15 text-[#ff0033]'
                                            : 'bg-accent-soft text-accent'
                                    }`}>
                                        {activeVideo.source === 'youtube' ? 'YouTube Embed' : 'Samvaad Original'}
                                    </span>
                                    <h2 className="font-display text-xl sm:text-2xl font-black text-ink leading-snug">
                                        {activeVideo.title}
                                    </h2>
                                    <p className="text-sm font-bold text-muted flex items-center gap-2">
                                        {activeVideo.channelPic && (
                                            <Avatar src={activeVideo.channelPic} name={activeVideo.channelTitle} size="xs" />
                                        )}
                                        {activeVideo.channelTitle}
                                        {activeVideo.viewsCount > 0 && ` · ${formatCount(activeVideo.viewsCount)} views`}
                                    </p>
                                </div>

                                <div className="flex items-center gap-2 shrink-0">
                                    {activeVideo.source === 'samvaad' && (
                                        <button
                                            type="button"
                                            onClick={() => handleStartWatchParty(activeVideo)}
                                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-accent-fill hover:bg-accent-fill-hover text-white text-xs font-extrabold transition"
                                        >
                                            <FiRadio className="w-3.5 h-3.5" /> Watch Together
                                        </button>
                                    )}
                                    {activeVideo.externalUrl && (
                                        <a
                                            href={activeVideo.externalUrl}
                                            target="_blank"
                                            rel="noreferrer"
                                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-subtle border border-line text-ink hover:border-[#ff0033] text-xs font-bold transition"
                                        >
                                            Source <FiExternalLink className="w-3.5 h-3.5" />
                                        </a>
                                    )}
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setActiveVideo(null);
                                            setSearchParams({});
                                        }}
                                        aria-label="Close player"
                                        className="w-9 h-9 rounded-full bg-subtle hover:bg-line text-ink flex items-center justify-center transition"
                                    >
                                        <FiX className="w-4 h-4" />
                                    </button>
                                </div>
                            </div>

                            {activeVideo.description && (
                                <p className="text-sm text-muted leading-relaxed pt-2 border-t border-line/60 whitespace-pre-wrap">
                                    {activeVideo.description}
                                </p>
                            )}
                        </div>
                    </div>

                    {/* Up Next Queue */}
                    <aside className="lg:col-span-4 rounded-[24px] bg-surface border-2 border-line p-4 space-y-3 card-shadow">
                        <h3 className="font-display font-extrabold text-sm uppercase tracking-wider text-muted px-1">
                            Up Next
                        </h3>
                        <div className="space-y-2.5 max-h-[560px] overflow-y-auto pr-1">
                            {upNext.map((v) => (
                                <button
                                    key={v.id}
                                    type="button"
                                    onClick={() => selectVideo(v)}
                                    className="group w-full flex gap-3 p-1.5 rounded-xl hover:bg-subtle text-left transition"
                                >
                                    <div className="relative w-32 aspect-video rounded-lg overflow-hidden bg-black shrink-0">
                                        {v.source === 'youtube' ? (
                                            <img src={v.thumbnail} alt="" loading="lazy" className="w-full h-full object-cover" />
                                        ) : (
                                            <video src={v.mediaUrl} muted preload="metadata" className="w-full h-full object-cover" />
                                        )}
                                        <span className="absolute inset-0 bg-black/25 opacity-0 group-hover:opacity-100 flex items-center justify-center transition">
                                            <FiPlay className="w-5 h-5 text-white fill-white" />
                                        </span>
                                    </div>
                                    <div className="min-w-0 flex-1 py-0.5">
                                        <p className="text-xs font-bold text-ink line-clamp-2 leading-snug">{v.title}</p>
                                        <p className="text-[11px] text-muted truncate mt-1">{v.channelTitle}</p>
                                    </div>
                                </button>
                            ))}
                        </div>
                    </aside>
                </section>
            )}

            {/* CLASSIC 16:9 YOUTUBE VIDEO GRID */}
            {loading ? (
                <Spinner label="Loading video library..." />
            ) : allCombined.length === 0 ? (
                <EmptyState
                    icon={<FiFilm />}
                    title="No videos matched your search"
                    description="Try a different keyword or paste a full YouTube URL into the search bar to watch immediately."
                />
            ) : (
                <section className="space-y-4">
                    {activeVideo && (
                        <h2 className="font-display text-xl font-black text-ink">More videos</h2>
                    )}
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
                        {allCombined.map((v) => {
                            const isActive = activeVideo?.id === v.id;
                            return (
                                <article
                                    key={v.id}
                                    onClick={() => selectVideo(v)}
                                    role="button"
                                    tabIndex={0}
                                    onKeyDown={(e) => e.key === 'Enter' && selectVideo(v)}
                                    className={`group rounded-2xl overflow-hidden bg-surface border-2 transition hover:-translate-y-1 card-shadow cursor-pointer flex flex-col ${
                                        isActive ? 'border-[#ff0033]' : 'border-line hover:border-ink/30'
                                    }`}
                                >
                                    <div className="relative aspect-video bg-black overflow-hidden">
                                        {v.source === 'youtube' ? (
                                            <img
                                                src={v.thumbnail}
                                                alt={v.title}
                                                loading="lazy"
                                                className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                                            />
                                        ) : (
                                            <video src={v.mediaUrl} muted preload="metadata" className="w-full h-full object-cover" />
                                        )}
                                        <span className={`absolute top-2.5 left-2.5 px-2 py-0.5 rounded-md text-[10px] font-extrabold uppercase tracking-wider ${
                                            v.source === 'youtube'
                                                ? 'bg-[#ff0033] text-white'
                                                : 'bg-accent-fill text-white'
                                        }`}>
                                            {v.source === 'youtube' ? 'YouTube' : 'Original'}
                                        </span>
                                        <div className="absolute inset-0 bg-black/0 group-hover:bg-black/30 flex items-center justify-center transition">
                                            <span className="w-12 h-12 rounded-full bg-[#ff0033] text-white flex items-center justify-center shadow-xl opacity-0 group-hover:opacity-100 scale-90 group-hover:scale-100 transition">
                                                <FiPlay className="w-5 h-5 fill-current ml-0.5" />
                                            </span>
                                        </div>
                                    </div>
                                    <div className="p-3.5 space-y-1.5 flex-1">
                                        <h3 className="font-display font-bold text-sm text-ink line-clamp-2 leading-snug">
                                            {v.title}
                                        </h3>
                                        <p className="text-xs text-muted truncate flex items-center gap-1.5">
                                            {v.channelPic && <Avatar src={v.channelPic} name={v.channelTitle} size="xs" />}
                                            <span className="truncate">{v.channelTitle}</span>
                                        </p>
                                    </div>
                                </article>
                            );
                        })}
                    </div>
                </section>
            )}
        </div>
    );
}

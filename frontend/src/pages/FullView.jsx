import { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import {
    FiArrowLeft,
    FiZap,
    FiMessageSquare,
    FiShare2,
    FiStar,
    FiVolume2,
    FiVolumeX,
    FiTv,
    FiPlay,
    FiChevronUp,
    FiChevronDown
} from 'react-icons/fi';
import { apiFetch, getMediaUrl, formatCount } from '../config/api';
import { useToast } from '../context/ToastContext';
import Avatar from '../components/ui/Avatar';
import DialogueDrawer from '../components/DialogueDrawer';
import ShareModal from '../components/ShareModal';
import { Spinner, EmptyState } from '../components/ui/Feedback';

/**
 * Samvaad Cinema Stage — Widescreen theater player + Up Next queue rail (desktop),
 * distinct from TikTok/IG vertical Reels clones.
 */
export default function FullView({ mode = 'single' }) {
    const { postId } = useParams();
    const navigate = useNavigate();
    const toast = useToast();
    const videoRef = useRef(null);

    const [items, setItems] = useState([]);
    const [activeIndex, setActiveIndex] = useState(0);
    const [fetchState, setFetchState] = useState({ key: '', error: '' });
    const [muted, setMuted] = useState(false);
    const [paused, setPaused] = useState(false);
    const [dialogueOpen, setDialogueOpen] = useState(false);
    const [shareOpen, setShareOpen] = useState(false);

    const isReelsMode = mode === 'reels' || !postId;
    const requestKey = isReelsMode ? 'reels' : `post:${postId}`;
    const loading = fetchState.key !== requestKey;
    const error = fetchState.key === requestKey ? fetchState.error : '';

    useEffect(() => {
        let active = true;
        const endpoint = isReelsMode ? '/posts/reels?limit=25' : `/posts/${postId}`;
        apiFetch(endpoint)
            .then((data) => {
                if (!active) return;
                const list = isReelsMode ? (Array.isArray(data) ? data : []) : (data ? [data] : []);
                setItems(list);
                setActiveIndex(0);
                setFetchState({ key: requestKey, error: '' });
            })
            .catch((err) => {
                if (active) setFetchState({ key: requestKey, error: err.message || 'Could not load Cinema stage' });
            });
        return () => { active = false; };
    }, [isReelsMode, postId, requestKey]);

    const current = items[activeIndex];

    useEffect(() => {
        if (!current?.id) return;
        apiFetch(`/posts/${current.id}/view`, { method: 'POST', skipAuthRedirect: true }).catch(() => {});
    }, [current?.id]);

    const handleSpark = async (post) => {
        try {
            const res = await apiFetch(`/posts/${post.id}/like`, { method: 'POST' });
            setItems((prev) => prev.map((p) => (p.id === post.id ? { ...p, isLiked: res.liked, likesCount: res.likesCount } : p)));
        } catch (err) {
            toast.error(err.message);
        }
    };

    const handleCollect = async (post) => {
        try {
            const res = await apiFetch(`/posts/${post.id}/save`, { method: 'POST' });
            setItems((prev) => prev.map((p) => (p.id === post.id ? { ...p, isSaved: res.saved } : p)));
            toast.success(res.saved ? 'Collected in Vault' : 'Removed from Vault');
        } catch (err) {
            toast.error(err.message);
        }
    };

    const togglePlay = () => {
        const v = videoRef.current;
        if (!v) return;
        if (v.paused) {
            v.play().catch(() => {});
            setPaused(false);
        } else {
            v.pause();
            setPaused(true);
        }
    };

    const go = (delta) => {
        setActiveIndex((idx) => Math.max(0, Math.min(items.length - 1, idx + delta)));
        setPaused(false);
    };

    if (loading) {
        return (
            <div className="min-h-screen bg-canvas text-ink flex items-center justify-center">
                <Spinner size="lg" label="Setting up Cinema Stage..." />
            </div>
        );
    }

    if (error || !current) {
        return (
            <div className="min-h-screen studio-mesh text-ink flex flex-col items-center justify-center p-6">
                <div className="max-w-md w-full">
                    <EmptyState
                        icon={<FiTv />}
                        title={error ? 'Stage unavailable' : 'No films in Cinema yet'}
                        description={error || 'Drop a short video post to launch it on the Samvaad Cinema Stage.'}
                        actionLabel={error ? 'Back to Lounge' : 'Upload a Film'}
                        onAction={() => navigate(error ? '/' : '/create')}
                    />
                </div>
            </div>
        );
    }

    const url = getMediaUrl(current.mediaUrl);
    const isVideo = current.mediaType === 'video' || current.category === 'video';

    return (
        <div className="min-h-screen studio-mesh text-ink flex flex-col">
            {/* Top Cinema Bar */}
            <header className="px-4 sm:px-8 h-16 flex items-center justify-between border-b border-line dock-glass shrink-0">
                <div className="flex items-center gap-3">
                    <button
                        type="button"
                        onClick={() => navigate(-1)}
                        aria-label="Go back"
                        className="w-10 h-10 rounded-xl bg-subtle hover:bg-line/70 border border-line text-ink flex items-center justify-center transition"
                    >
                        <FiArrowLeft className="w-5 h-5" />
                    </button>
                    <div>
                        <span className="inline-flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-[0.2em] text-accent">
                            <FiTv className="w-3.5 h-3.5" /> Samvaad Cinema Stage
                        </span>
                        <p className="text-xs text-muted">
                            {isReelsMode ? `Now playing ${activeIndex + 1} of ${items.length}` : 'Featured Screening'}
                        </p>
                    </div>
                </div>

                {isReelsMode && items.length > 1 && (
                    <div className="flex items-center gap-1.5">
                        <button
                            type="button"
                            disabled={activeIndex === 0}
                            onClick={() => go(-1)}
                            aria-label="Previous video"
                            className="w-9 h-9 rounded-xl bg-subtle hover:bg-line/70 border border-line text-ink disabled:opacity-35 flex items-center justify-center"
                        >
                            <FiChevronUp className="w-5 h-5" />
                        </button>
                        <button
                            type="button"
                            disabled={activeIndex === items.length - 1}
                            onClick={() => go(1)}
                            aria-label="Next video"
                            className="w-9 h-9 rounded-xl bg-subtle hover:bg-line/70 border border-line text-ink disabled:opacity-35 flex items-center justify-center"
                        >
                            <FiChevronDown className="w-5 h-5" />
                        </button>
                    </div>
                )}
            </header>

            {/* Stage + Queue Rail */}
            <div className="flex-1 max-w-[1400px] w-full mx-auto p-4 sm:p-6 grid lg:grid-cols-12 gap-6 items-start">
                {/* Main Theater Screen */}
                <div className={`${items.length > 1 ? 'lg:col-span-8' : 'lg:col-span-12 max-w-4xl mx-auto w-full'} space-y-5`}>
                    <div className="relative rounded-[32px] overflow-hidden bg-black border-2 border-line pop-shadow aspect-[16/10] sm:aspect-[16/9] flex items-center justify-center">
                        {isVideo && url ? (
                            <>
                                <video
                                    key={current.id}
                                    ref={videoRef}
                                    src={url}
                                    autoPlay
                                    loop
                                    muted={muted}
                                    playsInline
                                    onClick={togglePlay}
                                    className="w-full h-full object-contain cursor-pointer"
                                />
                                {paused && (
                                    <button
                                        type="button"
                                        onClick={togglePlay}
                                        aria-label="Play"
                                        className="absolute inset-0 m-auto w-16 h-16 rounded-2xl bg-accent-fill text-white flex items-center justify-center shadow-xl"
                                    >
                                        <FiPlay className="w-7 h-7 fill-white ml-0.5" />
                                    </button>
                                )}
                                <button
                                    type="button"
                                    onClick={() => setMuted((m) => !m)}
                                    aria-label={muted ? 'Unmute' : 'Mute'}
                                    className="absolute bottom-4 right-4 w-10 h-10 rounded-xl bg-black/70 hover:bg-black text-white flex items-center justify-center backdrop-blur-md"
                                >
                                    {muted ? <FiVolumeX className="w-5 h-5" /> : <FiVolume2 className="w-5 h-5" />}
                                </button>
                            </>
                        ) : url ? (
                            <img src={url} alt={current.caption || 'Screening'} className="w-full h-full object-contain" />
                        ) : (
                            <p className="p-8 text-lg text-white text-center max-w-xl leading-relaxed">{current.caption}</p>
                        )}
                    </div>

                    {/* Screening Details & Action Dock */}
                    <div className="rounded-[28px] bg-surface border-2 border-line p-5 card-shadow flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div className="space-y-2 min-w-0">
                            <Link to={`/profile/${current.User?.id || current.userId}`} className="inline-flex items-center gap-2.5 group">
                                <Avatar src={current.User?.profilePic} name={current.User?.username} size="sm" />
                                <span className="font-display font-bold text-sm text-ink group-hover:text-accent transition">
                                    @{current.User?.username}
                                </span>
                            </Link>
                            {current.caption && (
                                <p className="text-sm text-ink leading-relaxed max-w-2xl">{current.caption}</p>
                            )}
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                            <button
                                type="button"
                                onClick={() => handleSpark(current)}
                                className={`inline-flex items-center gap-1.5 px-4 py-2.5 rounded-2xl text-xs font-extrabold transition ${
                                    current.isLiked ? 'bg-accent-fill text-white sticker-shadow' : 'bg-subtle hover:bg-accent-soft text-ink hover:text-accent'
                                }`}
                            >
                                <FiZap className={`w-4 h-4 ${current.isLiked ? 'fill-white' : ''}`} />
                                {formatCount(current.likesCount)}
                            </button>
                            <button
                                type="button"
                                onClick={() => setDialogueOpen(true)}
                                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-2xl bg-teal-fill text-white text-xs font-extrabold sticker-shadow hover:opacity-92 transition"
                            >
                                <FiMessageSquare className="w-4 h-4" />
                                {formatCount(current.commentsCount)}
                            </button>
                            <button
                                type="button"
                                onClick={() => setShareOpen(true)}
                                aria-label="Share"
                                className="w-10 h-10 rounded-2xl bg-subtle hover:bg-line/70 text-ink flex items-center justify-center transition"
                            >
                                <FiShare2 className="w-4 h-4" />
                            </button>
                            <button
                                type="button"
                                onClick={() => handleCollect(current)}
                                aria-label="Collect"
                                className={`w-10 h-10 rounded-2xl flex items-center justify-center transition ${
                                    current.isSaved ? 'bg-amber-fill text-[#1b1714]' : 'bg-subtle hover:bg-amber-soft text-ink'
                                }`}
                            >
                                <FiStar className={`w-4 h-4 ${current.isSaved ? 'fill-current' : ''}`} />
                            </button>
                        </div>
                    </div>
                </div>

                {/* Up Next Queue Rail */}
                {items.length > 1 && (
                    <aside className="lg:col-span-4 rounded-[28px] bg-surface border-2 border-line p-4 card-shadow space-y-3 max-h-[75vh] overflow-y-auto">
                        <h2 className="text-xs font-extrabold uppercase tracking-[0.18em] text-muted px-2">
                            Up Next in Cinema
                        </h2>
                        {items.map((item, idx) => {
                            const thumb = getMediaUrl(item.mediaUrl);
                            const active = idx === activeIndex;
                            return (
                                <button
                                    key={item.id}
                                    type="button"
                                    onClick={() => { setActiveIndex(idx); setPaused(false); }}
                                    className={`w-full flex items-center gap-3 p-2.5 rounded-2xl text-left transition border-2 ${
                                        active
                                            ? 'bg-accent-soft border-accent text-ink'
                                            : 'border-transparent hover:bg-subtle text-ink'
                                    }`}
                                >
                                    <div className="w-24 h-16 rounded-xl overflow-hidden bg-black shrink-0 relative">
                                        {thumb && <video src={thumb} muted preload="metadata" className="w-full h-full object-cover" />}
                                        {active && (
                                            <span className="absolute inset-0 bg-accent-fill/45 flex items-center justify-center">
                                                <FiPlay className="w-5 h-5 fill-white text-white" />
                                            </span>
                                        )}
                                    </div>
                                    <div className="min-w-0 flex-1">
                                        <p className="text-xs font-bold line-clamp-2 leading-snug text-ink">
                                            {item.caption || `Clip by @${item.User?.username}`}
                                        </p>
                                        <p className="text-[11px] text-muted mt-1">@{item.User?.username}</p>
                                    </div>
                                </button>
                            );
                        })}
                    </aside>
                )}
            </div>

            {dialogueOpen && (
                <DialogueDrawer
                    post={current}
                    onClose={() => setDialogueOpen(false)}
                    onCountChange={(cnt) =>
                        setItems((prev) => prev.map((p) => (p.id === current.id ? { ...p, commentsCount: cnt } : p)))
                    }
                />
            )}

            {shareOpen && (
                <ShareModal
                    post={current}
                    onClose={() => setShareOpen(false)}
                    onShared={(sc) =>
                        setItems((prev) =>
                            prev.map((p) => (p.id === current.id ? { ...p, sharesCount: sc ?? (p.sharesCount || 0) + 1 } : p))
                        )
                    }
                />
            )}
        </div>
    );
}

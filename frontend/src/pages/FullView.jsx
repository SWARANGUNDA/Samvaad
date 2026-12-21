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
    FiPlay,
    FiRadio,
    FiChevronUp,
    FiChevronDown,
    FiFilm
} from 'react-icons/fi';
import { apiFetch, getMediaUrl, formatCount } from '../config/api';
import { useToast } from '../context/ToastContext';
import Avatar from '../components/ui/Avatar';
import DialogueDrawer from '../components/DialogueDrawer';
import ShareModal from '../components/ShareModal';
import { Spinner, EmptyState } from '../components/ui/Feedback';

function ReelSlide({
    post,
    muted,
    onToggleMute,
    onSpark,
    onCollect,
    onOpenDialogue,
    onOpenShare,
    onHostParty,
    onVideoTime
}) {
    const videoRef = useRef(null);
    const [paused, setPaused] = useState(false);
    const [burst, setBurst] = useState(false);
    const url = getMediaUrl(post.mediaUrl);
    const isVideo = post.mediaType === 'video' || post.category === 'video';

    useEffect(() => {
        if (!videoRef.current) return;
        const obs = new IntersectionObserver(
            (entries) => {
                const visible = entries[0]?.isIntersecting;
                if (visible) {
                    videoRef.current?.play().catch(() => {});
                    setPaused(false);
                    apiFetch(`/posts/${post.id}/view`, { method: 'POST', skipAuthRedirect: true }).catch(() => {});
                } else {
                    videoRef.current?.pause();
                }
            },
            { threshold: 0.7 }
        );
        obs.observe(videoRef.current);
        return () => obs.disconnect();
    }, [post.id]);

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

    const handleDoubleTap = () => {
        setBurst(true);
        setTimeout(() => setBurst(false), 650);
        if (!post.isLiked) onSpark(post);
    };

    return (
        <section className="relative h-screen w-full snap-start snap-always flex items-center justify-center bg-[#0d0c12] overflow-hidden">
            {/* Ambient Blurred Backdrop on wide desktop screens */}
            {isVideo && url && (
                <video
                    src={url}
                    muted
                    loop
                    playsInline
                    aria-hidden="true"
                    className="hidden md:block absolute inset-0 w-full h-full object-cover opacity-20 blur-3xl scale-110 pointer-events-none"
                />
            )}

            {/* Vertical 9:16 Reel Stage */}
            <div
                className="relative h-full w-full md:h-[94vh] md:w-auto md:aspect-[9/16] md:rounded-[32px] overflow-hidden bg-black md:border-2 md:border-white/15 shadow-2xl flex items-center justify-center"
                onDoubleClick={handleDoubleTap}
            >
                {isVideo && url ? (
                    <>
                        <video
                            ref={videoRef}
                            src={url}
                            loop
                            muted={muted}
                            playsInline
                            onClick={togglePlay}
                            onTimeUpdate={(e) => onVideoTime?.(post.id, e.currentTarget.currentTime)}
                            className="h-full w-full object-contain cursor-pointer"
                        />
                        {paused && (
                            <button
                                type="button"
                                onClick={togglePlay}
                                aria-label="Resume reel"
                                className="absolute inset-0 m-auto w-16 h-16 rounded-2xl bg-accent-fill/90 text-white flex items-center justify-center shadow-xl"
                            >
                                <FiPlay className="w-7 h-7 fill-white ml-1" />
                            </button>
                        )}
                    </>
                ) : url ? (
                    <img src={url} alt={post.caption || 'Reel'} className="h-full w-full object-contain" />
                ) : (
                    <div className="p-8 text-white max-w-sm">
                        <p className="font-display text-xl font-bold leading-snug">{post.caption}</p>
                    </div>
                )}

                {burst && (
                    <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                        <FiZap className="w-24 h-24 text-[#fbbf24] fill-[#fbbf24] drop-shadow-2xl animate-ping" />
                    </div>
                )}

                {/* Bottom Caption Overlay */}
                <div className="pointer-events-none absolute inset-x-0 bottom-0 px-5 pt-24 pb-7 bg-gradient-to-t from-black/90 via-black/45 to-transparent text-white space-y-2.5 pr-20">
                    <Link
                        to={`/profile/${post.User?.id || post.userId}`}
                        className="pointer-events-auto inline-flex items-center gap-2.5 group"
                    >
                        <Avatar src={post.User?.profilePic} name={post.User?.username} size="sm" />
                        <span className="font-display font-bold text-sm group-hover:underline">@{post.User?.username}</span>
                    </Link>
                    {post.caption && (
                        <p className="text-sm text-white/90 line-clamp-3 leading-snug">{post.caption}</p>
                    )}
                    {isVideo && (
                        <button
                            type="button"
                            onClick={() => onHostParty(post)}
                            className="pointer-events-auto inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-amber-fill text-[#1b1714] text-[11px] font-extrabold shadow-md hover:opacity-92 transition"
                        >
                            <FiRadio className="w-3.5 h-3.5" /> Host Watch Party
                        </button>
                    )}
                </div>

                {/* Right Floating Action Rail */}
                <div className="absolute right-3 bottom-8 flex flex-col items-center gap-4 text-white z-10">
                    <button type="button" onClick={() => onSpark(post)} aria-label="Spark" className="flex flex-col items-center gap-1">
                        <span className={`w-11 h-11 rounded-2xl flex items-center justify-center backdrop-blur-md transition active:scale-90 ${post.isLiked ? 'bg-accent-fill text-white' : 'bg-white/15 hover:bg-white/25'}`}>
                            <FiZap className={`w-5 h-5 ${post.isLiked ? 'fill-white' : ''}`} />
                        </span>
                        <span className="text-[11px] font-bold">{formatCount(post.likesCount)}</span>
                    </button>

                    <button type="button" onClick={() => onOpenDialogue(post)} aria-label="Stance Dialogue" className="flex flex-col items-center gap-1">
                        <span className="w-11 h-11 rounded-2xl bg-teal-fill/90 hover:bg-teal-fill flex items-center justify-center backdrop-blur-md transition">
                            <FiMessageSquare className="w-5 h-5" />
                        </span>
                        <span className="text-[11px] font-bold">{formatCount(post.commentsCount)}</span>
                    </button>

                    <button type="button" onClick={() => onOpenShare(post)} aria-label="Share" className="flex flex-col items-center gap-1">
                        <span className="w-11 h-11 rounded-2xl bg-white/15 hover:bg-white/25 flex items-center justify-center backdrop-blur-md transition">
                            <FiShare2 className="w-5 h-5" />
                        </span>
                        <span className="text-[11px] font-bold">{formatCount(post.sharesCount)}</span>
                    </button>

                    <button type="button" onClick={() => onCollect(post)} aria-label="Collect" className="w-11 h-11 rounded-2xl flex items-center justify-center backdrop-blur-md transition bg-white/15 hover:bg-white/25">
                        <FiStar className={`w-5 h-5 ${post.isSaved ? 'fill-[#fbbf24] text-[#fbbf24]' : ''}`} />
                    </button>

                    {isVideo && (
                        <button type="button" onClick={onToggleMute} aria-label={muted ? 'Unmute' : 'Mute'} className="w-11 h-11 rounded-2xl bg-white/15 hover:bg-white/25 flex items-center justify-center backdrop-blur-md transition">
                            {muted ? <FiVolumeX className="w-5 h-5" /> : <FiVolume2 className="w-5 h-5" />}
                        </button>
                    )}
                </div>
            </div>
        </section>
    );
}

export default function FullView({ mode = 'reels' }) {
    const { postId } = useParams();
    const navigate = useNavigate();
    const toast = useToast();
    const containerRef = useRef(null);
    const timeMapRef = useRef({});

    const [items, setItems] = useState([]);
    const [fetchState, setFetchState] = useState({ key: '', error: '' });
    const [muted, setMuted] = useState(true);
    const [dialoguePost, setDialoguePost] = useState(null);
    const [sharePost, setSharePost] = useState(null);
    const [hosting, setHosting] = useState(false);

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
                setItems(isReelsMode ? (Array.isArray(data) ? data : []) : (data ? [data] : []));
                setFetchState({ key: requestKey, error: '' });
            })
            .catch((err) => {
                if (active) setFetchState({ key: requestKey, error: err.message || 'Could not load Reels' });
            });
        return () => { active = false; };
    }, [isReelsMode, postId, requestKey]);

    const scrollBySlide = (dir) => {
        if (!containerRef.current) return;
        containerRef.current.scrollBy({ top: dir * window.innerHeight, behavior: 'smooth' });
    };

    // Keyboard arrow navigation
    useEffect(() => {
        if (!isReelsMode || dialoguePost || sharePost) return;
        const onKey = (e) => {
            if (e.key === 'ArrowDown') { e.preventDefault(); scrollBySlide(1); }
            else if (e.key === 'ArrowUp') { e.preventDefault(); scrollBySlide(-1); }
            else if (e.key === 'm' || e.key === 'M') setMuted((m) => !m);
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [isReelsMode, dialoguePost, sharePost]);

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

    const handleHostParty = async (post) => {
        if (hosting) return;
        setHosting(true);
        try {
            const party = await apiFetch('/parties', {
                method: 'POST',
                body: {
                    title: post.caption ? post.caption.slice(0, 60) : `Watch with @${post.User?.username}`,
                    postId: post.id
                }
            });
            toast.success('Watch Party launched!');
            navigate(`/parties/${party.code}`);
        } catch (err) {
            toast.error(err.message || 'Could not launch party');
        } finally {
            setHosting(false);
        }
    };

    return (
        <div className="relative min-h-screen bg-[#0d0c12] text-white">
            {/* Floating Top Header */}
            <div className="fixed top-4 left-4 right-4 z-30 flex items-center justify-between pointer-events-none">
                <div className="flex items-center gap-3 pointer-events-auto">
                    <button
                        type="button"
                        onClick={() => navigate(-1)}
                        aria-label="Go back"
                        className="w-10 h-10 rounded-xl bg-black/55 hover:bg-black/80 border border-white/15 backdrop-blur-md flex items-center justify-center transition"
                    >
                        <FiArrowLeft className="w-5 h-5" />
                    </button>
                    <span className="font-display font-bold text-base tracking-tight drop-shadow px-3 py-1 rounded-xl bg-black/45 backdrop-blur-md border border-white/10">
                        {isReelsMode ? 'Reels' : 'Spotlight'}
                    </span>
                </div>

                {isReelsMode && items.length > 1 && (
                    <div className="hidden md:flex flex-col gap-2 fixed right-6 top-1/2 -translate-y-1/2 pointer-events-auto">
                        <button type="button" onClick={() => scrollBySlide(-1)} aria-label="Previous reel" className="w-10 h-10 rounded-xl bg-white/10 hover:bg-white/25 border border-white/15 backdrop-blur-md flex items-center justify-center transition">
                            <FiChevronUp className="w-5 h-5" />
                        </button>
                        <button type="button" onClick={() => scrollBySlide(1)} aria-label="Next reel" className="w-10 h-10 rounded-xl bg-white/10 hover:bg-white/25 border border-white/15 backdrop-blur-md flex items-center justify-center transition">
                            <FiChevronDown className="w-5 h-5" />
                        </button>
                    </div>
                )}
            </div>

            {loading ? (
                <div className="min-h-screen flex items-center justify-center">
                    <Spinner size="lg" label="Loading Reels..." />
                </div>
            ) : error || items.length === 0 ? (
                <div className="min-h-screen flex items-center justify-center p-6 bg-canvas text-ink">
                    <div className="max-w-md w-full">
                        <EmptyState
                            icon={<FiFilm />}
                            title={error ? 'Unable to load reels' : 'No reels yet'}
                            description={error || 'Drop a short video post to start scrolling Reels.'}
                            actionLabel={error ? 'Back to Lounge' : 'Drop a Reel'}
                            onAction={() => navigate(error ? '/' : '/create')}
                        />
                    </div>
                </div>
            ) : (
                <div ref={containerRef} className="h-screen overflow-y-scroll snap-y snap-mandatory no-scrollbar">
                    {items.map((post) => (
                        <ReelSlide
                            key={post.id}
                            post={post}
                            muted={muted}
                            onToggleMute={() => setMuted((m) => !m)}
                            onSpark={handleSpark}
                            onCollect={handleCollect}
                            onOpenDialogue={(p) => setDialoguePost(p)}
                            onOpenShare={(p) => setSharePost(p)}
                            onHostParty={handleHostParty}
                            onVideoTime={(pid, t) => { timeMapRef.current[pid] = t; }}
                        />
                    ))}
                </div>
            )}

            {dialoguePost && (
                <DialogueDrawer
                    post={dialoguePost}
                    currentMediaTime={timeMapRef.current[dialoguePost.id] ?? null}
                    onClose={() => setDialoguePost(null)}
                    onCountChange={(cnt) =>
                        setItems((prev) => prev.map((p) => (p.id === dialoguePost.id ? { ...p, commentsCount: cnt } : p)))
                    }
                />
            )}

            {sharePost && (
                <ShareModal
                    post={sharePost}
                    onClose={() => setSharePost(null)}
                    onShared={(sc) =>
                        setItems((prev) =>
                            prev.map((p) => (p.id === sharePost.id ? { ...p, sharesCount: sc ?? (p.sharesCount || 0) + 1 } : p))
                        )
                    }
                />
            )}
        </div>
    );
}

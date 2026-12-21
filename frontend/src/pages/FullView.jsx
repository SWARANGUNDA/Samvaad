import { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import {
    FiArrowLeft,
    FiHeart,
    FiMessageCircle,
    FiSend,
    FiBookmark,
    FiVolume2,
    FiVolumeX,
    FiFilm,
    FiPlay
} from 'react-icons/fi';
import { apiFetch, getMediaUrl, formatCount } from '../config/api';
import { useToast } from '../context/ToastContext';
import Avatar from '../components/ui/Avatar';
import PostDetailModal from '../components/PostDetailModal';
import ShareModal from '../components/ShareModal';
import { Spinner, EmptyState } from '../components/ui/Feedback';

function ReelSlide({ post, muted, onToggleMute, onLike, onSave, onComment, onShare }) {
    const videoRef = useRef(null);
    const [paused, setPaused] = useState(false);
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

    return (
        <section className="relative h-screen w-full snap-start flex items-center justify-center bg-black overflow-hidden">
            {isVideo && url ? (
                <>
                    <video
                        ref={videoRef}
                        src={url}
                        loop
                        muted={muted}
                        playsInline
                        onClick={togglePlay}
                        className="h-full w-full max-w-[460px] object-contain cursor-pointer"
                    />
                    {paused && (
                        <button
                            type="button"
                            onClick={togglePlay}
                            aria-label="Resume video"
                            className="absolute inset-0 m-auto w-16 h-16 rounded-full bg-black/55 text-white flex items-center justify-center backdrop-blur-sm"
                        >
                            <FiPlay className="w-7 h-7 fill-white ml-1" />
                        </button>
                    )}
                </>
            ) : url ? (
                <img src={url} alt={post.caption || 'Post'} className="h-full w-full max-w-[520px] object-contain" />
            ) : (
                <div className="max-w-md mx-6 rounded-3xl bg-white/10 backdrop-blur-md p-8 text-white">
                    <p className="text-lg leading-relaxed whitespace-pre-wrap">{post.caption}</p>
                </div>
            )}

            {/* Bottom Caption Overlay */}
            <div className="pointer-events-none absolute inset-x-0 bottom-0 flex justify-center">
                <div className="w-full max-w-[460px] px-5 pt-20 pb-8 bg-gradient-to-t from-black/85 via-black/40 to-transparent text-white space-y-2">
                    <Link
                        to={`/profile/${post.User?.id || post.userId}`}
                        className="pointer-events-auto inline-flex items-center gap-2.5 group"
                    >
                        <Avatar src={post.User?.profilePic} name={post.User?.username} size="sm" />
                        <span className="text-sm font-bold group-hover:underline">@{post.User?.username}</span>
                    </Link>
                    {post.caption && (
                        <p className="text-sm text-white/90 line-clamp-3 leading-snug">{post.caption}</p>
                    )}
                </div>
            </div>

            {/* Right Action Rail */}
            <div className="absolute right-4 sm:right-[max(1.5rem,calc(50%-290px))] bottom-24 flex flex-col items-center gap-5 text-white z-10">
                <button
                    type="button"
                    onClick={() => onLike(post)}
                    aria-label="Like"
                    className="flex flex-col items-center gap-1"
                >
                    <span className={`w-12 h-12 rounded-full flex items-center justify-center backdrop-blur-md transition ${post.isLiked ? 'bg-rose text-white' : 'bg-white/15 hover:bg-white/25'}`}>
                        <FiHeart className={`w-6 h-6 ${post.isLiked ? 'fill-white' : ''}`} />
                    </span>
                    <span className="text-xs font-semibold">{formatCount(post.likesCount)}</span>
                </button>

                <button
                    type="button"
                    onClick={() => onComment(post)}
                    aria-label="Comments"
                    className="flex flex-col items-center gap-1"
                >
                    <span className="w-12 h-12 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center backdrop-blur-md transition">
                        <FiMessageCircle className="w-6 h-6" />
                    </span>
                    <span className="text-xs font-semibold">{formatCount(post.commentsCount)}</span>
                </button>

                <button
                    type="button"
                    onClick={() => onShare(post)}
                    aria-label="Share"
                    className="flex flex-col items-center gap-1"
                >
                    <span className="w-12 h-12 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center backdrop-blur-md transition">
                        <FiSend className="w-5 h-5" />
                    </span>
                    <span className="text-xs font-semibold">{formatCount(post.sharesCount)}</span>
                </button>

                <button
                    type="button"
                    onClick={() => onSave(post)}
                    aria-label="Save"
                    className="w-12 h-12 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center backdrop-blur-md transition"
                >
                    <FiBookmark className={`w-5 h-5 ${post.isSaved ? 'fill-white' : ''}`} />
                </button>

                {isVideo && (
                    <button
                        type="button"
                        onClick={onToggleMute}
                        aria-label={muted ? 'Unmute video' : 'Mute video'}
                        className="w-12 h-12 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center backdrop-blur-md transition"
                    >
                        {muted ? <FiVolumeX className="w-5 h-5" /> : <FiVolume2 className="w-5 h-5" />}
                    </button>
                )}
            </div>
        </section>
    );
}

export default function FullView({ mode = 'single' }) {
    const { postId } = useParams();
    const navigate = useNavigate();
    const toast = useToast();

    const [items, setItems] = useState([]);
    const [fetchState, setFetchState] = useState({ key: '', error: '' });
    const [muted, setMuted] = useState(true);
    const [commentPost, setCommentPost] = useState(null);
    const [sharePost, setSharePost] = useState(null);

    const isReelsMode = mode === 'reels' || !postId;
    const requestKey = isReelsMode ? 'reels' : `post:${postId}`;
    const loading = fetchState.key !== requestKey;
    const error = fetchState.key === requestKey ? fetchState.error : '';

    useEffect(() => {
        let active = true;
        const endpoint = isReelsMode ? '/posts/reels?limit=20' : `/posts/${postId}`;
        apiFetch(endpoint)
            .then((data) => {
                if (!active) return;
                setItems(isReelsMode ? (Array.isArray(data) ? data : []) : (data ? [data] : []));
                setFetchState({ key: requestKey, error: '' });
            })
            .catch((err) => {
                if (active) setFetchState({ key: requestKey, error: err.message || 'Could not load content' });
            });
        return () => { active = false; };
    }, [isReelsMode, postId, requestKey]);

    const handleLike = async (post) => {
        try {
            const res = await apiFetch(`/posts/${post.id}/like`, { method: 'POST' });
            setItems((prev) => prev.map((p) => (p.id === post.id ? { ...p, isLiked: res.liked, likesCount: res.likesCount } : p)));
        } catch (err) {
            toast.error(err.message);
        }
    };

    const handleSave = async (post) => {
        try {
            const res = await apiFetch(`/posts/${post.id}/save`, { method: 'POST' });
            setItems((prev) => prev.map((p) => (p.id === post.id ? { ...p, isSaved: res.saved } : p)));
            toast.success(res.saved ? 'Saved!' : 'Removed from saved');
        } catch (err) {
            toast.error(err.message);
        }
    };

    return (
        <div className="relative min-h-screen bg-black text-white">
            {/* Floating Back Header */}
            <div className="fixed top-4 left-4 z-30 flex items-center gap-3">
                <button
                    type="button"
                    onClick={() => navigate(-1)}
                    aria-label="Go back"
                    className="w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 backdrop-blur-md flex items-center justify-center transition"
                >
                    <FiArrowLeft className="w-5 h-5" />
                </button>
                <span className="font-display font-bold text-base tracking-tight drop-shadow">
                    {isReelsMode ? 'Reels' : 'Post'}
                </span>
            </div>

            {loading ? (
                <div className="min-h-screen flex items-center justify-center">
                    <Spinner size="lg" label={isReelsMode ? 'Loading Reels...' : 'Loading post...'} />
                </div>
            ) : error || items.length === 0 ? (
                <div className="min-h-screen flex items-center justify-center p-6 bg-canvas text-ink">
                    <div className="max-w-md w-full">
                        <EmptyState
                            icon={<FiFilm />}
                            title={error ? 'Unable to load' : 'No reels uploaded yet'}
                            description={error || 'Upload a short video post to watch it in the vertical Reels player.'}
                            actionLabel={error ? 'Back to Feed' : 'Upload a Reel'}
                            onAction={() => navigate(error ? '/' : '/create')}
                        />
                    </div>
                </div>
            ) : (
                <div className="h-screen overflow-y-scroll snap-y snap-mandatory no-scrollbar">
                    {items.map((post) => (
                        <ReelSlide
                            key={post.id}
                            post={post}
                            muted={muted}
                            onToggleMute={() => setMuted((m) => !m)}
                            onLike={handleLike}
                            onSave={handleSave}
                            onComment={(p) => setCommentPost(p)}
                            onShare={(p) => setSharePost(p)}
                        />
                    ))}
                </div>
            )}

            {commentPost && (
                <PostDetailModal
                    post={commentPost}
                    onClose={() => setCommentPost(null)}
                    onUpdated={(updated) => setItems((prev) => prev.map((p) => (p.id === updated.id ? { ...p, ...updated } : p)))}
                    onDeleted={(id) => {
                        setItems((prev) => prev.filter((p) => p.id !== id));
                        setCommentPost(null);
                    }}
                />
            )}

            {sharePost && (
                <ShareModal
                    post={sharePost}
                    onClose={() => setSharePost(null)}
                    onShared={(sharesCount) => {
                        setItems((prev) => prev.map((p) => (p.id === sharePost.id ? { ...p, sharesCount: sharesCount ?? (p.sharesCount || 0) + 1 } : p)));
                    }}
                />
            )}
        </div>
    );
}

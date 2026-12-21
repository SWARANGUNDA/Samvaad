import { useState, useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
    FiZap,
    FiMessageSquare,
    FiShare2,
    FiStar,
    FiMoreHorizontal,
    FiTrash2,
    FiEdit2,
    FiMusic,
    FiPlay,
    FiBookOpen,
    FiCheck,
    FiX
} from 'react-icons/fi';
import { apiFetch, getMediaUrl, formatRelativeTime, formatCount } from '../config/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useSocket, useSocketEvent } from '../context/SocketContext';
import Avatar from './ui/Avatar';
import Button from './ui/Button';
import LikesModal from './LikesModal';
import ShareModal from './ShareModal';
import DialogueDrawer from './DialogueDrawer';

const BLOG_THEMES = [
    'bg-plum-fill text-white',
    'bg-teal-fill text-white',
    'bg-gradient-to-br from-[#fbbf24] via-[#f59e0b] to-[#fb923c] text-[#1b1714]',
    'bg-gradient-to-br from-[#231942] via-[#5e548e] to-[#6d28d9] text-white'
];

export default function PostCard({ post: initialPost, featured = false, onDeleted, onUpdated, onOpenDetail }) {
    const { user } = useAuth();
    const toast = useToast();
    const navigate = useNavigate();
    const { socket } = useSocket() || {};

    const [post, setPost] = useState(initialPost);
    const [menuOpen, setMenuOpen] = useState(false);
    const [editing, setEditing] = useState(false);
    const [editCaption, setEditCaption] = useState(initialPost.caption || '');
    const [editSongTitle, setEditSongTitle] = useState(initialPost.songTitle || '');
    const [savingEdit, setSavingEdit] = useState(false);

    const [showDialogue, setShowDialogue] = useState(false);
    const [showLikes, setShowLikes] = useState(false);
    const [showShare, setShowShare] = useState(false);
    const [playingAudio, setPlayingAudio] = useState(false);
    const [mediaTime, setMediaTime] = useState(0);

    const viewTrackedRef = useRef(false);
    const cardRef = useRef(null);
    const mediaElRef = useRef(null);

    const seekTo = (sec) => {
        if (mediaElRef.current) {
            mediaElRef.current.currentTime = sec;
            mediaElRef.current.play?.().catch(() => {});
        }
    };

    useEffect(() => { setPost(initialPost); }, [initialPost]);

    useEffect(() => {
        if (!socket || !post?.id) return;
        socket.emit('post:join', post.id);
        return () => socket.emit('post:leave', post.id);
    }, [socket, post?.id]);

    useEffect(() => {
        if (!cardRef.current || !post?.id || viewTrackedRef.current) return;
        const obs = new IntersectionObserver(
            (entries) => {
                if (entries[0]?.isIntersecting && !viewTrackedRef.current) {
                    viewTrackedRef.current = true;
                    apiFetch(`/posts/${post.id}/view`, { method: 'POST', skipAuthRedirect: true }).catch(() => {});
                    obs.disconnect();
                }
            },
            { threshold: 0.45 }
        );
        obs.observe(cardRef.current);
        return () => obs.disconnect();
    }, [post?.id]);

    useSocketEvent('post:like', (data) => {
        if (Number(data.postId) === Number(post.id)) setPost((p) => ({ ...p, likesCount: data.likesCount }));
    });
    useSocketEvent('post:comment', (data) => {
        if (Number(data.postId) === Number(post.id)) setPost((p) => ({ ...p, commentsCount: data.commentsCount }));
    });
    useSocketEvent('post:share', (data) => {
        if (Number(data.postId) === Number(post.id)) setPost((p) => ({ ...p, sharesCount: data.sharesCount }));
    });

    const isOwner = user?.id === post.userId || user?.id === post.User?.id;
    const mediaUrl = getMediaUrl(post.mediaUrl);
    const isVideo = post.mediaType === 'video' || post.category === 'video';
    const isAudio = post.mediaType === 'audio' || post.category === 'music';
    const isBlog = post.category === 'blog' && !mediaUrl;

    const handleSpark = async () => {
        const prev = { isLiked: post.isLiked, likesCount: post.likesCount || 0 };
        const nextLiked = !post.isLiked;
        setPost((p) => ({
            ...p,
            isLiked: nextLiked,
            likesCount: Math.max(0, (p.likesCount || 0) + (nextLiked ? 1 : -1))
        }));
        try {
            const res = await apiFetch(`/posts/${post.id}/like`, { method: 'POST' });
            const updated = { ...post, isLiked: res.liked, likesCount: res.likesCount };
            setPost(updated);
            onUpdated?.(updated);
        } catch (err) {
            setPost((p) => ({ ...p, ...prev }));
            toast.error(err.message);
        }
    };

    const handleCollect = async () => {
        const prev = post.isSaved;
        setPost((p) => ({ ...p, isSaved: !prev }));
        try {
            const res = await apiFetch(`/posts/${post.id}/save`, { method: 'POST' });
            const updated = { ...post, isSaved: res.saved };
            setPost(updated);
            onUpdated?.(updated);
            toast.success(res.saved ? 'Collected in your Vault' : 'Removed from Vault');
        } catch (err) {
            setPost((p) => ({ ...p, isSaved: prev }));
            toast.error(err.message);
        }
    };

    const handleDelete = async () => {
        setMenuOpen(false);
        const ok = await toast.confirm({
            title: 'Remove this drop?',
            message: 'It will be permanently deleted from your studio and the lounge.',
            confirmLabel: 'Remove',
            danger: true
        });
        if (!ok) return;
        try {
            await apiFetch(`/posts/${post.id}`, { method: 'DELETE' });
            toast.success('Removed from lounge');
            onDeleted?.(post.id);
        } catch (err) {
            toast.error(err.message);
        }
    };

    const handleSaveEdit = async (e) => {
        e.preventDefault();
        setSavingEdit(true);
        try {
            const updated = await apiFetch(`/posts/${post.id}`, {
                method: 'PUT',
                body: {
                    caption: editCaption,
                    ...(post.category === 'music' ? { songTitle: editSongTitle } : {})
                }
            });
            setPost(updated);
            onUpdated?.(updated);
            setEditing(false);
            toast.success('Updated!');
        } catch (err) {
            toast.error(err.message);
        } finally {
            setSavingEdit(false);
        }
    };

    const readMinutes = Math.max(1, Math.ceil(((post.caption || '').split(/\s+/).length) / 140));
    const blogTheme = BLOG_THEMES[(post.id || 0) % BLOG_THEMES.length];

    const OwnerMenu = () => isOwner && (
        <div className="relative">
            <button
                type="button"
                onClick={(e) => { e.stopPropagation(); setMenuOpen((o) => !o); }}
                aria-label="Manage post"
                className="w-8 h-8 rounded-xl bg-black/10 hover:bg-black/20 flex items-center justify-center transition"
            >
                <FiMoreHorizontal className="w-4 h-4" />
            </button>
            {menuOpen && (
                <div
                    className="absolute right-0 mt-1 w-36 rounded-2xl bg-elevated text-ink border-2 border-line pop-shadow py-1 z-30"
                    onMouseLeave={() => setMenuOpen(false)}
                >
                    <button
                        type="button"
                        onClick={() => {
                            setMenuOpen(false);
                            setEditCaption(post.caption || '');
                            setEditSongTitle(post.songTitle || '');
                            setEditing(true);
                        }}
                        className="w-full px-3.5 py-2 text-left text-xs font-bold hover:bg-subtle flex items-center gap-2"
                    >
                        <FiEdit2 className="w-3.5 h-3.5 text-teal" /> Edit
                    </button>
                    <button
                        type="button"
                        onClick={handleDelete}
                        className="w-full px-3.5 py-2 text-left text-xs font-bold text-danger hover:bg-rose-soft/60 flex items-center gap-2"
                    >
                        <FiTrash2 className="w-3.5 h-3.5" /> Remove
                    </button>
                </div>
            )}
        </div>
    );

    const ReactionBar = ({ darkBg = false }) => (
        <div className={`flex flex-wrap items-center justify-between gap-2 pt-3 border-t ${darkBg ? 'border-white/15' : 'border-line/80'}`}>
            <div className="flex items-center gap-1.5">
                <button
                    type="button"
                    onClick={handleSpark}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-extrabold transition active:scale-95 ${
                    post.isLiked
                            ? 'bg-accent-fill text-white shadow-sm'
                            : darkBg
                                ? 'bg-white/15 text-white hover:bg-white/25'
                                : 'bg-subtle text-ink hover:bg-accent-soft hover:text-accent'
                    }`}
                >
                    <FiZap className={`w-3.5 h-3.5 ${post.isLiked ? 'fill-white' : ''}`} />
                    <span>{post.isLiked ? 'Sparked' : 'Spark'}</span>
                    <span className="opacity-80">{formatCount(post.likesCount)}</span>
                </button>

                <button
                    type="button"
                    onClick={() => setShowDialogue(true)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-extrabold transition ${
                        darkBg
                            ? 'bg-white/15 text-white hover:bg-white/25'
                            : 'bg-subtle text-ink hover:bg-teal-soft hover:text-teal'
                    }`}
                >
                    <FiMessageSquare className="w-3.5 h-3.5" />
                    <span>Discuss</span>
                    <span className="opacity-80">{formatCount(post.commentsCount)}</span>
                </button>
            </div>

            <div className="flex items-center gap-1.5">
                {(post.likesCount || 0) > 0 && !darkBg && (
                    <button
                        type="button"
                        onClick={() => setShowLikes(true)}
                        className="hidden sm:inline text-[11px] font-bold text-muted hover:text-accent mr-1 transition"
                    >
                        Who sparked
                    </button>
                )}
                <button
                    type="button"
                    onClick={() => setShowShare(true)}
                    aria-label="Pass on post"
                    title="Pass on / Share"
                    className={`w-8 h-8 rounded-full flex items-center justify-center transition ${
                        darkBg ? 'bg-white/15 text-white hover:bg-white/25' : 'bg-subtle text-ink hover:bg-amber-soft'
                    }`}
                >
                    <FiShare2 className="w-3.5 h-3.5" />
                </button>
                <button
                    type="button"
                    onClick={handleCollect}
                    aria-label={post.isSaved ? 'Remove from Vault' : 'Collect in Vault'}
                    title={post.isSaved ? 'Collected' : 'Collect'}
                    className={`w-8 h-8 rounded-full flex items-center justify-center transition ${
                        post.isSaved
                            ? 'bg-amber-fill text-[#1b1714]'
                            : darkBg
                                ? 'bg-white/15 text-white hover:bg-white/25'
                                : 'bg-subtle text-ink hover:bg-amber-soft'
                    }`}
                >
                    <FiStar className={`w-3.5 h-3.5 ${post.isSaved ? 'fill-current' : ''}`} />
                </button>
            </div>
        </div>
    );

    const EditForm = () => (
        <form onSubmit={handleSaveEdit} className="space-y-2.5 my-2">
            {post.category === 'music' && (
                <input
                    type="text"
                    value={editSongTitle}
                    onChange={(e) => setEditSongTitle(e.target.value)}
                    placeholder="Track title"
                    className="w-full px-3 py-2 rounded-xl bg-subtle text-ink text-sm border border-line outline-none"
                />
            )}
            <textarea
                rows={3}
                value={editCaption}
                onChange={(e) => setEditCaption(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-subtle text-ink text-sm border border-line outline-none resize-none"
            />
            <div className="flex justify-end gap-2">
                <Button variant="ghost" size="sm" onClick={() => setEditing(false)}><FiX className="w-3.5 h-3.5" /> Cancel</Button>
                <Button type="submit" size="sm" loading={savingEdit}><FiCheck className="w-3.5 h-3.5" /> Save</Button>
            </div>
        </form>
    );

    // FORMAT 1: COLOR-BLOCKED ESSAY POSTER CARD
    if (isBlog) {
        return (
            <article
                ref={cardRef}
                className={`rounded-[30px] p-6 sm:p-7 border-2 border-black/5 card-shadow flex flex-col justify-between gap-5 ${blogTheme} ${featured ? 'lg:col-span-2' : ''}`}
            >
                <div className="flex items-center justify-between gap-3">
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-black/15 text-[11px] font-extrabold uppercase tracking-wider">
                        <FiBookOpen className="w-3.5 h-3.5" /> Essay · {readMinutes} min read
                    </span>
                    <OwnerMenu />
                </div>

                {editing ? (
                    <EditForm />
                ) : (
                    <p
                        onClick={() => setShowDialogue(true)}
                        className={`font-display font-bold leading-snug whitespace-pre-wrap cursor-pointer ${featured ? 'text-xl sm:text-2xl' : 'text-lg sm:text-xl'}`}
                    >
                        {post.caption}
                    </p>
                )}

                <div className="space-y-4">
                    <Link to={`/profile/${post.User?.id || post.userId}`} className="inline-flex items-center gap-2.5 group">
                        <Avatar src={post.User?.profilePic} name={post.User?.username} size="sm" />
                        <div>
                            <p className="text-sm font-bold leading-tight group-hover:underline">@{post.User?.username}</p>
                            <p className="text-[11px] opacity-75">{formatRelativeTime(post.createdAt)}</p>
                        </div>
                    </Link>
                    <ReactionBar darkBg={!blogTheme.includes('text-[#1b1714]')} />
                </div>

                {showDialogue && <DialogueDrawer post={post} onClose={() => setShowDialogue(false)} onCountChange={(cnt) => setPost((p) => ({ ...p, commentsCount: cnt }))} />}
                {showShare && <ShareModal post={post} onClose={() => setShowShare(false)} onShared={(sc) => setPost((p) => ({ ...p, sharesCount: sc ?? (p.sharesCount || 0) + 1 }))} />}
                {showLikes && <LikesModal postId={post.id} onClose={() => setShowLikes(false)} />}
            </article>
        );
    }

    // FORMAT 2: TACTILE VINYL SOUNDWAVE LISTENING CARD
    if (isAudio) {
        return (
            <article
                ref={cardRef}
                className={`rounded-[30px] bg-vinyl text-[#faf5eb] border-2 border-vinyl-border p-6 card-shadow flex flex-col gap-5 ${featured ? 'lg:col-span-2' : ''}`}
            >
                <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-fill text-[#1b1714] text-[10px] font-extrabold uppercase tracking-wider">
                        <FiMusic className="w-3.5 h-3.5" /> {playingAudio ? 'Now Spinning' : 'Soundwave'}
                    </span>
                    <OwnerMenu />
                </div>

                <div className="flex items-center gap-5">
                    <div className={`w-20 h-20 sm:w-24 sm:h-24 rounded-full bg-gradient-to-tr from-[#ff5530] via-[#fbbf24] to-[#7c3aed] flex items-center justify-center shrink-0 ring-4 ring-white/10 shadow-xl ${playingAudio ? 'animate-vinyl' : ''}`}>
                        <div className="w-7 h-7 rounded-full bg-vinyl ring-2 ring-white/30" />
                    </div>
                    <div className="min-w-0 flex-1 space-y-1">
                        <h3 className="font-display font-bold text-xl text-white truncate">
                            {post.songTitle || 'Untitled Audio Loop'}
                        </h3>
                        <Link to={`/profile/${post.User?.id || post.userId}`} className="inline-flex items-center gap-2 text-xs text-white/75 hover:text-[#fbbf24] transition">
                            <span>@{post.User?.username}</span>
                            <span>·</span>
                            <span>{formatRelativeTime(post.createdAt)}</span>
                        </Link>
                        {editing ? <EditForm /> : (
                            post.caption && <p className="text-sm text-white/80 line-clamp-2 pt-1">{post.caption}</p>
                        )}
                    </div>
                </div>

                {mediaUrl && (
                    <audio
                        ref={mediaElRef}
                        controls
                        preload="metadata"
                        src={mediaUrl}
                        onTimeUpdate={(e) => setMediaTime(e.currentTarget.currentTime)}
                        onPlay={() => setPlayingAudio(true)}
                        onPause={() => setPlayingAudio(false)}
                        onEnded={() => setPlayingAudio(false)}
                        className="w-full h-10 rounded-xl"
                    />
                )}

                <ReactionBar darkBg />

                {showDialogue && (
                    <DialogueDrawer
                        post={post}
                        currentMediaTime={mediaTime}
                        onSeekTimestamp={seekTo}
                        onClose={() => setShowDialogue(false)}
                        onCountChange={(cnt) => setPost((p) => ({ ...p, commentsCount: cnt }))}
                    />
                )}
                {showShare && <ShareModal post={post} onClose={() => setShowShare(false)} onShared={(sc) => setPost((p) => ({ ...p, sharesCount: sc ?? (p.sharesCount || 0) + 1 }))} />}
                {showLikes && <LikesModal postId={post.id} onClose={() => setShowLikes(false)} />}
            </article>
        );
    }

    // FORMAT 3 & 4: EDITORIAL VISUAL / CINEMA BENTO CARD
    return (
        <article
            ref={cardRef}
            className={`group rounded-[30px] bg-surface border-2 border-line overflow-hidden card-shadow flex flex-col ${featured ? 'lg:col-span-2' : ''}`}
        >
            {/* Visual Frame */}
            {mediaUrl && (
                <div className="relative bg-[#111017] overflow-hidden">
                    {isVideo ? (
                        <video
                            ref={mediaElRef}
                            src={mediaUrl}
                            controls
                            playsInline
                            preload="metadata"
                            onTimeUpdate={(e) => setMediaTime(e.currentTarget.currentTime)}
                            className={`w-full object-contain bg-black ${featured ? 'max-h-[460px]' : 'max-h-[380px]'}`}
                        />
                    ) : (
                        <img
                            src={mediaUrl}
                            alt={post.caption || 'Visual story'}
                            loading="lazy"
                            onClick={() => onOpenDetail?.(post)}
                            className={`w-full object-cover cursor-pointer transition-transform duration-500 group-hover:scale-[1.03] ${featured ? 'h-[340px] sm:h-[420px]' : 'h-[260px] sm:h-[300px]'}`}
                        />
                    )}

                    {/* Floating Category Pill */}
                    <button
                        type="button"
                        onClick={() => isVideo ? navigate(`/post/${post.id}`) : onOpenDetail?.(post)}
                        className={`absolute top-3.5 left-3.5 px-3 py-1 rounded-full text-[10px] font-extrabold uppercase tracking-wider shadow-md flex items-center gap-1.5 ${
                            isVideo ? 'bg-accent-fill text-white' : 'bg-surface/95 text-ink backdrop-blur-sm'
                        }`}
                    >
                        {isVideo ? <><FiPlay className="w-3 h-3 fill-white" /> Cinema</> : 'Visual Story'}
                    </button>

                    {/* Floating Author Chip on bottom of image */}
                    <Link
                        to={`/profile/${post.User?.id || post.userId}`}
                        className="absolute bottom-3.5 left-3.5 inline-flex items-center gap-2 pl-1 pr-3 py-1 rounded-2xl dock-glass border border-white/25 text-ink shadow-md hover:scale-[1.02] transition"
                    >
                        <Avatar src={post.User?.profilePic} name={post.User?.username} size="xs" />
                        <span className="text-xs font-extrabold">@{post.User?.username}</span>
                    </Link>
                </div>
            )}

            {/* Editorial Text & Floating Pill Dock */}
            <div className="p-5 flex-1 flex flex-col justify-between gap-3">
                <div className="space-y-2">
                    <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0 flex-1">
                            {editing ? (
                                <EditForm />
                            ) : post.caption ? (
                                <p className={`text-ink leading-relaxed whitespace-pre-wrap ${featured ? 'text-base sm:text-lg font-semibold font-display' : 'text-sm font-medium'}`}>
                                    {post.caption}
                                </p>
                            ) : (
                                <p className="text-xs text-muted italic">Shared {formatRelativeTime(post.createdAt)}</p>
                            )}
                            {!editing && post.caption && (
                                <p className="text-[11px] font-semibold text-muted mt-1.5">
                                    Posted {formatRelativeTime(post.createdAt)}
                                </p>
                            )}
                        </div>
                        <OwnerMenu />
                    </div>
                </div>

                <ReactionBar />
            </div>

            {showDialogue && (
                <DialogueDrawer
                    post={post}
                    currentMediaTime={isVideo ? mediaTime : null}
                    onSeekTimestamp={isVideo ? seekTo : null}
                    onClose={() => setShowDialogue(false)}
                    onCountChange={(cnt) => setPost((p) => ({ ...p, commentsCount: cnt }))}
                />
            )}
            {showShare && <ShareModal post={post} onClose={() => setShowShare(false)} onShared={(sc) => setPost((p) => ({ ...p, sharesCount: sc ?? (p.sharesCount || 0) + 1 }))} />}
            {showLikes && <LikesModal postId={post.id} onClose={() => setShowLikes(false)} />}
        </article>
    );
}

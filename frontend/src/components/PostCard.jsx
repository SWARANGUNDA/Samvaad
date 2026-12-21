import { useState, useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
    FiZap,
    FiMessageSquare,
    FiRepeat,
    FiBookmark,
    FiEye,
    FiMoreHorizontal,
    FiTrash2,
    FiEdit2,
    FiMusic,
    FiPlay,
    FiCheck,
    FiX,
    FiShare2,
    FiStar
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

/**
 * Renders plain text with clickable-looking X-style #hashtag and @mention highlights (XSS-safe).
 */
function TweetText({ text = '' }) {
    const parts = text.split(/(#[a-zA-Z0-9_]+|@[a-zA-Z0-9_]+)/g);
    return (
        <>
            {parts.map((part, idx) =>
                /^(#|@)[a-zA-Z0-9_]+$/.test(part) ? (
                    <span key={idx} className="text-teal font-semibold">
                        {part}
                    </span>
                ) : (
                    <span key={idx}>{part}</span>
                )
            )}
        </>
    );
}

export default function PostCard({ post: initialPost, onDeleted, onUpdated, onOpenDetail }) {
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
    const [expanded, setExpanded] = useState(false);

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

    const rawText = post.caption || '';
    const isLongBlog = rawText.length > 280 || rawText.split('\n').length > 5;
    const postTypeLabel = rawText.length > 280 ? 'Blog' : 'Tweet';
    const isLightBlog = false;

    const OwnerMenu = ({ dark = false }) => isOwner && (
        <div className="relative shrink-0">
            <button
                type="button"
                onClick={(e) => { e.stopPropagation(); setMenuOpen((o) => !o); }}
                aria-label="Manage post"
                className={`w-8 h-8 rounded-xl flex items-center justify-center transition ${
                    dark ? 'bg-white/15 hover:bg-white/25 text-white' : 'bg-subtle hover:bg-line/70 text-ink'
                }`}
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
        <div className={`flex flex-wrap items-center justify-between gap-2 pt-3 border-t ${darkBg ? 'border-white/15' : isLightBlog && isBlog ? 'border-black/15' : 'border-line/80'}`}>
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
                {(post.likesCount || 0) > 0 && !darkBg && !isBlog && (
                    <button
                        type="button"
                        onClick={() => setShowLikes(true)}
                        className="hidden sm:inline text-[11px] font-bold text-muted hover:text-accent mr-1 transition"
                    >
                        {formatCount(post.likesCount)} sparks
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

    // 1. X-STYLE TWEET / BLOG CARD — Clean crisp surface, avatar + @handle, highlighted #tags/@mentions, horizontal metrics
    if (isBlog) {
        return (
            <article
                ref={cardRef}
                className="rounded-[24px] bg-surface border border-line hover:border-ink/25 p-5 card-shadow flex flex-col justify-between gap-3.5 h-full transition-colors"
            >
                <div className="space-y-3">
                    {/* X-style Author Header */}
                    <div className="flex items-start justify-between gap-3">
                        <Link to={`/profile/${post.User?.id || post.userId}`} className="flex items-center gap-3 min-w-0 group">
                            <Avatar src={post.User?.profilePic} name={post.User?.fullname || post.User?.username} size="md" className="rounded-full" />
                            <div className="min-w-0 leading-tight">
                                <div className="flex items-center gap-1.5">
                                    <span className="text-sm font-bold text-ink truncate group-hover:underline">
                                        {post.User?.fullname || post.User?.username}
                                    </span>
                                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-plum-soft text-plum shrink-0">
                                        {postTypeLabel}
                                    </span>
                                </div>
                                <p className="text-xs text-muted truncate mt-0.5">
                                    @{post.User?.username} · {formatRelativeTime(post.createdAt)}
                                </p>
                            </div>
                        </Link>
                        <OwnerMenu />
                    </div>

                    {/* Body */}
                    {editing ? (
                        <EditForm />
                    ) : (
                        <div className="space-y-1.5">
                            <p
                                onClick={() => setShowDialogue(true)}
                                className={`text-[15px] text-ink leading-[1.55] whitespace-pre-wrap cursor-pointer ${
                                    !expanded && isLongBlog ? 'line-clamp-5' : ''
                                }`}
                            >
                                <TweetText text={rawText} />
                            </p>
                            {isLongBlog && (
                                <button
                                    type="button"
                                    onClick={() => setExpanded((v) => !v)}
                                    className="text-xs font-bold text-teal hover:underline"
                                >
                                    {expanded ? 'Show less' : 'Show more'}
                                </button>
                            )}
                        </div>
                    )}
                </div>

                {/* X-style Horizontal Action Row */}
                <div className="pt-2.5 border-t border-line/70 flex items-center justify-between text-muted">
                    <button
                        type="button"
                        onClick={() => setShowDialogue(true)}
                        title="Reply / Discuss"
                        className="inline-flex items-center gap-1.5 px-2 py-1 -ml-2 rounded-full text-xs font-semibold hover:bg-teal-soft hover:text-teal transition"
                    >
                        <FiMessageSquare className="w-4 h-4" />
                        <span>{formatCount(post.commentsCount)}</span>
                    </button>

                    <button
                        type="button"
                        onClick={() => setShowShare(true)}
                        title="Repost / Share"
                        className="inline-flex items-center gap-1.5 px-2 py-1 rounded-full text-xs font-semibold hover:bg-amber-soft hover:text-amber transition"
                    >
                        <FiRepeat className="w-4 h-4" />
                        <span>{formatCount(post.sharesCount)}</span>
                    </button>

                    <button
                        type="button"
                        onClick={handleSpark}
                        title={post.isLiked ? 'Remove Spark' : 'Spark'}
                        className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-full text-xs font-semibold transition ${
                            post.isLiked ? 'text-accent bg-accent-soft' : 'hover:bg-accent-soft hover:text-accent'
                        }`}
                    >
                        <FiZap className={`w-4 h-4 ${post.isLiked ? 'fill-current' : ''}`} />
                        <span>{formatCount(post.likesCount)}</span>
                    </button>

                    <span className="inline-flex items-center gap-1 text-xs font-medium" title="Views">
                        <FiEye className="w-4 h-4" />
                        {formatCount(post.viewsCount)}
                    </span>

                    <button
                        type="button"
                        onClick={handleCollect}
                        aria-label={post.isSaved ? 'Remove bookmark' : 'Bookmark'}
                        title={post.isSaved ? 'Saved' : 'Bookmark'}
                        className={`p-1.5 -mr-1.5 rounded-full transition ${
                            post.isSaved ? 'text-plum bg-plum-soft' : 'hover:bg-plum-soft hover:text-plum'
                        }`}
                    >
                        <FiBookmark className={`w-4 h-4 ${post.isSaved ? 'fill-current' : ''}`} />
                    </button>
                </div>

                {showDialogue && <DialogueDrawer post={post} onClose={() => setShowDialogue(false)} onCountChange={(cnt) => setPost((p) => ({ ...p, commentsCount: cnt }))} />}
                {showShare && <ShareModal post={post} onClose={() => setShowShare(false)} onShared={(sc) => setPost((p) => ({ ...p, sharesCount: sc ?? (p.sharesCount || 0) + 1 }))} />}
                {showLikes && <LikesModal postId={post.id} onClose={() => setShowLikes(false)} />}
            </article>
        );
    }

    // 2. VINYL SOUNDWAVE LISTENING CARD — Crisp balanced layout
    if (isAudio) {
        return (
            <article
                ref={cardRef}
                className="rounded-[28px] bg-vinyl text-[#faf5eb] border-2 border-vinyl-border p-5 sm:p-6 card-shadow flex flex-col justify-between gap-4 h-full"
            >
                <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-fill text-[#1b1714] text-[10px] font-extrabold uppercase tracking-wider">
                        <FiMusic className="w-3.5 h-3.5" /> {playingAudio ? 'Now Spinning' : 'Soundwave'}
                    </span>
                    <OwnerMenu dark />
                </div>

                <div className="flex items-center gap-4">
                    <div className={`w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-gradient-to-tr from-[#ff5530] via-[#fbbf24] to-[#7c3aed] flex items-center justify-center shrink-0 ring-4 ring-white/10 shadow-xl ${playingAudio ? 'animate-vinyl' : ''}`}>
                        <div className="w-6 h-6 rounded-full bg-vinyl ring-2 ring-white/30" />
                    </div>
                    <div className="min-w-0 flex-1 space-y-1">
                        <h3 className="font-display font-bold text-lg text-white truncate">
                            {post.songTitle || 'Untitled Audio Loop'}
                        </h3>
                        <Link to={`/profile/${post.User?.id || post.userId}`} className="inline-flex items-center gap-1.5 text-xs text-white/75 hover:text-[#fbbf24] transition">
                            <span>@{post.User?.username}</span>
                            <span>·</span>
                            <span>{formatRelativeTime(post.createdAt)}</span>
                        </Link>
                        {editing ? <EditForm /> : (
                            post.caption && <p className="text-xs text-white/80 line-clamp-2 pt-0.5">{post.caption}</p>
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

    // 3. VIDEO / REEL CARD — Author header cleanly BELOW video (ZERO overlap on controls!), uniform 16:9 frame
    if (isVideo) {
        return (
            <article
                ref={cardRef}
                className="rounded-[28px] bg-surface border-2 border-line overflow-hidden card-shadow flex flex-col h-full"
            >
                <div className="relative aspect-[16/9] bg-black overflow-hidden">
                    {mediaUrl && (
                        <video
                            ref={mediaElRef}
                            src={mediaUrl}
                            controls
                            playsInline
                            preload="metadata"
                            onTimeUpdate={(e) => setMediaTime(e.currentTarget.currentTime)}
                            className="w-full h-full object-contain bg-black"
                        />
                    )}
                    <button
                        type="button"
                        onClick={() => navigate(`/reels`)}
                        className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-accent-fill text-white text-[10px] font-extrabold uppercase tracking-wider shadow-md flex items-center gap-1 hover:opacity-92 transition"
                    >
                        <FiPlay className="w-3 h-3 fill-white" /> Reel
                    </button>
                </div>

                <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between gap-3">
                    <div className="space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                            <Link to={`/profile/${post.User?.id || post.userId}`} className="inline-flex items-center gap-2 min-w-0 group">
                                <Avatar src={post.User?.profilePic} name={post.User?.username} size="xs" />
                                <span className="text-xs font-extrabold text-ink truncate group-hover:text-accent">@{post.User?.username}</span>
                                <span className="text-[11px] text-muted shrink-0">· {formatRelativeTime(post.createdAt)}</span>
                            </Link>
                            <OwnerMenu />
                        </div>
                        {editing ? <EditForm /> : post.caption && (
                            <p className="text-sm font-medium text-ink line-clamp-2 leading-snug">{post.caption}</p>
                        )}
                    </div>
                    <ReactionBar />
                </div>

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

    // 4. VISUAL STORY PHOTO CARD — Uniform 4:3 frame, floating author pill safely over static photo
    return (
        <article
            ref={cardRef}
            className="group rounded-[28px] bg-surface border-2 border-line overflow-hidden card-shadow flex flex-col h-full"
        >
            {mediaUrl && (
                <div className="relative aspect-[4/3] bg-subtle overflow-hidden">
                    <img
                        src={mediaUrl}
                        alt={post.caption || 'Visual story'}
                        loading="lazy"
                        onClick={() => onOpenDetail?.(post)}
                        className="w-full h-full object-cover cursor-pointer transition-transform duration-500 group-hover:scale-[1.04]"
                    />
                    <span className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-surface/95 text-ink backdrop-blur-sm text-[10px] font-extrabold uppercase tracking-wider shadow-sm">
                        Visual
                    </span>
                    <Link
                        to={`/profile/${post.User?.id || post.userId}`}
                        className="absolute bottom-3 left-3 inline-flex items-center gap-2 pl-1 pr-3 py-1 rounded-xl dock-glass border border-white/25 text-ink shadow-md hover:scale-[1.02] transition"
                    >
                        <Avatar src={post.User?.profilePic} name={post.User?.username} size="xs" />
                        <span className="text-xs font-extrabold">@{post.User?.username}</span>
                    </Link>
                </div>
            )}

            <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between gap-3">
                <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                        {editing ? <EditForm /> : post.caption && (
                            <p className="text-sm font-medium text-ink line-clamp-2 leading-snug">{post.caption}</p>
                        )}
                        {!editing && (
                            <p className="text-[11px] font-semibold text-muted mt-1">{formatRelativeTime(post.createdAt)}</p>
                        )}
                    </div>
                    <OwnerMenu />
                </div>
                <ReactionBar />
            </div>

            {showDialogue && <DialogueDrawer post={post} onClose={() => setShowDialogue(false)} onCountChange={(cnt) => setPost((p) => ({ ...p, commentsCount: cnt }))} />}
            {showShare && <ShareModal post={post} onClose={() => setShowShare(false)} onShared={(sc) => setPost((p) => ({ ...p, sharesCount: sc ?? (p.sharesCount || 0) + 1 }))} />}
            {showLikes && <LikesModal postId={post.id} onClose={() => setShowLikes(false)} />}
        </article>
    );
}

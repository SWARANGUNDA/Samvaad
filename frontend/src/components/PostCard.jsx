import { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import {
    FiHeart,
    FiMessageCircle,
    FiSend,
    FiBookmark,
    FiMoreHorizontal,
    FiTrash2,
    FiEdit2,
    FiMusic,
    FiCheck,
    FiX
} from 'react-icons/fi';
import { apiFetch, getMediaUrl, formatRelativeTime, formatCount } from '../config/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useSocket, useSocketEvent } from '../context/SocketContext';
import Avatar from './ui/Avatar';
import LikesModal from './LikesModal';
import ShareModal from './ShareModal';
import Button from './ui/Button';

export default function PostCard({ post: initialPost, onDeleted, onUpdated, onOpenDetail }) {
    const { user } = useAuth();
    const toast = useToast();
    const { socket } = useSocket() || {};

    const [post, setPost] = useState(initialPost);
    const [menuOpen, setMenuOpen] = useState(false);
    const [editing, setEditing] = useState(false);
    const [editCaption, setEditCaption] = useState(initialPost.caption || '');
    const [editSongTitle, setEditSongTitle] = useState(initialPost.songTitle || '');
    const [savingEdit, setSavingEdit] = useState(false);

    const [showComments, setShowComments] = useState(false);
    const [comments, setComments] = useState([]);
    const [loadingComments, setLoadingComments] = useState(false);
    const [commentText, setCommentText] = useState('');
    const [submittingComment, setSubmittingComment] = useState(false);

    const [showLikes, setShowLikes] = useState(false);
    const [showShare, setShowShare] = useState(false);
    const [heartBurst, setHeartBurst] = useState(false);

    const viewTrackedRef = useRef(false);
    const cardRef = useRef(null);

    useEffect(() => {
        setPost(initialPost);
    }, [initialPost]);

    // Join post room for live count updates
    useEffect(() => {
        if (!socket || !post?.id) return;
        socket.emit('post:join', post.id);
        return () => socket.emit('post:leave', post.id);
    }, [socket, post?.id]);

    // Track real impression once visible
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
            { threshold: 0.5 }
        );
        obs.observe(cardRef.current);
        return () => obs.disconnect();
    }, [post?.id]);

    useSocketEvent('post:like', (data) => {
        if (Number(data.postId) === Number(post.id)) {
            setPost((p) => ({ ...p, likesCount: data.likesCount }));
        }
    });

    useSocketEvent('post:comment', (data) => {
        if (Number(data.postId) === Number(post.id)) {
            setPost((p) => ({ ...p, commentsCount: data.commentsCount }));
            if (showComments && data.comment) {
                setComments((prev) => prev.some((c) => c.id === data.comment.id) ? prev : [...prev, data.comment]);
            }
        }
    });

    useSocketEvent('post:share', (data) => {
        if (Number(data.postId) === Number(post.id)) {
            setPost((p) => ({ ...p, sharesCount: data.sharesCount }));
        }
    });

    const isOwner = user?.id === post.userId || user?.id === post.User?.id;
    const mediaUrl = getMediaUrl(post.mediaUrl);
    const isVideo = post.mediaType === 'video' || post.category === 'video';
    const isAudio = post.mediaType === 'audio' || post.category === 'music';
    const isBlog = post.category === 'blog' && !mediaUrl;

    const handleLike = async (forceLike = false) => {
        if (forceLike && post.isLiked) return;
        const prev = { isLiked: post.isLiked, likesCount: post.likesCount || 0 };
        const nextLiked = !post.isLiked;
        setPost((p) => ({
            ...p,
            isLiked: nextLiked,
            likesCount: Math.max(0, (p.likesCount || 0) + (nextLiked ? 1 : -1))
        }));
        try {
            const res = await apiFetch(`/posts/${post.id}/like`, { method: 'POST' });
            setPost((p) => {
                const updated = { ...p, isLiked: res.liked, likesCount: res.likesCount };
                onUpdated?.(updated);
                return updated;
            });
        } catch (err) {
            setPost((p) => ({ ...p, ...prev }));
            toast.error(err.message || 'Could not update like');
        }
    };

    const handleDoubleTap = () => {
        setHeartBurst(true);
        setTimeout(() => setHeartBurst(false), 650);
        handleLike(true);
    };

    const handleSave = async () => {
        const prevSaved = post.isSaved;
        setPost((p) => ({ ...p, isSaved: !prevSaved }));
        try {
            const res = await apiFetch(`/posts/${post.id}/save`, { method: 'POST' });
            setPost((p) => {
                const updated = { ...p, isSaved: res.saved };
                onUpdated?.(updated);
                return updated;
            });
            toast.success(res.saved ? 'Saved to your bookmarks' : 'Removed from bookmarks');
        } catch (err) {
            setPost((p) => ({ ...p, isSaved: prevSaved }));
            toast.error(err.message || 'Could not update bookmark');
        }
    };

    const toggleComments = async () => {
        const next = !showComments;
        setShowComments(next);
        if (next && comments.length === 0) {
            setLoadingComments(true);
            try {
                const data = await apiFetch(`/posts/${post.id}/comments`);
                setComments(Array.isArray(data) ? data : []);
            } catch (err) {
                toast.error(err.message || 'Failed to load comments');
            } finally {
                setLoadingComments(false);
            }
        }
    };

    const handleAddComment = async (e) => {
        e.preventDefault();
        const text = commentText.trim();
        if (!text || submittingComment) return;
        setSubmittingComment(true);
        try {
            const newComment = await apiFetch(`/posts/${post.id}/comments`, {
                method: 'POST',
                body: { text }
            });
            setComments((prev) => prev.some((c) => c.id === newComment.id) ? prev : [...prev, newComment]);
            setPost((p) => {
                const updated = { ...p, commentsCount: (p.commentsCount || 0) + 1 };
                onUpdated?.(updated);
                return updated;
            });
            setCommentText('');
        } catch (err) {
            toast.error(err.message || 'Failed to post comment');
        } finally {
            setSubmittingComment(false);
        }
    };

    const handleDeleteComment = async (commentId) => {
        const ok = await toast.confirm({
            title: 'Delete comment?',
            message: 'This comment will be removed permanently.',
            confirmLabel: 'Delete',
            danger: true
        });
        if (!ok) return;
        try {
            const res = await apiFetch(`/posts/${post.id}/comments/${commentId}`, { method: 'DELETE' });
            setComments((prev) => prev.filter((c) => c.id !== commentId));
            setPost((p) => ({ ...p, commentsCount: res.commentsCount ?? Math.max(0, (p.commentsCount || 1) - 1) }));
            toast.success('Comment deleted');
        } catch (err) {
            toast.error(err.message || 'Could not delete comment');
        }
    };

    const handleDeletePost = async () => {
        setMenuOpen(false);
        const ok = await toast.confirm({
            title: 'Delete this post?',
            message: 'Your post, likes, and comments will be permanently removed.',
            confirmLabel: 'Delete post',
            danger: true
        });
        if (!ok) return;
        try {
            await apiFetch(`/posts/${post.id}`, { method: 'DELETE' });
            toast.success('Post deleted');
            onDeleted?.(post.id);
        } catch (err) {
            toast.error(err.message || 'Could not delete post');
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
            toast.success('Post updated');
        } catch (err) {
            toast.error(err.message || 'Failed to update post');
        } finally {
            setSavingEdit(false);
        }
    };

    const categoryBadge = {
        video: 'Reel',
        music: 'Music',
        blog: 'Blog'
    }[post.category];

    return (
        <article
            ref={cardRef}
            className="rounded-3xl bg-surface border border-line overflow-hidden card-shadow transition-colors"
        >
            {/* Header */}
            <header className="flex items-center justify-between px-4 py-3.5">
                <Link
                    to={`/profile/${post.User?.id || post.userId}`}
                    className="flex items-center gap-3 min-w-0 group"
                >
                    <Avatar
                        src={post.User?.profilePic}
                        name={post.User?.fullname || post.User?.username}
                        size="sm"
                    />
                    <div className="min-w-0">
                        <div className="flex items-center gap-2">
                            <span className="text-sm font-bold text-ink truncate group-hover:text-accent transition">
                                {post.User?.username || 'member'}
                            </span>
                            {categoryBadge && (
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-accent-soft text-accent">
                                    {categoryBadge}
                                </span>
                            )}
                        </div>
                        <p className="text-xs text-muted">{formatRelativeTime(post.createdAt)}</p>
                    </div>
                </Link>

                {isOwner && (
                    <div className="relative">
                        <button
                            type="button"
                            onClick={() => setMenuOpen((o) => !o)}
                            aria-label="Post options"
                            className="w-8 h-8 rounded-full flex items-center justify-center text-muted hover:text-ink hover:bg-subtle transition"
                        >
                            <FiMoreHorizontal className="w-5 h-5" />
                        </button>
                        {menuOpen && (
                            <div
                                className="absolute right-0 mt-1 w-40 rounded-2xl bg-elevated border border-line pop-shadow py-1.5 z-20"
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
                                    className="w-full px-3.5 py-2 text-left text-sm text-ink hover:bg-subtle flex items-center gap-2.5"
                                >
                                    <FiEdit2 className="w-4 h-4 text-muted" /> Edit post
                                </button>
                                <button
                                    type="button"
                                    onClick={handleDeletePost}
                                    className="w-full px-3.5 py-2 text-left text-sm text-danger hover:bg-rose-soft/60 flex items-center gap-2.5"
                                >
                                    <FiTrash2 className="w-4 h-4" /> Delete
                                </button>
                            </div>
                        )}
                    </div>
                )}
            </header>

            {/* Media or Blog Body */}
            {isBlog ? (
                <div
                    onClick={() => onOpenDetail?.(post)}
                    className="mx-4 mb-2 rounded-2xl bg-gradient-to-br from-accent-soft via-subtle to-rose-soft/60 border border-line p-6 cursor-pointer"
                >
                    <p className="text-[15px] leading-relaxed text-ink whitespace-pre-wrap">
                        {post.caption}
                    </p>
                </div>
            ) : isAudio ? (
                <div className="mx-4 mb-2 rounded-2xl bg-gradient-to-br from-indigo-500/10 via-violet-500/10 to-rose-500/10 border border-line p-5 space-y-4">
                    <div className="flex items-center gap-3.5">
                        <div className="w-12 h-12 rounded-2xl bg-accent text-white flex items-center justify-center shadow-sm shrink-0">
                            <FiMusic className="w-6 h-6" />
                        </div>
                        <div className="min-w-0">
                            <p className="text-sm font-bold text-ink truncate">
                                {post.songTitle || 'Untitled Audio Track'}
                            </p>
                            <p className="text-xs text-muted truncate">by @{post.User?.username}</p>
                        </div>
                    </div>
                    {mediaUrl && (
                        <audio controls preload="metadata" src={mediaUrl} className="w-full" />
                    )}
                </div>
            ) : isVideo && mediaUrl ? (
                <div className="relative bg-black overflow-hidden" onDoubleClick={handleDoubleTap}>
                    <video
                        src={mediaUrl}
                        controls
                        playsInline
                        preload="metadata"
                        className="w-full max-h-[560px] object-contain mx-auto"
                    />
                    {heartBurst && (
                        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                            <FiHeart className="w-20 h-20 text-white fill-rose drop-shadow-lg animate-ping" />
                        </div>
                    )}
                </div>
            ) : mediaUrl ? (
                <div
                    className="relative bg-subtle overflow-hidden select-none cursor-pointer"
                    onDoubleClick={handleDoubleTap}
                    onClick={() => onOpenDetail?.(post)}
                >
                    <img
                        src={mediaUrl}
                        alt={post.caption || 'Post media'}
                        loading="lazy"
                        className="w-full max-h-[580px] object-cover"
                    />
                    {heartBurst && (
                        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                            <FiHeart className="w-20 h-20 text-rose fill-rose drop-shadow-lg animate-ping" />
                        </div>
                    )}
                </div>
            ) : null}

            {/* Action Bar */}
            <div className="px-4 pt-3 pb-2 flex items-center justify-between">
                <div className="flex items-center gap-1">
                    <button
                        type="button"
                        onClick={() => handleLike(false)}
                        aria-label={post.isLiked ? 'Unlike post' : 'Like post'}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-sm font-semibold transition active:scale-95 ${
                            post.isLiked ? 'text-rose bg-rose-soft' : 'text-ink hover:bg-subtle'
                        }`}
                    >
                        <FiHeart className={`w-5 h-5 ${post.isLiked ? 'fill-rose' : ''}`} />
                        <span>{formatCount(post.likesCount)}</span>
                    </button>

                    <button
                        type="button"
                        onClick={toggleComments}
                        aria-label="Toggle comments"
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-sm font-semibold text-ink hover:bg-subtle transition"
                    >
                        <FiMessageCircle className="w-5 h-5" />
                        <span>{formatCount(post.commentsCount)}</span>
                    </button>

                    <button
                        type="button"
                        onClick={() => setShowShare(true)}
                        aria-label="Share post"
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-sm font-semibold text-ink hover:bg-subtle transition"
                    >
                        <FiSend className="w-5 h-5" />
                        {post.sharesCount > 0 && <span>{formatCount(post.sharesCount)}</span>}
                    </button>
                </div>

                <button
                    type="button"
                    onClick={handleSave}
                    aria-label={post.isSaved ? 'Remove bookmark' : 'Bookmark post'}
                    className={`p-2 rounded-xl transition active:scale-95 ${
                        post.isSaved ? 'text-accent bg-accent-soft' : 'text-ink hover:bg-subtle'
                    }`}
                >
                    <FiBookmark className={`w-5 h-5 ${post.isSaved ? 'fill-accent' : ''}`} />
                </button>
            </div>

            {/* Caption / Likes link / Inline Edit */}
            <div className="px-4 pb-3 space-y-1.5">
                {(post.likesCount || 0) > 0 && (
                    <button
                        type="button"
                        onClick={() => setShowLikes(true)}
                        className="text-xs font-bold text-ink hover:text-accent transition"
                    >
                        Liked by {formatCount(post.likesCount)} {post.likesCount === 1 ? 'person' : 'people'}
                    </button>
                )}

                {editing ? (
                    <form onSubmit={handleSaveEdit} className="space-y-2 pt-1">
                        {post.category === 'music' && (
                            <input
                                type="text"
                                value={editSongTitle}
                                onChange={(e) => setEditSongTitle(e.target.value)}
                                placeholder="Song title"
                                className="w-full px-3 py-2 rounded-xl bg-subtle text-ink text-sm border border-line outline-none focus:border-accent"
                            />
                        )}
                        <textarea
                            rows={3}
                            value={editCaption}
                            onChange={(e) => setEditCaption(e.target.value)}
                            className="w-full px-3 py-2 rounded-xl bg-subtle text-ink text-sm border border-line outline-none focus:border-accent resize-none"
                        />
                        <div className="flex items-center justify-end gap-2">
                            <Button variant="ghost" size="sm" onClick={() => setEditing(false)}>
                                <FiX className="w-3.5 h-3.5" /> Cancel
                            </Button>
                            <Button type="submit" size="sm" loading={savingEdit}>
                                <FiCheck className="w-3.5 h-3.5" /> Save
                            </Button>
                        </div>
                    </form>
                ) : (
                    !isBlog && post.caption && (
                        <p className="text-sm text-ink leading-relaxed whitespace-pre-wrap">
                            <Link to={`/profile/${post.User?.id || post.userId}`} className="font-bold mr-1.5 hover:text-accent transition">
                                {post.User?.username}
                            </Link>
                            {post.caption}
                        </p>
                    )
                )}
            </div>

            {/* Comments Section */}
            {showComments && (
                <div className="border-t border-line bg-subtle/40 px-4 py-3 space-y-3">
                    {loadingComments ? (
                        <p className="text-xs text-muted py-2">Loading comments...</p>
                    ) : comments.length === 0 ? (
                        <p className="text-xs text-muted py-1">No comments yet. Start the conversation!</p>
                    ) : (
                        <div className="space-y-2.5 max-h-56 overflow-y-auto pr-1">
                            {comments.map((c) => {
                                const canDelete = c.userId === user?.id || post.userId === user?.id;
                                return (
                                    <div key={c.id} className="flex items-start gap-2.5 group">
                                        <Avatar src={c.User?.profilePic} name={c.User?.username} size="xs" />
                                        <div className="min-w-0 flex-1 bg-surface border border-line/70 rounded-2xl px-3 py-2">
                                            <div className="flex items-center justify-between gap-2">
                                                <Link to={`/profile/${c.User?.id || c.userId}`} className="text-xs font-bold text-ink hover:text-accent">
                                                    {c.User?.username}
                                                </Link>
                                                <div className="flex items-center gap-2">
                                                    <span className="text-[11px] text-muted">{formatRelativeTime(c.createdAt)}</span>
                                                    {canDelete && (
                                                        <button
                                                            type="button"
                                                            onClick={() => handleDeleteComment(c.id)}
                                                            aria-label="Delete comment"
                                                            className="text-muted hover:text-danger transition"
                                                        >
                                                            <FiTrash2 className="w-3.5 h-3.5" />
                                                        </button>
                                                    )}
                                                </div>
                                            </div>
                                            <p className="text-sm text-ink mt-0.5 break-words">{c.text}</p>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )}

                    <form onSubmit={handleAddComment} className="flex items-center gap-2">
                        <input
                            type="text"
                            value={commentText}
                            onChange={(e) => setCommentText(e.target.value)}
                            placeholder="Write a comment..."
                            maxLength={500}
                            className="flex-1 px-3.5 py-2 rounded-xl bg-surface border border-line text-ink placeholder:text-muted text-sm outline-none focus:border-accent"
                        />
                        <Button type="submit" size="sm" disabled={!commentText.trim()} loading={submittingComment}>
                            Post
                        </Button>
                    </form>
                </div>
            )}

            {showLikes && <LikesModal postId={post.id} onClose={() => setShowLikes(false)} />}
            {showShare && (
                <ShareModal
                    post={post}
                    onClose={() => setShowShare(false)}
                    onShared={(sharesCount) => {
                        setPost((p) => {
                            const updated = { ...p, sharesCount: sharesCount ?? (p.sharesCount || 0) + 1 };
                            onUpdated?.(updated);
                            return updated;
                        });
                    }}
                />
            )}
        </article>
    );
}

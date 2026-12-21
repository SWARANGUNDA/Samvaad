import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { FiHeart, FiSend, FiBookmark, FiTrash2, FiMusic } from 'react-icons/fi';
import { apiFetch, getMediaUrl, formatRelativeTime, formatCount } from '../config/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import Modal from './ui/Modal';
import Avatar from './ui/Avatar';
import Button from './ui/Button';
import ShareModal from './ShareModal';
import { Spinner } from './ui/Feedback';

export default function PostDetailModal({ post: initialPost, onClose, onUpdated, onDeleted }) {
    const { user } = useAuth();
    const toast = useToast();
    const [post, setPost] = useState(initialPost);
    const [comments, setComments] = useState([]);
    const [loadingComments, setLoadingComments] = useState(true);
    const [commentText, setCommentText] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const [showShare, setShowShare] = useState(false);

    useEffect(() => {
        setPost(initialPost);
    }, [initialPost?.id, initialPost]);

    useEffect(() => {
        if (!initialPost?.id) return;
        let active = true;
        setLoadingComments(true);
        apiFetch(`/posts/${initialPost.id}/comments`)
            .then((data) => { if (active) setComments(Array.isArray(data) ? data : []); })
            .catch(() => { if (active) setComments([]); })
            .finally(() => { if (active) setLoadingComments(false); });
        apiFetch(`/posts/${initialPost.id}/view`, { method: 'POST', skipAuthRedirect: true }).catch(() => {});
        return () => { active = false; };
    }, [initialPost?.id]);

    if (!post) return null;

    const mediaUrl = getMediaUrl(post.mediaUrl);
    const isVideo = post.mediaType === 'video' || post.category === 'video';
    const isAudio = post.mediaType === 'audio' || post.category === 'music';
    const isBlog = post.category === 'blog' && !mediaUrl;
    const isOwner = user?.id === post.userId || user?.id === post.User?.id;

    const handleLike = async () => {
        try {
            const res = await apiFetch(`/posts/${post.id}/like`, { method: 'POST' });
            const next = { ...post, isLiked: res.liked, likesCount: res.likesCount };
            setPost(next);
            onUpdated?.(next);
        } catch (err) {
            toast.error(err.message);
        }
    };

    const handleSave = async () => {
        try {
            const res = await apiFetch(`/posts/${post.id}/save`, { method: 'POST' });
            const next = { ...post, isSaved: res.saved };
            setPost(next);
            onUpdated?.(next);
        } catch (err) {
            toast.error(err.message);
        }
    };

    const handleComment = async (e) => {
        e.preventDefault();
        if (!commentText.trim() || submitting) return;
        setSubmitting(true);
        try {
            const created = await apiFetch(`/posts/${post.id}/comments`, {
                method: 'POST',
                body: { text: commentText.trim() }
            });
            setComments((prev) => [...prev, created]);
            const next = { ...post, commentsCount: (post.commentsCount || 0) + 1 };
            setPost(next);
            onUpdated?.(next);
            setCommentText('');
        } catch (err) {
            toast.error(err.message);
        } finally {
            setSubmitting(false);
        }
    };

    const handleDeleteComment = async (commentId) => {
        try {
            const res = await apiFetch(`/posts/${post.id}/comments/${commentId}`, { method: 'DELETE' });
            setComments((prev) => prev.filter((c) => c.id !== commentId));
            const next = { ...post, commentsCount: res.commentsCount ?? Math.max(0, (post.commentsCount || 1) - 1) };
            setPost(next);
            onUpdated?.(next);
        } catch (err) {
            toast.error(err.message);
        }
    };

    const handleDeletePost = async () => {
        const ok = await toast.confirm({
            title: 'Delete post?',
            message: 'This post will be permanently deleted.',
            confirmLabel: 'Delete',
            danger: true
        });
        if (!ok) return;
        try {
            await apiFetch(`/posts/${post.id}`, { method: 'DELETE' });
            toast.success('Post deleted');
            onDeleted?.(post.id);
            onClose?.();
        } catch (err) {
            toast.error(err.message);
        }
    };

    return (
        <Modal open onClose={onClose} maxWidth="max-w-4xl" padding={false}>
            <div className="grid md:grid-cols-12 max-h-[88vh]">
                {/* Media Pane */}
                <div className="md:col-span-7 bg-black/95 flex items-center justify-center min-h-[260px] max-h-[45vh] md:max-h-[88vh] overflow-hidden">
                    {isBlog ? (
                        <div className="w-full h-full p-8 bg-surface text-ink flex flex-col justify-center gap-4 overflow-y-auto">
                            <span className="inline-flex w-fit px-2.5 py-0.5 rounded-full bg-plum-soft text-plum text-[11px] font-bold">
                                {(post.caption || '').length > 280 ? 'Blog' : 'Tweet'}
                            </span>
                            <p className="text-lg sm:text-xl leading-relaxed whitespace-pre-wrap">{post.caption}</p>
                        </div>
                    ) : isAudio ? (
                        <div className="w-full h-full p-8 bg-vinyl text-[#faf5eb] flex flex-col items-center justify-center gap-5">
                            <div className="w-24 h-24 rounded-full bg-gradient-to-tr from-[#ff5530] via-[#fbbf24] to-[#7c3aed] flex items-center justify-center shadow-lg ring-4 ring-white/10">
                                <FiMusic className="w-10 h-10 text-white" />
                            </div>
                            <div className="text-center">
                                <p className="text-lg font-display font-bold text-white">{post.songTitle || 'Audio Post'}</p>
                                <p className="text-sm text-white/70">@{post.User?.username}</p>
                            </div>
                            {mediaUrl && <audio controls src={mediaUrl} className="w-full max-w-sm" />}
                        </div>
                    ) : isVideo && mediaUrl ? (
                        <video src={mediaUrl} controls autoPlay playsInline className="w-full h-full max-h-[88vh] object-contain" />
                    ) : mediaUrl ? (
                        <img src={mediaUrl} alt={post.caption || 'Post'} className="w-full h-full max-h-[88vh] object-contain" />
                    ) : null}
                </div>

                {/* Details & Comments Pane */}
                <div className="md:col-span-5 flex flex-col max-h-[50vh] md:max-h-[88vh] bg-surface border-t md:border-t-0 md:border-l border-line">
                    <div className="flex items-center justify-between px-4 py-3.5 border-b border-line shrink-0">
                        <Link
                            to={`/profile/${post.User?.id || post.userId}`}
                            onClick={onClose}
                            className="flex items-center gap-2.5 min-w-0"
                        >
                            <Avatar src={post.User?.profilePic} name={post.User?.username} size="sm" />
                            <div className="min-w-0">
                                <p className="text-sm font-bold text-ink truncate">@{post.User?.username}</p>
                                <p className="text-[11px] text-muted">{formatRelativeTime(post.createdAt)}</p>
                            </div>
                        </Link>
                        {isOwner && (
                            <button
                                type="button"
                                onClick={handleDeletePost}
                                aria-label="Delete post"
                                className="p-2 rounded-xl text-muted hover:text-danger hover:bg-rose-soft/60 transition"
                            >
                                <FiTrash2 className="w-4 h-4" />
                            </button>
                        )}
                    </div>

                    <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3">
                        {!isBlog && post.caption && (
                            <p className="text-sm text-ink leading-relaxed pb-3 border-b border-line/60 whitespace-pre-wrap">
                                <span className="font-bold mr-1.5">{post.User?.username}</span>
                                {post.caption}
                            </p>
                        )}

                        {loadingComments ? (
                            <Spinner size="sm" />
                        ) : comments.length === 0 ? (
                            <p className="text-xs text-muted text-center py-6">No comments yet.</p>
                        ) : (
                            comments.map((c) => {
                                const canDel = c.userId === user?.id || post.userId === user?.id;
                                return (
                                    <div key={c.id} className="flex items-start gap-2.5">
                                        <Avatar src={c.User?.profilePic} name={c.User?.username} size="xs" />
                                        <div className="min-w-0 flex-1">
                                            <div className="flex items-center justify-between gap-2">
                                                <Link
                                                    to={`/profile/${c.User?.id || c.userId}`}
                                                    onClick={onClose}
                                                    className="text-xs font-bold text-ink hover:text-accent"
                                                >
                                                    {c.User?.username}
                                                </Link>
                                                <div className="flex items-center gap-1.5">
                                                    <span className="text-[10px] text-muted">{formatRelativeTime(c.createdAt)}</span>
                                                    {canDel && (
                                                        <button
                                                            type="button"
                                                            onClick={() => handleDeleteComment(c.id)}
                                                            aria-label="Delete comment"
                                                            className="text-muted hover:text-danger"
                                                        >
                                                            <FiTrash2 className="w-3 h-3" />
                                                        </button>
                                                    )}
                                                </div>
                                            </div>
                                            <p className="text-sm text-ink mt-0.5 break-words">{c.text}</p>
                                        </div>
                                    </div>
                                );
                            })
                        )}
                    </div>

                    <div className="border-t border-line px-4 py-3 space-y-2.5 shrink-0">
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                                <button
                                    type="button"
                                    onClick={handleLike}
                                    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-sm font-semibold transition ${
                                        post.isLiked ? 'text-rose bg-rose-soft' : 'text-ink hover:bg-subtle'
                                    }`}
                                >
                                    <FiHeart className={`w-4 h-4 ${post.isLiked ? 'fill-rose' : ''}`} />
                                    {formatCount(post.likesCount)}
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setShowShare(true)}
                                    aria-label="Share post"
                                    className="p-2 rounded-xl text-ink hover:bg-subtle transition"
                                >
                                    <FiSend className="w-4 h-4" />
                                </button>
                            </div>
                            <button
                                type="button"
                                onClick={handleSave}
                                aria-label="Save post"
                                className={`p-2 rounded-xl transition ${
                                    post.isSaved ? 'text-accent bg-accent-soft' : 'text-ink hover:bg-subtle'
                                }`}
                            >
                                <FiBookmark className={`w-4 h-4 ${post.isSaved ? 'fill-accent' : ''}`} />
                            </button>
                        </div>

                        <form onSubmit={handleComment} className="flex items-center gap-2">
                            <input
                                type="text"
                                value={commentText}
                                onChange={(e) => setCommentText(e.target.value)}
                                placeholder="Add a comment..."
                                maxLength={500}
                                className="flex-1 px-3 py-2 rounded-xl bg-subtle text-ink placeholder:text-muted text-sm outline-none focus:ring-2 focus:ring-accent"
                            />
                            <Button type="submit" size="sm" disabled={!commentText.trim()} loading={submitting}>
                                Post
                            </Button>
                        </form>
                    </div>
                </div>
            </div>

            {showShare && (
                <ShareModal
                    post={post}
                    onClose={() => setShowShare(false)}
                    onShared={(sharesCount) => {
                        const next = { ...post, sharesCount: sharesCount ?? (post.sharesCount || 0) + 1 };
                        setPost(next);
                        onUpdated?.(next);
                    }}
                />
            )}
        </Modal>
    );
}

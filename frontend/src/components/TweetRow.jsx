import { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import {
    FiMessageCircle,
    FiRepeat,
    FiHeart,
    FiBarChart2,
    FiBookmark,
    FiMoreHorizontal,
    FiTrash2,
    FiEdit2,
    FiCheck,
    FiX,
    FiShare,
    FiSend
} from 'react-icons/fi';
import { apiFetch, getMediaUrl, formatRelativeTime, formatCount } from '../config/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useSocket, useSocketEvent } from '../context/SocketContext';
import Avatar from './ui/Avatar';

function VerifiedBadge() {
    return (
        <span
            title="Verified Creator"
            className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-[#1d9bf0] text-white shrink-0"
        >
            <FiCheck className="w-2.5 h-2.5 stroke-[3.5]" />
        </span>
    );
}

function RichTweetText({ text = '', onHashtagClick, onMentionClick }) {
    const parts = text.split(/(#[a-zA-Z0-9_]+|@[a-zA-Z0-9_]+)/g);
    return (
        <>
            {parts.map((part, idx) => {
                if (/^#[a-zA-Z0-9_]+$/.test(part)) {
                    return (
                        <button
                            key={idx}
                            type="button"
                            onClick={(e) => {
                                e.stopPropagation();
                                onHashtagClick?.(part);
                            }}
                            className="text-[#1d9bf0] hover:underline font-medium"
                        >
                            {part}
                        </button>
                    );
                }
                if (/^@[a-zA-Z0-9_]+$/.test(part)) {
                    return (
                        <button
                            key={idx}
                            type="button"
                            onClick={(e) => {
                                e.stopPropagation();
                                onMentionClick?.(part.slice(1));
                            }}
                            className="text-[#1d9bf0] hover:underline font-medium"
                        >
                            {part}
                        </button>
                    );
                }
                return <span key={idx}>{part}</span>;
            })}
        </>
    );
}

function parseQuoteBlock(rawText = '') {
    const match = rawText.match(/\n?> @([a-zA-Z0-9_]+): (.+)$/s);
    if (!match) return { mainText: rawText, quote: null };
    const mainText = rawText.slice(0, match.index).trim();
    return {
        mainText,
        quote: { username: match[1], text: match[2].trim() }
    };
}

export default function TweetRow({
    post: initialPost,
    onUpdated,
    onDeleted,
    onReply,
    onRepost,
    onQuote,
    onHashtagClick,
    onMentionClick
}) {
    const { user } = useAuth();
    const toast = useToast();
    const { socket } = useSocket() || {};

    const [post, setPost] = useState(initialPost);
    const [expanded, setExpanded] = useState(false);
    const [menuOpen, setMenuOpen] = useState(false);
    const [repostMenuOpen, setRepostMenuOpen] = useState(false);
    const [editing, setEditing] = useState(false);
    const [editText, setEditText] = useState(initialPost.caption || '');
    const [saving, setSaving] = useState(false);

    const viewTrackedRef = useRef(false);
    const rowRef = useRef(null);

    useEffect(() => { setPost(initialPost); }, [initialPost]);

    useEffect(() => {
        if (!socket || !post?.id) return;
        socket.emit('post:join', post.id);
        return () => socket.emit('post:leave', post.id);
    }, [socket, post?.id]);

    useEffect(() => {
        if (!rowRef.current || !post?.id || viewTrackedRef.current) return;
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
        obs.observe(rowRef.current);
        return () => obs.disconnect();
    }, [post?.id]);

    useSocketEvent('post:like', (d) => {
        if (Number(d.postId) === Number(post.id)) setPost((p) => ({ ...p, likesCount: d.likesCount }));
    });
    useSocketEvent('post:comment', (d) => {
        if (Number(d.postId) === Number(post.id)) setPost((p) => ({ ...p, commentsCount: d.commentsCount }));
    });
    useSocketEvent('post:share', (d) => {
        if (Number(d.postId) === Number(post.id)) setPost((p) => ({ ...p, sharesCount: d.sharesCount }));
    });

    const isOwner = user?.id === post.userId || user?.id === post.User?.id;
    const rawText = post.caption || '';
    const { mainText, quote } = parseQuoteBlock(rawText);
    const isBlog = rawText.length > 280;
    const isLong = mainText.length > 320 || mainText.split('\n').length > 6;
    const mediaUrl = getMediaUrl(post.mediaUrl);

    const handleLike = async (e) => {
        e.stopPropagation();
        const prev = { isLiked: post.isLiked, likesCount: post.likesCount || 0 };
        const nextLiked = !post.isLiked;
        setPost((p) => ({ ...p, isLiked: nextLiked, likesCount: Math.max(0, (p.likesCount || 0) + (nextLiked ? 1 : -1)) }));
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

    const handleBookmark = async (e) => {
        e.stopPropagation();
        const prev = post.isSaved;
        setPost((p) => ({ ...p, isSaved: !prev }));
        try {
            const res = await apiFetch(`/posts/${post.id}/save`, { method: 'POST' });
            const updated = { ...post, isSaved: res.saved };
            setPost(updated);
            onUpdated?.(updated);
            toast.success(res.saved ? 'Added to Bookmarks' : 'Removed from Bookmarks');
        } catch (err) {
            setPost((p) => ({ ...p, isSaved: prev }));
            toast.error(err.message);
        }
    };

    const handleDelete = async (e) => {
        e.stopPropagation();
        setMenuOpen(false);
        const ok = await toast.confirm({
            title: 'Delete post?',
            message: 'This can’t be undone and it will be removed from your timeline.',
            confirmLabel: 'Delete',
            danger: true
        });
        if (!ok) return;
        try {
            await apiFetch(`/posts/${post.id}`, { method: 'DELETE' });
            onDeleted?.(post.id);
            toast.success('Post deleted');
        } catch (err) {
            toast.error(err.message);
        }
    };

    const handleSaveEdit = async (e) => {
        e.preventDefault();
        if (!editText.trim()) return;
        setSaving(true);
        try {
            const updated = await apiFetch(`/posts/${post.id}`, {
                method: 'PUT',
                body: { caption: editText.trim() }
            });
            setPost(updated);
            onUpdated?.(updated);
            setEditing(false);
            toast.success('Post updated');
        } catch (err) {
            toast.error(err.message);
        } finally {
            setSaving(false);
        }
    };

    return (
        <article
            ref={rowRef}
            onClick={() => !editing && onReply?.(post)}
            className="px-4 py-3.5 hover:bg-subtle/40 dark:hover:bg-white/[0.03] transition cursor-pointer"
        >
            <div className="flex gap-3">
                {/* Left Avatar */}
                <Link
                    to={`/profile/${post.User?.id || post.userId}`}
                    onClick={(e) => e.stopPropagation()}
                    className="shrink-0 mt-0.5"
                >
                    <Avatar
                        src={post.User?.profilePic}
                        name={post.User?.fullname || post.User?.username}
                        size="md"
                        className="rounded-full"
                    />
                </Link>

                {/* Right X Post Body */}
                <div className="flex-1 min-w-0 space-y-1.5">
                    {/* Header Row */}
                    <div className="flex items-start justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 min-w-0 text-[15px] leading-tight">
                            <Link
                                to={`/profile/${post.User?.id || post.userId}`}
                                onClick={(e) => e.stopPropagation()}
                                className="font-bold text-ink dark:text-[#e7e9ea] hover:underline truncate"
                            >
                                {post.User?.fullname || post.User?.username || 'Creator'}
                            </Link>
                            <VerifiedBadge />
                            <span className="text-muted dark:text-[#71767b] text-sm truncate">
                                @{post.User?.username}
                            </span>
                            <span className="text-muted dark:text-[#71767b] text-sm">·</span>
                            <span className="text-muted dark:text-[#71767b] text-sm whitespace-nowrap">
                                {formatRelativeTime(post.createdAt)}
                            </span>
                            {isBlog && (
                                <span className="ml-1 px-2 py-0.5 rounded-full bg-[#1d9bf0]/15 text-[#1d9bf0] text-[10px] font-bold uppercase tracking-wide">
                                    Blog
                                </span>
                            )}
                        </div>

                        {isOwner && (
                            <div className="relative shrink-0">
                                <button
                                    type="button"
                                    onClick={(e) => { e.stopPropagation(); setMenuOpen((o) => !o); }}
                                    aria-label="More options"
                                    className="w-8 h-8 -mr-2 rounded-full flex items-center justify-center text-muted hover:text-[#1d9bf0] hover:bg-[#1d9bf0]/10 transition"
                                >
                                    <FiMoreHorizontal className="w-4 h-4" />
                                </button>
                                {menuOpen && (
                                    <div
                                        onMouseLeave={() => setMenuOpen(false)}
                                        onClick={(e) => e.stopPropagation()}
                                        className="absolute right-0 mt-1 w-36 rounded-xl bg-elevated dark:bg-[#000000] border border-line dark:border-[#2f3336] pop-shadow py-1 z-30"
                                    >
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setMenuOpen(false);
                                                setEditText(post.caption || '');
                                                setEditing(true);
                                            }}
                                            className="w-full px-3.5 py-2 text-left text-xs font-bold text-ink hover:bg-subtle dark:hover:bg-white/10 flex items-center gap-2"
                                        >
                                            <FiEdit2 className="w-3.5 h-3.5 text-[#1d9bf0]" /> Edit
                                        </button>
                                        <button
                                            type="button"
                                            onClick={handleDelete}
                                            className="w-full px-3.5 py-2 text-left text-xs font-bold text-[#f4212e] hover:bg-[#f4212e]/10 flex items-center gap-2"
                                        >
                                            <FiTrash2 className="w-3.5 h-3.5" /> Delete
                                        </button>
                                    </div>
                                )}
                            </div>
                        )}
                    </div>

                    {/* Inline Edit or Post Content */}
                    {editing ? (
                        <form onSubmit={handleSaveEdit} onClick={(e) => e.stopPropagation()} className="space-y-2 pt-1">
                            <textarea
                                rows={4}
                                value={editText}
                                onChange={(e) => setEditText(e.target.value)}
                                className="w-full rounded-xl bg-subtle dark:bg-[#16181c] border border-line dark:border-[#2f3336] focus:border-[#1d9bf0] p-3 text-sm text-ink outline-none resize-none"
                                autoFocus
                            />
                            <div className="flex items-center justify-end gap-2">
                                <button
                                    type="button"
                                    onClick={() => setEditing(false)}
                                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-bold text-muted hover:text-ink"
                                >
                                    <FiX className="w-3.5 h-3.5" /> Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={saving || !editText.trim()}
                                    className="px-4 py-1.5 rounded-full bg-[#1d9bf0] text-white text-xs font-bold hover:bg-[#1a8cd8] disabled:opacity-50"
                                >
                                    {saving ? 'Saving...' : 'Save'}
                                </button>
                            </div>
                        </form>
                    ) : (
                        <>
                            {mainText && (
                                <div className="text-[15px] leading-[1.45] text-ink dark:text-[#e7e9ea] whitespace-pre-wrap break-words">
                                    <div className={!expanded && isLong ? 'line-clamp-6' : ''}>
                                        <RichTweetText
                                            text={mainText}
                                            onHashtagClick={onHashtagClick}
                                            onMentionClick={onMentionClick}
                                        />
                                    </div>
                                    {isLong && (
                                        <button
                                            type="button"
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                setExpanded((v) => !v);
                                            }}
                                            className="mt-1 text-sm font-semibold text-[#1d9bf0] hover:underline"
                                        >
                                            {expanded ? 'Show less' : 'Show more'}
                                        </button>
                                    )}
                                </div>
                            )}

                            {quote && (
                                <div className="mt-2 rounded-2xl border border-line dark:border-[#2f3336] bg-subtle/40 dark:bg-[#16181c] p-3 space-y-1">
                                    <p className="text-xs font-extrabold text-[#1d9bf0]">@{quote.username}</p>
                                    <p className="text-sm text-ink dark:text-[#e7e9ea] leading-snug whitespace-pre-wrap line-clamp-4">
                                        {quote.text}
                                    </p>
                                </div>
                            )}

                            {mediaUrl && (
                                <div className="mt-2.5 rounded-2xl overflow-hidden border border-line dark:border-[#2f3336] bg-black">
                                    <img
                                        src={mediaUrl}
                                        alt="Attached media"
                                        loading="lazy"
                                        className="w-full max-h-[420px] object-cover"
                                    />
                                </div>
                            )}
                        </>
                    )}

                    {/* Authentic X 5-Icon Engagement Bar */}
                    <div className="flex items-center justify-between pt-2 max-w-[460px] text-muted dark:text-[#71767b]">
                        <button
                            type="button"
                            onClick={(e) => {
                                e.stopPropagation();
                                onReply?.(post);
                            }}
                            title="Reply & Stance thread"
                            className="group inline-flex items-center gap-1.5 text-xs hover:text-[#1d9bf0] transition"
                        >
                            <span className="p-2 -ml-2 rounded-full group-hover:bg-[#1d9bf0]/10 transition">
                                <FiMessageCircle className="w-[17px] h-[17px]" />
                            </span>
                            <span>{formatCount(post.commentsCount)}</span>
                        </button>

                        <div className="relative">
                            <button
                                type="button"
                                onClick={(e) => {
                                    e.stopPropagation();
                                    setRepostMenuOpen((o) => !o);
                                }}
                                title="Repost / Quote"
                                className="group inline-flex items-center gap-1.5 text-xs hover:text-[#00ba7c] transition"
                            >
                                <span className="p-2 rounded-full group-hover:bg-[#00ba7c]/10 transition">
                                    <FiRepeat className="w-[17px] h-[17px]" />
                                </span>
                                <span>{formatCount(post.sharesCount)}</span>
                            </button>
                            {repostMenuOpen && (
                                <div
                                    onMouseLeave={() => setRepostMenuOpen(false)}
                                    onClick={(e) => e.stopPropagation()}
                                    className="absolute bottom-9 left-0 w-44 rounded-xl bg-elevated dark:bg-[#000000] border border-line dark:border-[#2f3336] pop-shadow py-1 z-30"
                                >
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setRepostMenuOpen(false);
                                            onQuote?.(post);
                                        }}
                                        className="w-full px-3.5 py-2 text-left text-xs font-bold text-ink hover:bg-subtle dark:hover:bg-white/10 flex items-center gap-2"
                                    >
                                        <FiEdit2 className="w-3.5 h-3.5 text-[#00ba7c]" /> Quote Tweet
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setRepostMenuOpen(false);
                                            onRepost?.(post);
                                        }}
                                        className="w-full px-3.5 py-2 text-left text-xs font-bold text-ink hover:bg-subtle dark:hover:bg-white/10 flex items-center gap-2"
                                    >
                                        <FiSend className="w-3.5 h-3.5 text-[#1d9bf0]" /> Send in DM
                                    </button>
                                </div>
                            )}
                        </div>

                        <button
                            type="button"
                            onClick={handleLike}
                            title={post.isLiked ? 'Unlike' : 'Like'}
                            className={`group inline-flex items-center gap-1.5 text-xs transition ${
                                post.isLiked ? 'text-[#f91880]' : 'hover:text-[#f91880]'
                            }`}
                        >
                            <span className="p-2 rounded-full group-hover:bg-[#f91880]/10 transition">
                                <FiHeart className={`w-[17px] h-[17px] ${post.isLiked ? 'fill-[#f91880]' : ''}`} />
                            </span>
                            <span>{formatCount(post.likesCount)}</span>
                        </button>

                        <span
                            title="Views"
                            className="inline-flex items-center gap-1.5 text-xs"
                        >
                            <span className="p-2 rounded-full">
                                <FiBarChart2 className="w-[17px] h-[17px]" />
                            </span>
                            <span>{formatCount(post.viewsCount)}</span>
                        </span>

                        <div className="flex items-center gap-0.5">
                            <button
                                type="button"
                                onClick={handleBookmark}
                                title={post.isSaved ? 'Remove bookmark' : 'Bookmark'}
                                className={`p-2 rounded-full transition ${
                                    post.isSaved
                                        ? 'text-[#1d9bf0]'
                                        : 'hover:text-[#1d9bf0] hover:bg-[#1d9bf0]/10'
                                }`}
                            >
                                <FiBookmark className={`w-[17px] h-[17px] ${post.isSaved ? 'fill-[#1d9bf0]' : ''}`} />
                            </button>
                            <button
                                type="button"
                                onClick={async (e) => {
                                    e.stopPropagation();
                                    try {
                                        await navigator.clipboard.writeText(`${window.location.origin}/post/${post.id}`);
                                        toast.success('Link copied!');
                                    } catch {
                                        toast.error('Could not copy link');
                                    }
                                }}
                                title="Copy link"
                                aria-label="Copy link"
                                className="p-2 rounded-full hover:text-[#1d9bf0] hover:bg-[#1d9bf0]/10 transition"
                            >
                                <FiShare className="w-[16px] h-[16px]" />
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        </article>
    );
}

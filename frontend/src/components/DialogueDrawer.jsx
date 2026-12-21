import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { FiX, FiSend, FiTrash2, FiMessageSquare } from 'react-icons/fi';
import { apiFetch, formatRelativeTime } from '../config/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import Avatar from './ui/Avatar';
import Button from './ui/Button';
import { Spinner } from './ui/Feedback';

/**
 * Slide-over conversation drawer — dialogue-first alternative to tiny inline comment boxes.
 */
export default function DialogueDrawer({ post, onClose, onCountChange }) {
    const { user } = useAuth();
    const toast = useToast();
    const [comments, setComments] = useState([]);
    const [loading, setLoading] = useState(true);
    const [text, setText] = useState('');
    const [submitting, setSubmitting] = useState(false);

    useEffect(() => {
        const onKey = (e) => {
            if (e.key === 'Escape') onClose?.();
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [onClose]);

    useEffect(() => {
        if (!post?.id) return;
        let active = true;
        apiFetch(`/posts/${post.id}/comments`)
            .then((data) => { if (active) setComments(Array.isArray(data) ? data : []); })
            .catch(() => { if (active) setComments([]); })
            .finally(() => { if (active) setLoading(false); });
        return () => { active = false; };
    }, [post?.id]);

    const handleSend = async (e) => {
        e.preventDefault();
        const trimmed = text.trim();
        if (!trimmed || submitting) return;
        setSubmitting(true);
        try {
            const created = await apiFetch(`/posts/${post.id}/comments`, {
                method: 'POST',
                body: { text: trimmed }
            });
            setComments((prev) => {
                const next = [...prev, created];
                onCountChange?.(next.length);
                return next;
            });
            setText('');
        } catch (err) {
            toast.error(err.message || 'Could not post reply');
        } finally {
            setSubmitting(false);
        }
    };

    const handleDelete = async (commentId) => {
        const ok = await toast.confirm({
            title: 'Remove reply?',
            message: 'This message will be deleted from the dialogue.',
            confirmLabel: 'Remove',
            danger: true
        });
        if (!ok) return;
        try {
            const res = await apiFetch(`/posts/${post.id}/comments/${commentId}`, { method: 'DELETE' });
            setComments((prev) => prev.filter((c) => c.id !== commentId));
            onCountChange?.(res.commentsCount ?? Math.max(0, comments.length - 1));
        } catch (err) {
            toast.error(err.message);
        }
    };

    return (
        <div
            className="fixed inset-0 z-[9200] flex justify-end bg-black/45 backdrop-blur-[2px]"
            onClick={onClose}
            role="dialog"
            aria-modal="true"
            aria-label="Dialogue drawer"
        >
            <div
                className="animate-drawer-in w-full max-w-md h-full bg-surface border-l-2 border-line pop-shadow flex flex-col"
                onClick={(e) => e.stopPropagation()}
            >
                <div className="px-5 py-4 border-b-2 border-line flex items-center justify-between bg-subtle/40 shrink-0">
                    <div className="flex items-center gap-2.5 min-w-0">
                        <span className="w-9 h-9 rounded-xl bg-teal-fill text-white flex items-center justify-center shrink-0">
                            <FiMessageSquare className="w-4 h-4" />
                        </span>
                        <div className="min-w-0">
                            <h2 className="font-display font-bold text-base text-ink truncate">Dialogue</h2>
                            <p className="text-xs text-muted truncate">with @{post.User?.username} · {comments.length} replies</p>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Close dialogue"
                        className="w-9 h-9 rounded-xl hover:bg-subtle flex items-center justify-center text-muted hover:text-ink transition"
                    >
                        <FiX className="w-5 h-5" />
                    </button>
                </div>

                {/* Quoted Prompt */}
                {post.caption && (
                    <div className="px-5 py-3.5 border-b border-line bg-amber-soft/50 text-sm text-ink">
                        <span className="text-[10px] font-extrabold uppercase tracking-wider text-amber block mb-1">
                            Topic Spark
                        </span>
                        <p className="line-clamp-3 leading-relaxed font-medium">{post.caption}</p>
                    </div>
                )}

                <div className="flex-1 overflow-y-auto p-5 space-y-3.5">
                    {loading ? (
                        <Spinner size="sm" label="Opening thread..." />
                    ) : comments.length === 0 ? (
                        <div className="text-center py-12 space-y-2">
                            <p className="font-display font-bold text-base text-ink">No voices yet</p>
                            <p className="text-xs text-muted">Be the first to spark this conversation!</p>
                        </div>
                    ) : (
                        comments.map((c) => {
                            const canDel = c.userId === user?.id || post.userId === user?.id;
                            return (
                                <div key={c.id} className="flex items-start gap-3">
                                    <Avatar src={c.User?.profilePic} name={c.User?.username} size="sm" />
                                    <div className="flex-1 min-w-0 rounded-2xl rounded-tl-sm bg-subtle border border-line/80 px-4 py-2.5">
                                        <div className="flex items-center justify-between gap-2">
                                            <Link
                                                to={`/profile/${c.User?.id || c.userId}`}
                                                onClick={onClose}
                                                className="text-xs font-bold text-ink hover:text-accent transition"
                                            >
                                                @{c.User?.username}
                                            </Link>
                                            <div className="flex items-center gap-2">
                                                <span className="text-[10px] text-muted">{formatRelativeTime(c.createdAt)}</span>
                                                {canDel && (
                                                    <button
                                                        type="button"
                                                        onClick={() => handleDelete(c.id)}
                                                        aria-label="Delete reply"
                                                        className="text-muted hover:text-danger transition"
                                                    >
                                                        <FiTrash2 className="w-3.5 h-3.5" />
                                                    </button>
                                                )}
                                            </div>
                                        </div>
                                        <p className="text-sm text-ink mt-1 break-words leading-relaxed">{c.text}</p>
                                    </div>
                                </div>
                            );
                        })
                    )}
                </div>

                <form onSubmit={handleSend} className="p-4 border-t-2 border-line bg-surface flex items-center gap-2 shrink-0">
                    <input
                        autoFocus
                        type="text"
                        value={text}
                        onChange={(e) => setText(e.target.value)}
                        placeholder="Add your voice to the dialogue..."
                        maxLength={500}
                        className="flex-1 px-4 py-2.5 rounded-2xl bg-subtle text-ink placeholder:text-muted text-sm font-medium border-2 border-transparent focus:border-teal focus:bg-surface outline-none transition"
                    />
                    <Button type="submit" variant="teal" disabled={!text.trim()} loading={submitting} aria-label="Send reply">
                        <FiSend className="w-4 h-4" />
                    </Button>
                </form>
            </div>
        </div>
    );
}

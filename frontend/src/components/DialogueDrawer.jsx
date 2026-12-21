import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
    FiX,
    FiSend,
    FiTrash2,
    FiMessageSquare,
    FiCpu,
    FiClock
} from 'react-icons/fi';
import { apiFetch, formatRelativeTime } from '../config/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import Avatar from './ui/Avatar';
import Button from './ui/Button';
import { Spinner } from './ui/Feedback';

const STANCES = [
    { key: 'note', label: 'Note', chip: 'bg-subtle text-ink border-line', badge: 'bg-subtle text-muted' },
    { key: 'agree', label: 'Agree', chip: 'bg-teal-fill text-white border-teal-fill', badge: 'bg-teal-soft text-teal' },
    { key: 'counter', label: 'Counter', chip: 'bg-accent-fill text-white border-accent-fill', badge: 'bg-accent-soft text-accent' },
    { key: 'build', label: 'Build-On', chip: 'bg-plum-fill text-white border-plum-fill', badge: 'bg-plum-soft text-plum' }
];

function formatTimestamp(sec) {
    if (sec === null || sec === undefined || !Number.isFinite(Number(sec))) return null;
    const total = Math.max(0, Math.floor(Number(sec)));
    const m = Math.floor(total / 60);
    const s = total % 60;
    return `${m}:${String(s).padStart(2, '0')}`;
}

export default function DialogueDrawer({
    post,
    onClose,
    onCountChange,
    currentMediaTime = null,
    onSeekTimestamp = null
}) {
    const { user } = useAuth();
    const toast = useToast();
    const [comments, setComments] = useState([]);
    const [loading, setLoading] = useState(true);
    const [text, setText] = useState('');
    const [stance, setStance] = useState('note');
    const [filter, setFilter] = useState('all');
    const [pinTime, setPinTime] = useState(Boolean(currentMediaTime !== null && currentMediaTime > 0));
    const [submitting, setSubmitting] = useState(false);

    const [summary, setSummary] = useState('');
    const [summarizing, setSummarizing] = useState(false);

    const isTimeMedia = post?.mediaType === 'audio' || post?.mediaType === 'video' || post?.category === 'music' || post?.category === 'video';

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

    const counts = comments.reduce(
        (acc, c) => {
            const k = c.stance || 'note';
            acc[k] = (acc[k] || 0) + 1;
            return acc;
        },
        { note: 0, agree: 0, counter: 0, build: 0 }
    );
    const stanceTotal = counts.agree + counts.counter + counts.build;

    const visibleComments = filter === 'all'
        ? comments
        : comments.filter((c) => (c.stance || 'note') === filter);

    const handleSend = async (e) => {
        e.preventDefault();
        const trimmed = text.trim();
        if (!trimmed || submitting) return;
        setSubmitting(true);
        try {
            const body = { text: trimmed, stance };
            if (isTimeMedia && pinTime && currentMediaTime !== null) {
                body.timestampSec = Math.floor(currentMediaTime);
            }
            const created = await apiFetch(`/posts/${post.id}/comments`, { method: 'POST', body });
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
            message: 'This reply will be deleted from the dialogue.',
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

    const handleSummarize = async () => {
        if (summarizing) return;
        setSummarizing(true);
        try {
            const res = await apiFetch('/chatbot/summarize-thread', {
                method: 'POST',
                body: { postId: post.id }
            });
            setSummary(res.summary || '');
        } catch (err) {
            toast.error(err.message || 'Could not summarize dialogue');
        } finally {
            setSummarizing(false);
        }
    };

    return (
        <div
            className="fixed inset-0 z-[9200] flex justify-end bg-black/45 backdrop-blur-[2px]"
            onClick={onClose}
            role="dialog"
            aria-modal="true"
            aria-label="Stance dialogue drawer"
        >
            <div
                className="animate-drawer-in w-full max-w-md h-full bg-surface border-l-2 border-line pop-shadow flex flex-col"
                onClick={(e) => e.stopPropagation()}
            >
                {/* Header */}
                <div className="px-5 py-4 border-b-2 border-line flex items-center justify-between bg-subtle/40 shrink-0">
                    <div className="flex items-center gap-2.5 min-w-0">
                        <span className="w-9 h-9 rounded-xl bg-teal-fill text-white flex items-center justify-center shrink-0">
                            <FiMessageSquare className="w-4 h-4" />
                        </span>
                        <div className="min-w-0">
                            <h2 className="font-display font-bold text-base text-ink truncate">Stance Dialogue</h2>
                            <p className="text-xs text-muted truncate">with @{post.User?.username} · {comments.length} takes</p>
                        </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                        {comments.length > 0 && (
                            <button
                                type="button"
                                onClick={handleSummarize}
                                disabled={summarizing}
                                title="Bittu AI Summarize Thread"
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-plum-soft text-plum text-xs font-extrabold hover:opacity-85 transition"
                            >
                                <FiCpu className="w-3.5 h-3.5" /> {summarizing ? '...' : 'Summary'}
                            </button>
                        )}
                        <button
                            type="button"
                            onClick={onClose}
                            aria-label="Close dialogue"
                            className="w-9 h-9 rounded-xl hover:bg-subtle flex items-center justify-center text-muted hover:text-ink transition"
                        >
                            <FiX className="w-5 h-5" />
                        </button>
                    </div>
                </div>

                {/* Quoted Full Topic / Blog */}
                {post.caption && (
                    <div className="px-5 py-3.5 border-b border-line bg-amber-soft/50 text-sm text-ink max-h-40 overflow-y-auto shrink-0">
                        <span className="text-[10px] font-extrabold uppercase tracking-wider text-amber block mb-1">
                            {post.category === 'blog' ? ((post.caption || '').length > 280 ? 'Full Blog' : 'Original Tweet') : 'Topic Spark'}
                        </span>
                        <p className="whitespace-pre-wrap leading-relaxed font-medium">{post.caption}</p>
                    </div>
                )}
                {stanceTotal > 0 && (
                    <div className="px-5 py-3 border-b border-line bg-surface space-y-2 shrink-0">
                        <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-subtle">
                            {counts.agree > 0 && (
                                <div className="bg-teal-fill transition-all" style={{ width: `${(counts.agree / stanceTotal) * 100}%` }} title={`Agree: ${counts.agree}`} />
                            )}
                            {counts.build > 0 && (
                                <div className="bg-plum-fill transition-all" style={{ width: `${(counts.build / stanceTotal) * 100}%` }} title={`Build-On: ${counts.build}`} />
                            )}
                            {counts.counter > 0 && (
                                <div className="bg-accent-fill transition-all" style={{ width: `${(counts.counter / stanceTotal) * 100}%` }} title={`Counter: ${counts.counter}`} />
                            )}
                        </div>
                        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
                            <button
                                type="button"
                                onClick={() => setFilter('all')}
                                className={`px-2.5 py-1 rounded-full text-[11px] font-bold transition ${filter === 'all' ? 'bg-ink text-canvas' : 'bg-subtle text-muted hover:text-ink'}`}
                            >
                                All ({comments.length})
                            </button>
                            {['agree', 'build', 'counter'].map((k) => (
                                counts[k] > 0 && (
                                    <button
                                        key={k}
                                        type="button"
                                        onClick={() => setFilter(filter === k ? 'all' : k)}
                                        className={`px-2.5 py-1 rounded-full text-[11px] font-bold capitalize transition ${
                                            filter === k
                                                ? STANCES.find((s) => s.key === k).chip
                                                : STANCES.find((s) => s.key === k).badge
                                        }`}
                                    >
                                        {k === 'build' ? 'Build-On' : k} ({counts[k]})
                                    </button>
                                )
                            ))}
                        </div>
                    </div>
                )}

                {/* Bittu AI Summary Card */}
                {summary && (
                    <div className="mx-5 mt-3 rounded-2xl bg-plum-soft border border-plum/30 p-3.5 text-xs text-ink space-y-1.5 shrink-0">
                        <div className="flex items-center justify-between">
                            <span className="font-extrabold uppercase tracking-wider text-plum inline-flex items-center gap-1">
                                <FiCpu className="w-3.5 h-3.5" /> Bittu Summary
                            </span>
                            <button type="button" onClick={() => setSummary('')} aria-label="Dismiss summary" className="text-muted hover:text-ink">
                                <FiX className="w-3.5 h-3.5" />
                            </button>
                        </div>
                        <p className="whitespace-pre-wrap leading-relaxed">{summary}</p>
                    </div>
                )}

                {/* Thread */}
                <div className="flex-1 overflow-y-auto p-5 space-y-3.5">
                    {loading ? (
                        <Spinner size="sm" label="Opening dialogue..." />
                    ) : visibleComments.length === 0 ? (
                        <div className="text-center py-12 space-y-2">
                            <p className="font-display font-bold text-base text-ink">
                                {filter === 'all' ? 'No voices yet' : `No ${filter} takes yet`}
                            </p>
                            <p className="text-xs text-muted">Pick a stance below and spark the conversation!</p>
                        </div>
                    ) : (
                        visibleComments.map((c) => {
                            const canDel = c.userId === user?.id || post.userId === user?.id;
                            const stanceMeta = STANCES.find((s) => s.key === c.stance) || STANCES[0];
                            const tsLabel = formatTimestamp(c.timestampSec);
                            return (
                                <div key={c.id} className="flex items-start gap-3">
                                    <Avatar src={c.User?.profilePic} name={c.User?.username} size="sm" />
                                    <div className="flex-1 min-w-0 rounded-2xl rounded-tl-sm bg-subtle border border-line/80 px-4 py-2.5 space-y-1">
                                        <div className="flex items-center justify-between gap-2 flex-wrap">
                                            <div className="flex items-center gap-2">
                                                <Link to={`/profile/${c.User?.id || c.userId}`} onClick={onClose} className="text-xs font-bold text-ink hover:text-accent">
                                                    @{c.User?.username}
                                                </Link>
                                                {c.stance && c.stance !== 'note' && (
                                                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider ${stanceMeta.badge}`}>
                                                        {stanceMeta.label}
                                                    </span>
                                                )}
                                                {tsLabel && (
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            onSeekTimestamp?.(c.timestampSec);
                                                            toast.info(`Jumped to ${tsLabel}`);
                                                        }}
                                                        className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-amber-soft text-amber text-[10px] font-extrabold hover:opacity-85"
                                                    >
                                                        <FiClock className="w-2.5 h-2.5" /> {tsLabel}
                                                    </button>
                                                )}
                                            </div>
                                            <div className="flex items-center gap-2">
                                                <span className="text-[10px] text-muted">{formatRelativeTime(c.createdAt)}</span>
                                                {canDel && (
                                                    <button type="button" onClick={() => handleDelete(c.id)} aria-label="Delete reply" className="text-muted hover:text-danger">
                                                        <FiTrash2 className="w-3.5 h-3.5" />
                                                    </button>
                                                )}
                                            </div>
                                        </div>
                                        <p className="text-sm text-ink break-words leading-relaxed">{c.text}</p>
                                    </div>
                                </div>
                            );
                        })
                    )}
                </div>

                {/* Stance Picker + Composer */}
                <form onSubmit={handleSend} className="p-4 border-t-2 border-line bg-surface space-y-2.5 shrink-0">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                        <div className="flex items-center gap-1.5">
                            {STANCES.map((s) => (
                                <button
                                    key={s.key}
                                    type="button"
                                    onClick={() => setStance(s.key)}
                                    className={`px-2.5 py-1 rounded-full text-[11px] font-extrabold border transition ${
                                        stance === s.key ? s.chip : 'bg-transparent border-line text-muted hover:text-ink'
                                    }`}
                                >
                                    {s.label}
                                </button>
                            ))}
                        </div>

                        {isTimeMedia && currentMediaTime !== null && (
                            <label className="inline-flex items-center gap-1.5 text-[11px] font-bold text-amber cursor-pointer select-none">
                                <input
                                    type="checkbox"
                                    checked={pinTime}
                                    onChange={(e) => setPinTime(e.target.checked)}
                                    className="accent-amber-500"
                                />
                                Pin {formatTimestamp(currentMediaTime)}
                            </label>
                        )}
                    </div>

                    <div className="flex items-center gap-2">
                        <input
                            autoFocus
                            type="text"
                            value={text}
                            onChange={(e) => setText(e.target.value)}
                            placeholder={
                                stance === 'agree'
                                    ? 'Why do you agree?'
                                    : stance === 'counter'
                                        ? 'Share your counter-perspective...'
                                        : stance === 'build'
                                            ? 'Build on top of this idea...'
                                            : 'Add your voice to the dialogue...'
                            }
                            maxLength={500}
                            className="flex-1 px-4 py-2.5 rounded-2xl bg-subtle text-ink placeholder:text-muted text-sm font-medium border-2 border-transparent focus:border-teal focus:bg-surface outline-none transition"
                        />
                        <Button type="submit" variant="teal" disabled={!text.trim()} loading={submitting} aria-label="Send take">
                            <FiSend className="w-4 h-4" />
                        </Button>
                    </div>
                </form>
            </div>
        </div>
    );
}

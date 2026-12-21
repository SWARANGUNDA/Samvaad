import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { FiHeart, FiMessageCircle, FiBookmark, FiMusic, FiFileText, FiPlay } from 'react-icons/fi';
import { apiFetch, getMediaUrl, formatRelativeTime } from '../config/api';
import Avatar from '../components/ui/Avatar';
import { Spinner, EmptyState } from '../components/ui/Feedback';
import Button from '../components/ui/Button';

const TABS = [
    { key: 'liked', label: 'Liked', icon: FiHeart },
    { key: 'commented', label: 'Commented', icon: FiMessageCircle },
    { key: 'saved', label: 'Saved', icon: FiBookmark }
];

export default function History() {
    const [tab, setTab] = useState('liked');
    const [items, setItems] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    const load = () => {
        setLoading(true);
        setError('');
        apiFetch(`/history/${tab}`)
            .then((data) => setItems(Array.isArray(data) ? data : []))
            .catch((err) => {
                setError(err.message || 'Could not load activity history');
                setItems([]);
            })
            .finally(() => setLoading(false));
    };

    useEffect(() => {
        load();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [tab]);

    return (
        <div className="max-w-4xl mx-auto px-4 sm:px-6 pt-6 pb-12 space-y-6">
            <div>
                <h1 className="font-display text-2xl font-bold tracking-tight">Activity History</h1>
                <p className="text-sm text-muted">Revisit posts you have liked, commented on, or bookmarked</p>
            </div>

            <div className="inline-flex p-1 rounded-2xl bg-subtle border border-line">
                {TABS.map((item) => {
                    const Icon = item.icon;
                    return (
                        <button
                            key={item.key}
                            type="button"
                            onClick={() => setTab(item.key)}
                            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition ${
                                tab === item.key ? 'bg-surface text-accent shadow-sm' : 'text-muted hover:text-ink'
                            }`}
                        >
                            <Icon className="w-4 h-4" /> {item.label}
                        </button>
                    );
                })}
            </div>

            {error && (
                <div className="rounded-2xl bg-rose-soft border border-rose/25 px-4 py-3 text-sm text-rose flex items-center justify-between">
                    <span>{error}</span>
                    <Button size="sm" variant="outline" onClick={load}>Retry</Button>
                </div>
            )}

            {loading ? (
                <Spinner label={`Loading ${tab} posts...`} />
            ) : items.length === 0 ? (
                <EmptyState
                    icon={tab === 'liked' ? <FiHeart /> : tab === 'saved' ? <FiBookmark /> : <FiMessageCircle />}
                    title={`No ${tab} posts yet`}
                    description={`Posts you ${tab === 'commented' ? 'comment on' : tab.replace('d', '')} will appear here.`}
                />
            ) : (
                <div className="grid sm:grid-cols-2 gap-4">
                    {items.map((post) => {
                        const url = getMediaUrl(post.mediaUrl);
                        const isVideo = post.mediaType === 'video' || post.category === 'video';
                        const isAudio = post.mediaType === 'audio' || post.category === 'music';
                        const isBlog = post.category === 'blog' && !url;
                        const ts = post.likedAt || post.commentedAt || post.savedAt;

                        return (
                            <Link
                                key={`${tab}-${post.id}`}
                                to={`/post/${post.id}`}
                                className="flex gap-3.5 p-3.5 rounded-2xl bg-surface border border-line hover:border-accent/40 transition card-shadow"
                            >
                                <div className="w-20 h-20 rounded-xl overflow-hidden bg-subtle shrink-0 flex items-center justify-center relative">
                                    {isBlog ? (
                                        <FiFileText className="w-6 h-6 text-accent" />
                                    ) : isAudio ? (
                                        <FiMusic className="w-6 h-6 text-accent" />
                                    ) : isVideo && url ? (
                                        <>
                                            <video src={url} muted preload="metadata" className="w-full h-full object-cover" />
                                            <FiPlay className="w-5 h-5 text-white absolute drop-shadow" />
                                        </>
                                    ) : url ? (
                                        <img src={url} alt="" className="w-full h-full object-cover" />
                                    ) : null}
                                </div>

                                <div className="min-w-0 flex-1 flex flex-col justify-between">
                                    <div className="flex items-center gap-2">
                                        <Avatar src={post.User?.profilePic} name={post.User?.username} size="xs" />
                                        <span className="text-xs font-bold text-ink truncate">@{post.User?.username}</span>
                                        <span className="text-[11px] text-muted ml-auto shrink-0">{formatRelativeTime(ts)}</span>
                                    </div>
                                    <p className="text-xs text-muted line-clamp-2 leading-relaxed">
                                        {tab === 'commented' && post.lastComment ? `"${post.lastComment}"` : (post.caption || `${post.category} post`)}
                                    </p>
                                </div>
                            </Link>
                        );
                    })}
                </div>
            )}
        </div>
    );
}

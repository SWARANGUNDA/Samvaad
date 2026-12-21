import { useState, useEffect, useCallback } from 'react';
import { FiHeart, FiMessageCircle, FiPlay, FiMusic, FiFileText, FiCompass } from 'react-icons/fi';
import { apiFetch, getMediaUrl, formatCount } from '../config/api';
import PostDetailModal from '../components/PostDetailModal';
import { EmptyState, Spinner } from '../components/ui/Feedback';
import Button from '../components/ui/Button';

const CATEGORIES = ['For You', 'Photos', 'Videos', 'Music', 'Blogs'];

export default function Explore() {
    const [activeCategory, setActiveCategory] = useState('For You');
    const [sort, setSort] = useState('popular');
    const [posts, setPosts] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [selectedPost, setSelectedPost] = useState(null);

    const loadPosts = useCallback(async () => {
        setLoading(true);
        setError('');
        try {
            const params = new URLSearchParams({
                category: activeCategory,
                sort,
                limit: '30'
            });
            const data = await apiFetch(`/posts?${params.toString()}`);
            setPosts(Array.isArray(data) ? data : []);
        } catch (err) {
            setError(err.message || 'Could not load Explore feed');
            setPosts([]);
        } finally {
            setLoading(false);
        }
    }, [activeCategory, sort]);

    useEffect(() => {
        loadPosts();
    }, [loadPosts]);

    const handleUpdated = (updated) => {
        setPosts((prev) => prev.map((p) => (p.id === updated.id ? { ...p, ...updated } : p)));
        if (selectedPost?.id === updated.id) setSelectedPost((p) => ({ ...p, ...updated }));
    };

    const handleDeleted = (postId) => {
        setPosts((prev) => prev.filter((p) => p.id !== postId));
        setSelectedPost(null);
    };

    return (
        <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-5 pb-10 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                    <h1 className="font-display text-2xl font-bold tracking-tight">Explore</h1>
                    <p className="text-sm text-muted">Discover trending photos, reels, music, and stories</p>
                </div>

                <div className="inline-flex p-1 rounded-xl bg-subtle border border-line self-start">
                    {[
                        ['popular', 'Popular'],
                        ['recent', 'Latest']
                    ].map(([val, label]) => (
                        <button
                            key={val}
                            type="button"
                            onClick={() => setSort(val)}
                            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition ${
                                sort === val ? 'bg-surface text-ink shadow-sm' : 'text-muted hover:text-ink'
                            }`}
                        >
                            {label}
                        </button>
                    ))}
                </div>
            </div>

            {/* Category Pills */}
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
                {CATEGORIES.map((cat) => (
                    <button
                        key={cat}
                        type="button"
                        onClick={() => setActiveCategory(cat)}
                        className={`shrink-0 px-4 py-2 rounded-full text-sm font-semibold transition border ${
                            activeCategory === cat
                                ? 'bg-accent text-white border-accent shadow-sm'
                                : 'bg-surface text-muted border-line hover:text-ink hover:bg-subtle'
                        }`}
                    >
                        {cat}
                    </button>
                ))}
            </div>

            {error && (
                <div className="rounded-2xl bg-rose-soft border border-rose/25 px-4 py-3 text-sm text-rose flex items-center justify-between gap-3">
                    <span>{error}</span>
                    <Button size="sm" variant="outline" onClick={loadPosts}>Retry</Button>
                </div>
            )}

            {loading ? (
                <Spinner label="Loading Explore..." />
            ) : posts.length === 0 && !error ? (
                <EmptyState
                    icon={<FiCompass />}
                    title="Nothing here yet"
                    description={`No ${activeCategory.toLowerCase()} posts found. Try another category or publish the first one!`}
                />
            ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
                    {posts.map((post) => {
                        const url = getMediaUrl(post.mediaUrl);
                        const isVideo = post.mediaType === 'video' || post.category === 'video';
                        const isAudio = post.mediaType === 'audio' || post.category === 'music';
                        const isBlog = post.category === 'blog' && !url;

                        return (
                            <button
                                key={post.id}
                                type="button"
                                onClick={() => setSelectedPost(post)}
                                className="group relative aspect-square rounded-2xl overflow-hidden bg-surface border border-line text-left card-shadow focus:ring-2 focus:ring-accent"
                            >
                                {isBlog ? (
                                    <div className="w-full h-full p-4 bg-gradient-to-br from-accent-soft via-subtle to-rose-soft/60 flex flex-col justify-between">
                                        <FiFileText className="w-5 h-5 text-accent" />
                                        <p className="text-xs sm:text-sm font-medium text-ink line-clamp-5 leading-snug">
                                            {post.caption}
                                        </p>
                                        <span className="text-[11px] font-semibold text-muted">@{post.User?.username}</span>
                                    </div>
                                ) : isAudio ? (
                                    <div className="w-full h-full p-4 bg-gradient-to-br from-indigo-500/15 via-violet-500/15 to-rose-500/15 flex flex-col items-center justify-center text-center gap-2">
                                        <div className="w-12 h-12 rounded-2xl bg-accent text-white flex items-center justify-center shadow">
                                            <FiMusic className="w-6 h-6" />
                                        </div>
                                        <p className="text-xs font-bold text-ink line-clamp-2">
                                            {post.songTitle || post.caption || 'Audio Track'}
                                        </p>
                                        <span className="text-[11px] text-muted">@{post.User?.username}</span>
                                    </div>
                                ) : isVideo && url ? (
                                    <>
                                        <video src={url} muted preload="metadata" className="w-full h-full object-cover" />
                                        <span className="absolute top-2.5 right-2.5 w-7 h-7 rounded-full bg-black/60 text-white flex items-center justify-center">
                                            <FiPlay className="w-3.5 h-3.5 fill-white ml-0.5" />
                                        </span>
                                    </>
                                ) : url ? (
                                    <img
                                        src={url}
                                        alt={post.caption || 'Post'}
                                        loading="lazy"
                                        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                                    />
                                ) : null}

                                {/* Hover Overlay */}
                                <div className="absolute inset-0 bg-black/45 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-4 text-white font-bold text-sm">
                                    <span className="inline-flex items-center gap-1.5">
                                        <FiHeart className="w-4 h-4 fill-white" />
                                        {formatCount(post.likesCount)}
                                    </span>
                                    <span className="inline-flex items-center gap-1.5">
                                        <FiMessageCircle className="w-4 h-4 fill-white" />
                                        {formatCount(post.commentsCount)}
                                    </span>
                                </div>
                            </button>
                        );
                    })}
                </div>
            )}

            {selectedPost && (
                <PostDetailModal
                    post={selectedPost}
                    onClose={() => setSelectedPost(null)}
                    onUpdated={handleUpdated}
                    onDeleted={handleDeleted}
                />
            )}
        </div>
    );
}

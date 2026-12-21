import { useState, useEffect, useCallback } from 'react';
import { FiRefreshCw, FiCompass, FiPlusSquare } from 'react-icons/fi';
import { useNavigate } from 'react-router-dom';
import { apiFetch } from '../config/api';
import PostCard from './PostCard';
import PostDetailModal from './PostDetailModal';
import RightSidebar from './RightSidebar';
import { PostSkeleton, EmptyState } from './ui/Feedback';
import Button from './ui/Button';

const FEED_TABS = ['For You', 'Photos', 'Videos', 'Music', 'Blogs'];
const PAGE_SIZE = 10;

export default function Feed() {
    const navigate = useNavigate();
    const [activeTab, setActiveTab] = useState('For You');
    const [posts, setPosts] = useState([]);
    const [page, setPage] = useState(1);
    const [hasMore, setHasMore] = useState(true);
    const [loading, setLoading] = useState(true);
    const [loadingMore, setLoadingMore] = useState(false);
    const [error, setError] = useState('');
    const [selectedPost, setSelectedPost] = useState(null);

    const fetchPosts = useCallback(async (tab, pageNum = 1, append = false) => {
        if (append) setLoadingMore(true);
        else setLoading(true);
        setError('');
        try {
            const params = new URLSearchParams({
                category: tab,
                page: String(pageNum),
                limit: String(PAGE_SIZE)
            });
            const data = await apiFetch(`/posts?${params.toString()}`);
            const list = Array.isArray(data) ? data : [];
            setPosts((prev) => (append ? [...prev, ...list.filter((p) => !prev.some((e) => e.id === p.id))] : list));
            setHasMore(list.length === PAGE_SIZE);
            setPage(pageNum);
        } catch (err) {
            setError(err.message || 'Could not load feed. Make sure the backend server is running.');
            if (!append) setPosts([]);
        } finally {
            setLoading(false);
            setLoadingMore(false);
        }
    }, []);

    useEffect(() => {
        fetchPosts(activeTab, 1, false);
    }, [activeTab, fetchPosts]);

    useEffect(() => {
        const onCreated = () => fetchPosts(activeTab, 1, false);
        window.addEventListener('samvaad:post-created', onCreated);
        return () => window.removeEventListener('samvaad:post-created', onCreated);
    }, [activeTab, fetchPosts]);

    const handleUpdated = (updated) => {
        setPosts((prev) => prev.map((p) => (p.id === updated.id ? { ...p, ...updated } : p)));
        if (selectedPost?.id === updated.id) setSelectedPost((p) => ({ ...p, ...updated }));
    };

    const handleDeleted = (postId) => {
        setPosts((prev) => prev.filter((p) => p.id !== postId));
        if (selectedPost?.id === postId) setSelectedPost(null);
    };

    return (
        <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-5 pb-10">
            <div className="flex gap-8 items-start justify-center">
                {/* Main Feed Column */}
                <div className="w-full max-w-[620px] min-w-0 space-y-5">
                    {/* Header + Category Filter Pills */}
                    <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-0.5">
                            {FEED_TABS.map((tab) => (
                                <button
                                    key={tab}
                                    type="button"
                                    onClick={() => setActiveTab(tab)}
                                    className={`shrink-0 px-4 py-1.5 rounded-full text-sm font-semibold transition border ${
                                        activeTab === tab
                                            ? 'bg-ink text-surface border-ink shadow-sm'
                                            : 'bg-surface text-muted border-line hover:text-ink hover:bg-subtle'
                                    }`}
                                >
                                    {tab}
                                </button>
                            ))}
                        </div>
                        <button
                            type="button"
                            onClick={() => fetchPosts(activeTab, 1, false)}
                            aria-label="Refresh feed"
                            className="w-9 h-9 shrink-0 rounded-full bg-surface border border-line flex items-center justify-center text-muted hover:text-ink hover:bg-subtle transition"
                        >
                            <FiRefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
                        </button>
                    </div>

                    {error && (
                        <div className="rounded-2xl bg-rose-soft border border-rose/25 px-4 py-3 text-sm text-rose flex items-center justify-between gap-3">
                            <span>{error}</span>
                            <Button size="sm" variant="outline" onClick={() => fetchPosts(activeTab, 1, false)}>
                                Retry
                            </Button>
                        </div>
                    )}

                    {loading ? (
                        <div className="space-y-5">
                            <PostSkeleton />
                            <PostSkeleton />
                        </div>
                    ) : posts.length === 0 && !error ? (
                        <EmptyState
                            icon={<FiCompass />}
                            title={`No ${activeTab === 'For You' ? 'posts' : activeTab.toLowerCase()} yet`}
                            description="Share your first moment or explore what others are creating on Samvaad."
                            actionLabel="Create a post"
                            onAction={() => navigate('/create')}
                        />
                    ) : (
                        <>
                            <div className="space-y-5">
                                {posts.map((post) => (
                                    <PostCard
                                        key={post.id}
                                        post={post}
                                        onUpdated={handleUpdated}
                                        onDeleted={handleDeleted}
                                        onOpenDetail={(p) => setSelectedPost(p)}
                                    />
                                ))}
                            </div>

                            {hasMore && (
                                <div className="flex justify-center pt-2">
                                    <Button
                                        variant="outline"
                                        loading={loadingMore}
                                        onClick={() => fetchPosts(activeTab, page + 1, true)}
                                    >
                                        Load more posts
                                    </Button>
                                </div>
                            )}

                            {!hasMore && posts.length > 0 && (
                                <div className="text-center py-6 space-y-2">
                                    <p className="text-xs font-medium text-muted">You are all caught up.</p>
                                    <button
                                        type="button"
                                        onClick={() => navigate('/create')}
                                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-accent hover:underline"
                                    >
                                        <FiPlusSquare className="w-3.5 h-3.5" /> Share something new
                                    </button>
                                </div>
                            )}
                        </>
                    )}
                </div>

                <RightSidebar />
            </div>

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

import { useState, useEffect, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
    FiRefreshCw,
    FiImage,
    FiTv,
    FiMusic,
    FiBookOpen,
    FiCpu,
    FiCompass,
    FiArrowRight,
    FiSliders
} from 'react-icons/fi';
import { apiFetch } from '../config/api';
import { useAuth } from '../context/AuthContext';
import PostCard from './PostCard';
import PostDetailModal from './PostDetailModal';
import CreatePostModal from './CreatePostModal';
import Avatar from './ui/Avatar';
import FollowButton from './ui/FollowButton';
import Button from './ui/Button';
import { EmptyState } from './ui/Feedback';

const VIBES = [
    { key: 'For You', label: 'All Vibes', active: 'bg-ink text-canvas border-ink' },
    { key: 'Photos', label: 'Visuals', active: 'bg-accent-fill text-white border-accent-fill' },
    { key: 'Videos', label: 'Cinema', active: 'bg-amber-fill text-[#1b1714] border-amber-fill' },
    { key: 'Music', label: 'Soundwaves', active: 'bg-vinyl text-[#fbbf24] border-vinyl-border' },
    { key: 'Blogs', label: 'Essays', active: 'bg-plum-fill text-white border-plum-fill' }
];

const PAGE_SIZE = 12;

function getGreeting() {
    const h = new Date().getHours();
    if (h < 12) return 'Good morning';
    if (h < 17) return 'Good afternoon';
    return 'Good evening';
}

export default function Feed() {
    const { user } = useAuth();
    const navigate = useNavigate();

    const [activeTab, setActiveTab] = useState('For You');
    const [sortMode, setSortMode] = useState('recent');
    const [scopeMode, setScopeMode] = useState('all');
    const [mixerOpen, setMixerOpen] = useState(false);
    const [posts, setPosts] = useState([]);
    const [suggested, setSuggested] = useState([]);
    const [page, setPage] = useState(1);
    const [hasMore, setHasMore] = useState(true);
    const [loading, setLoading] = useState(true);
    const [loadingMore, setLoadingMore] = useState(false);
    const [error, setError] = useState('');
    const [selectedPost, setSelectedPost] = useState(null);
    const [createOpen, setCreateOpen] = useState(false);

    const fetchPosts = useCallback(async (tab, pageNum = 1, append = false) => {
        if (append) setLoadingMore(true);
        else setLoading(true);
        setError('');
        try {
            const params = new URLSearchParams({
                category: tab,
                sort: sortMode,
                scope: scopeMode,
                page: String(pageNum),
                limit: String(PAGE_SIZE)
            });
            const data = await apiFetch(`/posts?${params.toString()}`);
            const list = Array.isArray(data) ? data : [];
            setPosts((prev) => (append ? [...prev, ...list.filter((p) => !prev.some((e) => e.id === p.id))] : list));
            setHasMore(list.length === PAGE_SIZE);
            setPage(pageNum);
        } catch (err) {
            setError(err.message || 'Could not load the lounge');
            if (!append) setPosts([]);
        } finally {
            setLoading(false);
            setLoadingMore(false);
        }
    }, [sortMode, scopeMode]);

    useEffect(() => { fetchPosts(activeTab, 1, false); }, [activeTab, fetchPosts]);

    useEffect(() => {
        apiFetch('/users/suggested')
            .then((data) => setSuggested(Array.isArray(data) ? data.slice(0, 8) : []))
            .catch(() => {});
    }, []);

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
        <div className="max-w-[1380px] mx-auto px-3 sm:px-6 pt-4 space-y-7">
            {/* TOP HERO LOUNGE STRIP — Replaces IG's boring Stories row & single column */}
            <section className="grid lg:grid-cols-12 gap-4">
                {/* Welcome + Quick Drop Studio */}
                <div className="lg:col-span-8 rounded-[30px] bg-surface border-2 border-line p-5 sm:p-7 card-shadow flex flex-col justify-between gap-5">
                    <div className="flex items-start justify-between gap-4">
                        <div>
                            <p className="text-xs font-extrabold uppercase tracking-[0.18em] text-teal">
                                {getGreeting()} · Samvaad Lounge
                            </p>
                            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight mt-1">
                                Hey {(user?.fullname || user?.username || 'creator').split(' ')[0]}, what&apos;s sparking today?
                            </h1>
                        </div>
                        <button
                            type="button"
                            onClick={() => fetchPosts(activeTab, 1, false)}
                            aria-label="Refresh lounge"
                            className="w-10 h-10 rounded-xl bg-subtle hover:bg-line/70 border border-line flex items-center justify-center text-muted hover:text-ink transition shrink-0"
                        >
                            <FiRefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
                        </button>
                    </div>

                    <button
                        type="button"
                        onClick={() => setCreateOpen(true)}
                        className="w-full text-left flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-subtle hover:bg-line/60 border-2 border-dashed border-line hover:border-accent transition"
                    >
                        <div className="flex items-center gap-3 min-w-0">
                            <Avatar src={user?.profilePic} name={user?.fullname || user?.username} size="sm" />
                            <span className="text-sm font-semibold text-muted truncate">
                                Drop a photo, reel, vinyl track, or bold essay...
                            </span>
                        </div>
                        <div className="flex items-center gap-1.5">
                            <span className="px-2.5 py-1 rounded-lg bg-accent-soft text-accent text-[11px] font-extrabold inline-flex items-center gap-1">
                                <FiImage className="w-3 h-3" /> Photo
                            </span>
                            <span className="px-2.5 py-1 rounded-lg bg-amber-soft text-amber text-[11px] font-extrabold inline-flex items-center gap-1">
                                <FiTv className="w-3 h-3" /> Reel
                            </span>
                            <span className="hidden sm:inline-flex px-2.5 py-1 rounded-lg bg-teal-soft text-teal text-[11px] font-extrabold items-center gap-1">
                                <FiMusic className="w-3 h-3" /> Track
                            </span>
                            <span className="hidden sm:inline-flex px-2.5 py-1 rounded-lg bg-plum-soft text-plum text-[11px] font-extrabold items-center gap-1">
                                <FiBookOpen className="w-3 h-3" /> Essay
                            </span>
                        </div>
                    </button>
                </div>

                {/* Bold AI Lab Launch Card */}
                <Link
                    to="/ai"
                    className="lg:col-span-4 rounded-[30px] bg-gradient-to-br from-[#6d28d9] via-[#9333ea] to-[#d93e1b] text-white p-6 sticker-shadow flex flex-col justify-between gap-4 hover:-translate-y-0.5 transition-transform"
                >
                    <div className="flex items-center justify-between">
                        <span className="px-3 py-1 rounded-full bg-white/20 text-[11px] font-extrabold uppercase tracking-wider">
                            Bittu AI Lab
                        </span>
                        <FiCpu className="w-6 h-6" />
                    </div>
                    <div>
                        <h2 className="font-display text-xl font-bold leading-snug">
                            Out of ideas? Brainstorm your next viral drop in seconds.
                        </h2>
                        <p className="mt-2 inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#fde68a]">
                            Open AI Studio <FiArrowRight className="w-4 h-4" />
                        </p>
                    </div>
                </Link>
            </section>

            {/* Vibe Filter Ribbon + Transparent "Tune My Lounge" Mixer */}
            <div className="space-y-3">
                <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-1">
                        {VIBES.map((v) => (
                            <button
                                key={v.key}
                                type="button"
                                onClick={() => setActiveTab(v.key)}
                                className={`shrink-0 px-4 py-2 rounded-full text-xs sm:text-sm font-extrabold border-2 transition ${
                                    activeTab === v.key
                                        ? `${v.active} sticker-shadow`
                                        : 'bg-surface text-muted border-line hover:text-ink hover:border-ink/40'
                                }`}
                            >
                                {v.label}
                            </button>
                        ))}
                    </div>

                    <button
                        type="button"
                        onClick={() => setMixerOpen((v) => !v)}
                        className={`shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-extrabold border-2 transition ${
                            mixerOpen ? 'bg-teal-fill text-white border-teal-fill' : 'bg-surface text-ink border-line hover:border-teal'
                        }`}
                    >
                        <FiSliders className="w-3.5 h-3.5" />
                        <span className="hidden sm:inline">Tune Lounge</span>
                    </button>
                </div>

                {mixerOpen && (
                    <div className="rounded-[24px] bg-surface border-2 border-teal/40 p-4 flex flex-wrap items-center justify-between gap-4 card-shadow animate-modal-in">
                        <div className="flex flex-wrap items-center gap-2">
                            <span className="text-[11px] font-extrabold uppercase tracking-wider text-teal mr-1">Voices:</span>
                            {[['all', 'Everyone'], ['circle', 'My Circle'], ['discover', 'New Voices']].map(([k, label]) => (
                                <button
                                    key={k}
                                    type="button"
                                    onClick={() => setScopeMode(k)}
                                    className={`px-3 py-1 rounded-full text-xs font-bold border transition ${
                                        scopeMode === k ? 'bg-teal-fill text-white border-teal-fill' : 'bg-subtle text-muted border-transparent hover:text-ink'
                                    }`}
                                >
                                    {label}
                                </button>
                            ))}
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                            <span className="text-[11px] font-extrabold uppercase tracking-wider text-accent mr-1">Order:</span>
                            {[['recent', 'Freshest'], ['popular', 'Most Sparked'], ['discussed', 'Hot Debates']].map(([k, label]) => (
                                <button
                                    key={k}
                                    type="button"
                                    onClick={() => setSortMode(k)}
                                    className={`px-3 py-1 rounded-full text-xs font-bold border transition ${
                                        sortMode === k ? 'bg-accent-fill text-white border-accent-fill' : 'bg-subtle text-muted border-transparent hover:text-ink'
                                    }`}
                                >
                                    {label}
                                </button>
                            ))}
                        </div>
                    </div>
                )}
            </div>

            {error && (
                <div className="rounded-2xl bg-accent-soft border-2 border-accent/30 px-4 py-3 text-sm font-semibold text-accent flex items-center justify-between gap-3">
                    <span>{error}</span>
                    <Button size="sm" variant="outline" onClick={() => fetchPosts(activeTab, 1, false)}>Retry</Button>
                </div>
            )}

            {/* BENTO LOUNGE GRID */}
            {loading ? (
                <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
                    {[1, 2, 3, 4].map((i) => (
                        <div key={i} className={`h-80 rounded-[30px] bg-surface border-2 border-line animate-pulse ${i === 1 ? 'lg:col-span-2' : ''}`} />
                    ))}
                </div>
            ) : posts.length === 0 && !error ? (
                <EmptyState
                    icon={<FiCompass />}
                    title={`Quiet in ${activeTab === 'For You' ? 'the Lounge' : activeTab} right now`}
                    description="Start the conversation by dropping your first visual story, cinema clip, vinyl track, or essay."
                    actionLabel="Drop something"
                    onAction={() => setCreateOpen(true)}
                />
            ) : (
                <>
                    <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5 items-stretch">
                        {posts.map((post, idx) => (
                            <PostCard
                                key={post.id}
                                post={post}
                                featured={idx === 0 && posts.length >= 2}
                                onUpdated={handleUpdated}
                                onDeleted={handleDeleted}
                                onOpenDetail={(p) => setSelectedPost(p)}
                            />
                        ))}
                    </div>

                    {hasMore && (
                        <div className="flex justify-center pt-2">
                            <Button
                                variant="teal"
                                size="lg"
                                loading={loadingMore}
                                onClick={() => fetchPosts(activeTab, page + 1, true)}
                            >
                                Load more drops
                            </Button>
                        </div>
                    )}
                </>
            )}

            {/* HORIZONTAL "VOICES TO FOLLOW" DECK (Replaces IG's right sidebar!) */}
            {suggested.length > 0 && (
                <section className="rounded-[30px] bg-surface border-2 border-line p-5 sm:p-6 card-shadow space-y-4">
                    <div className="flex items-center justify-between">
                        <div>
                            <h2 className="font-display text-lg font-bold text-ink">Voices to spark with</h2>
                            <p className="text-xs text-muted">Creators making noise across Samvaad</p>
                        </div>
                        <button
                            type="button"
                            onClick={() => navigate('/explore')}
                            className="text-xs font-extrabold text-teal hover:underline inline-flex items-center gap-1"
                        >
                            Discover all <FiArrowRight className="w-3.5 h-3.5" />
                        </button>
                    </div>

                    <div className="flex gap-3.5 overflow-x-auto no-scrollbar pb-1">
                        {suggested.map((person) => (
                            <div
                                key={person.id}
                                className="w-48 shrink-0 rounded-2xl bg-subtle/80 border border-line p-4 flex flex-col items-center text-center gap-2.5"
                            >
                                <Link to={`/profile/${person.id}`}>
                                    <Avatar src={person.profilePic} name={person.fullname || person.username} size="lg" />
                                </Link>
                                <div className="min-w-0 w-full">
                                    <Link to={`/profile/${person.id}`} className="text-sm font-bold text-ink truncate block hover:text-accent">
                                        {person.fullname || person.username}
                                    </Link>
                                    <p className="text-xs text-muted truncate">@{person.username}</p>
                                </div>
                                <FollowButton
                                    userId={person.id}
                                    initialFollowing={person.isFollowing}
                                    initialPending={person.followRequestPending}
                                    className="w-full"
                                />
                            </div>
                        ))}
                    </div>
                </section>
            )}

            {selectedPost && (
                <PostDetailModal
                    post={selectedPost}
                    onClose={() => setSelectedPost(null)}
                    onUpdated={handleUpdated}
                    onDeleted={handleDeleted}
                />
            )}

            {createOpen && (
                <CreatePostModal
                    onClose={() => setCreateOpen(false)}
                    onCreated={() => {
                        setCreateOpen(false);
                        fetchPosts(activeTab, 1, false);
                    }}
                />
            )}
        </div>
    );
}

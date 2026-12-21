import { useState, useEffect, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
    FiRefreshCw,
    FiImage,
    FiFilm,
    FiMusic,
    FiBookOpen,
    FiCpu,
    FiCompass,
    FiArrowRight,
    FiSliders,
    FiRadio,
    FiUsers,
    FiPlay,
    FiPause
} from 'react-icons/fi';
import { apiFetch } from '../config/api';
import { useAuth } from '../context/AuthContext';
import { useMusic, getAlbumGradient } from '../context/MusicContext';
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
    { key: 'Videos', label: 'Reels', active: 'bg-amber-fill text-[#1b1714] border-amber-fill' },
    { key: 'Music', label: 'Soundwaves', active: 'bg-vinyl text-[#fbbf24] border-vinyl-border' },
    { key: 'Blogs', label: 'Tweets & Blogs', active: 'bg-plum-fill text-white border-plum-fill' }
];

function getGreeting() {
    const h = new Date().getHours();
    if (h < 12) return 'Good morning';
    if (h < 17) return 'Good afternoon';
    return 'Good evening';
}

function SectionHeading({ badge, badgeClass, title, actionLabel, onAction }) {
    return (
        <div className="flex items-end justify-between gap-4">
            <div className="space-y-1">
                <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider ${badgeClass}`}>
                    {badge}
                </span>
                <h2 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-ink">
                    {title}
                </h2>
            </div>
            {actionLabel && onAction && (
                <button
                    type="button"
                    onClick={onAction}
                    className="text-xs font-extrabold text-teal hover:underline inline-flex items-center gap-1 shrink-0 pb-1"
                >
                    {actionLabel} <FiArrowRight className="w-3.5 h-3.5" />
                </button>
            )}
        </div>
    );
}

export default function Feed() {
    const { user } = useAuth();
    const music = useMusic();
    const navigate = useNavigate();

    const [activeTab, setActiveTab] = useState('For You');
    const [sortMode, setSortMode] = useState('recent');
    const [scopeMode, setScopeMode] = useState('all');
    const [mixerOpen, setMixerOpen] = useState(false);

    const [posts, setPosts] = useState([]);
    const [parties, setParties] = useState([]);
    const [suggested, setSuggested] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [selectedPost, setSelectedPost] = useState(null);
    const [createOpen, setCreateOpen] = useState(false);

    const fetchPosts = useCallback(async (tab) => {
        setLoading(true);
        setError('');
        try {
            const params = new URLSearchParams({
                category: tab,
                sort: sortMode,
                scope: scopeMode,
                page: '1',
                limit: '30'
            });
            const data = await apiFetch(`/posts?${params.toString()}`);
            setPosts(Array.isArray(data) ? data : []);
        } catch (err) {
            setError(err.message || 'Could not load the lounge');
            setPosts([]);
        } finally {
            setLoading(false);
        }
    }, [sortMode, scopeMode]);

    useEffect(() => { fetchPosts(activeTab); }, [activeTab, fetchPosts]);

    useEffect(() => {
        apiFetch('/parties').then((d) => setParties(Array.isArray(d) ? d.slice(0, 4) : [])).catch(() => {});
        apiFetch('/users/suggested').then((d) => setSuggested(Array.isArray(d) ? d.slice(0, 8) : [])).catch(() => {});
    }, []);

    useEffect(() => {
        const onCreated = () => fetchPosts(activeTab);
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

    // Organized shelves by format when in "All Vibes"
    const visualPosts = posts.filter((p) => p.category === 'post' && p.mediaType !== 'video' && p.mediaType !== 'audio' && p.mediaUrl);
    const videoPosts = posts.filter((p) => p.category === 'video' || p.mediaType === 'video');
    const audioPosts = posts.filter((p) => p.category === 'music' || p.mediaType === 'audio');
    const blogPosts = posts.filter((p) => p.category === 'blog' && !p.mediaUrl);

    return (
        <div className="max-w-[1380px] mx-auto px-3 sm:px-6 pt-4 space-y-8">
            {/* Hero Greeting + Quick Drop + AI Lab Launch */}
            <section className="grid lg:grid-cols-12 gap-4">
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
                            onClick={() => fetchPosts(activeTab)}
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
                                Drop a photo, reel, vinyl track, or tweet / blog...
                            </span>
                        </div>
                        <div className="flex items-center gap-1.5">
                            <span className="px-2.5 py-1 rounded-lg bg-accent-soft text-accent text-[11px] font-extrabold inline-flex items-center gap-1">
                                <FiImage className="w-3 h-3" /> Photo
                            </span>
                            <span className="px-2.5 py-1 rounded-lg bg-amber-soft text-amber text-[11px] font-extrabold inline-flex items-center gap-1">
                                <FiFilm className="w-3 h-3" /> Reel
                            </span>
                            <span className="hidden sm:inline-flex px-2.5 py-1 rounded-lg bg-teal-soft text-teal text-[11px] font-extrabold items-center gap-1">
                                <FiMusic className="w-3 h-3" /> Track
                            </span>
                            <span className="hidden sm:inline-flex px-2.5 py-1 rounded-lg bg-plum-soft text-plum text-[11px] font-extrabold items-center gap-1">
                                <FiBookOpen className="w-3 h-3" /> Tweet / Blog
                            </span>
                        </div>
                    </button>
                </div>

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

            {/* Vibe Filter Bar + Transparent Tune Lounge Mixer */}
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
                    <Button size="sm" variant="outline" onClick={() => fetchPosts(activeTab)}>Retry</Button>
                </div>
            )}

            {loading ? (
                <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
                    {[1, 2, 3].map((i) => (
                        <div key={i} className="h-72 rounded-[28px] bg-surface border-2 border-line animate-pulse" />
                    ))}
                </div>
            ) : posts.length === 0 && !error ? (
                <EmptyState
                    icon={<FiCompass />}
                    title={`Quiet in ${activeTab === 'For You' ? 'the Lounge' : activeTab} right now`}
                    description="Start the conversation by dropping your first visual story, reel, vinyl track, or tweet."
                    actionLabel="Drop something"
                    onAction={() => setCreateOpen(true)}
                />
            ) : activeTab === 'For You' ? (
                /* PROPERLY ORGANIZED MULTI-SECTION MAGAZINE LOUNGE */
                <div className="space-y-10">
                    {/* Shelf 1: Live Watch & Listen Parties */}
                    {parties.length > 0 && (
                        <section className="space-y-4">
                            <SectionHeading
                                badge={<><FiRadio className="w-3 h-3" /> Live Now</>}
                                badgeClass="bg-accent-soft text-accent"
                                title="Watch & Listen Parties"
                                actionLabel="All parties"
                                onAction={() => navigate('/parties')}
                            />
                            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
                                {parties.map((room) => {
                                    const isAudio = room.mediaType === 'audio';
                                    return (
                                        <button
                                            key={room.id}
                                            type="button"
                                            onClick={() => navigate(`/parties/${room.code}`)}
                                            className={`rounded-[24px] p-4 text-left border-2 transition hover:-translate-y-0.5 card-shadow flex flex-col justify-between gap-3 ${
                                                isAudio ? 'bg-vinyl text-[#faf5eb] border-vinyl-border' : 'bg-surface text-ink border-line'
                                            }`}
                                        >
                                            <div className="flex items-center justify-between gap-2">
                                                <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase inline-flex items-center gap-1 ${
                                                    isAudio ? 'bg-amber-fill text-[#1b1714]' : 'bg-accent-fill text-white'
                                                }`}>
                                                    {isAudio ? <><FiMusic className="w-3 h-3" /> Listen</> : <><FiPlay className="w-3 h-3 fill-white" /> Watch</>}
                                                </span>
                                                <span className={`text-[10px] font-mono font-bold ${isAudio ? 'text-white/65' : 'text-muted'}`}>
                                                    #{room.code}
                                                </span>
                                            </div>
                                            <p className="font-display font-bold text-sm line-clamp-1">{room.title}</p>
                                            <div className={`flex items-center justify-between text-[11px] font-bold ${isAudio ? 'text-white/75' : 'text-muted'}`}>
                                                <span className="inline-flex items-center gap-1"><FiUsers className="w-3 h-3" /> {room.liveCount || 0} live</span>
                                                <span className={isAudio ? 'text-[#fbbf24]' : 'text-accent'}>Join →</span>
                                            </div>
                                        </button>
                                    );
                                })}
                            </div>
                        </section>
                    )}

                    {/* Shelf 2: Visual Stories */}
                    {visualPosts.length > 0 && (
                        <section className="space-y-4">
                            <SectionHeading
                                badge={<><FiImage className="w-3 h-3" /> Visual Stories</>}
                                badgeClass="bg-accent-soft text-accent"
                                title="Fresh Visual Drops"
                                actionLabel="See all visuals"
                                onAction={() => setActiveTab('Photos')}
                            />
                            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5 items-stretch">
                                {visualPosts.slice(0, 6).map((post) => (
                                    <PostCard key={post.id} post={post} onUpdated={handleUpdated} onDeleted={handleDeleted} onOpenDetail={setSelectedPost} />
                                ))}
                            </div>
                        </section>
                    )}

                    {/* Shelf 3: Reels & Short Video */}
                    {videoPosts.length > 0 && (
                        <section className="space-y-4">
                            <SectionHeading
                                badge={<><FiFilm className="w-3 h-3" /> Cinema & Reels</>}
                                badgeClass="bg-amber-soft text-amber"
                                title="Watch & Drop Timestamps"
                                actionLabel="Scroll vertical Reels"
                                onAction={() => navigate('/reels')}
                            />
                            <div className="grid md:grid-cols-2 gap-5 items-stretch">
                                {videoPosts.slice(0, 4).map((post) => (
                                    <PostCard key={post.id} post={post} onUpdated={handleUpdated} onDeleted={handleDeleted} onOpenDetail={setSelectedPost} />
                                ))}
                            </div>
                        </section>
                    )}

                    {/* Shelf 4: Spotify-Style Music Album Shelf */}
                    {audioPosts.length > 0 && (
                        <section className="space-y-4">
                            <SectionHeading
                                badge={<><FiMusic className="w-3 h-3" /> Music</>}
                                badgeClass="bg-[#1db954]/15 text-[#0f7a37] dark:text-[#1db954]"
                                title="Stream Soundwaves"
                                actionLabel="Open Music Player"
                                onAction={() => navigate('/music')}
                            />
                            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
                                {audioPosts.slice(0, 6).map((track) => {
                                    const isCurrent = music?.currentTrack?.id === track.id;
                                    const isThisPlaying = isCurrent && music?.isPlaying;
                                    return (
                                        <div
                                            key={track.id}
                                            onClick={() => music?.playTrack(track, audioPosts)}
                                            role="button"
                                            tabIndex={0}
                                            onKeyDown={(e) => e.key === 'Enter' && music?.playTrack(track, audioPosts)}
                                            className="group rounded-2xl bg-surface hover:bg-subtle border border-line p-3 transition card-shadow space-y-2.5"
                                        >
                                            <div className={`relative aspect-square rounded-xl bg-gradient-to-br ${getAlbumGradient(track.id)} flex items-center justify-center shadow-md`}>
                                                <FiMusic className="w-9 h-9 text-white/85" />
                                                <span
                                                    className={`absolute bottom-2 right-2 w-10 h-10 rounded-full bg-[#1db954] text-black flex items-center justify-center shadow-lg transition-all ${
                                                        isThisPlaying
                                                            ? 'opacity-100 translate-y-0'
                                                            : 'opacity-0 translate-y-2 group-hover:opacity-100 group-hover:translate-y-0'
                                                    }`}
                                                >
                                                    {isThisPlaying ? <FiPause className="w-4 h-4 fill-current" /> : <FiPlay className="w-4 h-4 fill-current ml-0.5" />}
                                                </span>
                                            </div>
                                            <div className="min-w-0">
                                                <p className={`text-sm font-bold truncate ${isCurrent ? 'text-[#1db954]' : 'text-ink'}`}>
                                                    {track.songTitle || 'Untitled Track'}
                                                </p>
                                                <p className="text-xs text-muted truncate">@{track.User?.username}</p>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </section>
                    )}

                    {/* Shelf 5: Tweets & Blogs */}
                    {blogPosts.length > 0 && (
                        <section className="space-y-4">
                            <SectionHeading
                                badge={<><FiBookOpen className="w-3 h-3" /> Tweets & Blogs</>}
                                badgeClass="bg-[#1d9bf0]/15 text-[#1d9bf0]"
                                title="Tweets & Open Takes"
                                actionLabel="Open X Timeline"
                                onAction={() => navigate('/tweets')}
                            />
                            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5 items-stretch">
                                {blogPosts.slice(0, 6).map((post) => (
                                    <PostCard key={post.id} post={post} onUpdated={handleUpdated} onDeleted={handleDeleted} onOpenDetail={setSelectedPost} />
                                ))}
                            </div>
                        </section>
                    )}
                </div>
            ) : activeTab === 'Music' ? (
                <div className="space-y-5">
                    <div className="flex justify-end">
                        <Button variant="teal" size="sm" onClick={() => navigate('/music')}>
                            <FiMusic className="w-4 h-4" /> Open Full Player
                        </Button>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
                        {posts.map((track) => {
                            const isCurrent = music?.currentTrack?.id === track.id;
                            const isThisPlaying = isCurrent && music?.isPlaying;
                            return (
                                <div
                                    key={track.id}
                                    onClick={() => music?.playTrack(track, posts)}
                                    role="button"
                                    tabIndex={0}
                                    onKeyDown={(e) => e.key === 'Enter' && music?.playTrack(track, posts)}
                                    className="group rounded-2xl bg-surface hover:bg-subtle border border-line p-3 transition card-shadow space-y-2.5"
                                >
                                    <div className={`relative aspect-square rounded-xl bg-gradient-to-br ${getAlbumGradient(track.id)} flex items-center justify-center shadow-md`}>
                                        <FiMusic className="w-9 h-9 text-white/85" />
                                        <span className={`absolute bottom-2 right-2 w-10 h-10 rounded-full bg-[#1db954] text-black flex items-center justify-center shadow-lg transition-all ${isThisPlaying ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'}`}>
                                            {isThisPlaying ? <FiPause className="w-4 h-4 fill-current" /> : <FiPlay className="w-4 h-4 fill-current ml-0.5" />}
                                        </span>
                                    </div>
                                    <p className={`text-sm font-bold truncate ${isCurrent ? 'text-[#1db954]' : 'text-ink'}`}>{track.songTitle || 'Untitled'}</p>
                                    <p className="text-xs text-muted truncate">@{track.User?.username}</p>
                                </div>
                            );
                        })}
                    </div>
                </div>
            ) : activeTab === 'Blogs' ? (
                <div className="max-w-2xl mx-auto space-y-4">
                    <div className="flex justify-end">
                        <Button variant="outline" size="sm" onClick={() => navigate('/tweets')}>
                            <FiBookOpen className="w-4 h-4 text-[#1d9bf0]" /> Open Full X Timeline
                        </Button>
                    </div>
                    <div className="space-y-4">
                        {posts.map((post) => (
                            <PostCard key={post.id} post={post} onUpdated={handleUpdated} onDeleted={handleDeleted} onOpenDetail={setSelectedPost} />
                        ))}
                    </div>
                </div>
            ) : (
                /* Filtered Single-Format Clean Grid */
                <div className={`grid gap-5 items-stretch ${activeTab === 'Videos' ? 'md:grid-cols-2' : 'sm:grid-cols-2 lg:grid-cols-3'}`}>
                    {posts.map((post) => (
                        <PostCard key={post.id} post={post} onUpdated={handleUpdated} onDeleted={handleDeleted} onOpenDetail={setSelectedPost} />
                    ))}
                </div>
            )}

            {/* Voices to Spark With */}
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
                        fetchPosts(activeTab);
                    }}
                />
            )}
        </div>
    );
}

import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
    FiSearch,
    FiZap,
    FiMessageSquare,
    FiPlay,
    FiPause,
    FiMusic,
    FiFeather,
    FiCompass,
    FiImage,
    FiRadio,
    FiHash,
    FiShuffle,
    FiBookmark,
    FiArrowRight,
    FiX
} from 'react-icons/fi';
import { apiFetch, getMediaUrl, formatCount } from '../config/api';
import { useAuth } from '../context/AuthContext';
import { useMusic } from '../context/MusicContext';
import { useToast } from '../context/ToastContext';
import AlbumCover from '../components/AlbumCover';
import PostDetailModal from '../components/PostDetailModal';
import DialogueDrawer from '../components/DialogueDrawer';
import Avatar from '../components/ui/Avatar';
import FollowButton from '../components/ui/FollowButton';
import Button from '../components/ui/Button';
import { EmptyState, Spinner } from '../components/ui/Feedback';

const TOPICS = [
    { key: 'For You', label: 'All Vibes', icon: FiCompass, active: 'bg-ink text-canvas', wash: 'from-accent/15 via-teal/10 to-transparent' },
    { key: 'Photos', label: 'Visuals', icon: FiImage, active: 'bg-accent-fill text-white', wash: 'from-accent/20 via-amber/10 to-transparent' },
    { key: 'Videos', label: 'Reels', icon: FiPlay, active: 'bg-amber-fill text-[#1b1714]', wash: 'from-amber/20 via-accent/10 to-transparent' },
    { key: 'Music', label: 'Music', icon: FiMusic, active: 'bg-[#1db954] text-black', wash: 'from-[#1db954]/20 via-teal/10 to-transparent' },
    { key: 'Blogs', label: 'Tweets', icon: FiFeather, active: 'bg-[#1d9bf0] text-white', wash: 'from-[#1d9bf0]/20 via-plum/10 to-transparent' }
];

function ReelHoverPreview({ url, className = 'w-full h-full object-cover' }) {
    const ref = useRef(null);
    return (
        <video
            ref={ref}
            src={url}
            muted
            loop
            playsInline
            preload="metadata"
            onMouseEnter={() => ref.current?.play().catch(() => {})}
            onMouseLeave={() => {
                if (ref.current) {
                    ref.current.pause();
                    ref.current.currentTime = 0;
                }
            }}
            className={className}
        />
    );
}

function getGreeting() {
    const h = new Date().getHours();
    if (h < 12) return 'Good morning';
    if (h < 17) return 'Good afternoon';
    return 'Good evening';
}

export default function Explore() {
    const { user } = useAuth();
    const music = useMusic();
    const toast = useToast();
    const navigate = useNavigate();

    const [activeCategory, setActiveCategory] = useState('For You');
    const [activeTag, setActiveTag] = useState('');
    const [sort, setSort] = useState('popular');
    const [scope, setScope] = useState('all'); // 'all' | 'circle' | 'discover'
    const [posts, setPosts] = useState([]);
    const [allPosts, setAllPosts] = useState([]); // Full mixed pool for Hero, Pulse Strip, Hashtags, Rising Creators & Hidden Gems
    const [parties, setParties] = useState([]);
    const [creators, setCreators] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    const [selectedPost, setSelectedPost] = useState(null);
    const [dialoguePost, setDialoguePost] = useState(null);

    const [searchQuery, setSearchQuery] = useState('');
    const [people, setPeople] = useState([]);
    const [searchingPeople, setSearchingPeople] = useState(false);

    const loadFrontPage = useCallback(async () => {
        try {
            const [mix, partyList, suggested] = await Promise.all([
                apiFetch('/posts?category=For%20You&sort=popular&limit=40'),
                apiFetch('/parties').catch(() => []),
                apiFetch('/users/suggested').catch(() => [])
            ]);
            setAllPosts(Array.isArray(mix) ? mix : []);
            setParties(Array.isArray(partyList) ? partyList : []);
            setCreators(Array.isArray(suggested) ? suggested.slice(0, 6) : []);
        } catch {
            // Primary loadPosts call surfaces user-visible errors
        }
    }, []);

    const loadPosts = useCallback(async () => {
        setLoading(true);
        setError('');
        try {
            const params = new URLSearchParams({ category: activeCategory, sort, scope, limit: '36' });
            const data = await apiFetch(`/posts?${params.toString()}`);
            setPosts(Array.isArray(data) ? data : []);
        } catch (err) {
            setError(err.message || 'Could not load Home');
            setPosts([]);
        } finally {
            setLoading(false);
        }
    }, [activeCategory, sort, scope]);

    useEffect(() => { loadFrontPage(); }, [loadFrontPage]);
    useEffect(() => { loadPosts(); }, [loadPosts]);

    useEffect(() => {
        const onCreated = () => {
            loadFrontPage();
            loadPosts();
        };
        window.addEventListener('samvaad:post-created', onCreated);
        return () => window.removeEventListener('samvaad:post-created', onCreated);
    }, [loadFrontPage, loadPosts]);

    // Debounced live creator search
    useEffect(() => {
        const q = searchQuery.trim();
        if (!q) return;
        const timer = setTimeout(async () => {
            setSearchingPeople(true);
            try {
                const res = await apiFetch(`/users/search?q=${encodeURIComponent(q)}`);
                setPeople(Array.isArray(res) ? res : []);
            } catch {
                setPeople([]);
            } finally {
                setSearchingPeople(false);
            }
        }, 250);
        return () => clearTimeout(timer);
    }, [searchQuery]);

    // Derive live #hashtags from real tweets/posts
    const trendingTags = useMemo(() => {
        const counts = new Map();
        for (const p of allPosts) {
            const matches = (p.caption || '').match(/#[a-zA-Z0-9_]+/g) || [];
            const seen = new Set(matches.map((m) => m.toLowerCase()));
            for (const key of seen) {
                const label = matches.find((m) => m.toLowerCase() === key) || key;
                const entry = counts.get(key);
                if (entry) entry.count += 1;
                else counts.set(key, { key, label, count: 1 });
            }
        }
        return [...counts.values()].sort((a, b) => b.count - a.count).slice(0, 6);
    }, [allPosts]);

    const topTrack = useMemo(() => {
        const tracks = allPosts.filter((p) => (p.mediaType === 'audio' || p.category === 'music') && p.mediaUrl);
        return tracks.sort((a, b) => (b.viewsCount || 0) - (a.viewsCount || 0))[0] || null;
    }, [allPosts]);

    const spotlightPost = useMemo(() => {
        const visuals = allPosts.filter((p) => (p.mediaType === 'image' || p.mediaType === 'video') && p.mediaUrl && p.category !== 'blog');
        return visuals[0] || allPosts[0] || null;
    }, [allPosts]);

    const hiddenGems = useMemo(() => {
        return [...allPosts]
            .filter((p) => p.id !== spotlightPost?.id)
            .sort((a, b) => (b.commentsCount || 0) - (a.commentsCount || 0) || (a.viewsCount || 0) - (b.viewsCount || 0))
            .slice(0, 4);
    }, [allPosts, spotlightPost?.id]);

    // Attach mini portfolio thumbnails to Rising Creators from loaded posts
    const creatorsWithWork = useMemo(() => {
        return creators.map((c) => ({
            ...c,
            samples: allPosts.filter((p) => p.userId === c.id || p.User?.id === c.id).slice(0, 3)
        }));
    }, [creators, allPosts]);

    const visiblePosts = useMemo(() => {
        if (!activeTag) return posts;
        const q = activeTag.toLowerCase();
        return allPosts.filter((p) => (p.caption || '').toLowerCase().includes(q));
    }, [posts, allPosts, activeTag]);

    const handleUpdated = (updated) => {
        setPosts((prev) => prev.map((p) => (p.id === updated.id ? { ...p, ...updated } : p)));
        setAllPosts((prev) => prev.map((p) => (p.id === updated.id ? { ...p, ...updated } : p)));
        if (selectedPost?.id === updated.id) setSelectedPost((p) => ({ ...p, ...updated }));
    };

    const handleDeleted = (postId) => {
        setPosts((prev) => prev.filter((p) => p.id !== postId));
        setAllPosts((prev) => prev.filter((p) => p.id !== postId));
        setSelectedPost(null);
    };

    // Smart format routing!
    const openSmart = (post) => {
        if (!post) return;
        const url = getMediaUrl(post.mediaUrl);
        const isVideo = post.mediaType === 'video' || post.category === 'video';
        const isAudio = post.mediaType === 'audio' || post.category === 'music';
        const isTweet = post.category === 'blog' && !url;

        if (isAudio && url) {
            const queue = allPosts.filter((p) => (p.mediaType === 'audio' || p.category === 'music') && p.mediaUrl);
            music?.playTrack(post, queue, 'Discover');
        } else if (isVideo) {
            navigate('/reels');
        } else if (isTweet) {
            setDialoguePost(post);
        } else {
            setSelectedPost(post);
        }
    };

    const handleQuickSpark = async (e, post) => {
        e.stopPropagation();
        const prev = { isLiked: post.isLiked, likesCount: post.likesCount || 0 };
        const nextLiked = !post.isLiked;
        handleUpdated({ ...post, isLiked: nextLiked, likesCount: Math.max(0, prev.likesCount + (nextLiked ? 1 : -1)) });
        try {
            const res = await apiFetch(`/posts/${post.id}/like`, { method: 'POST' });
            handleUpdated({ ...post, isLiked: res.liked, likesCount: res.likesCount });
        } catch (err) {
            handleUpdated({ ...post, ...prev });
            toast.error(err.message);
        }
    };

    const handleQuickSave = async (e, post) => {
        e.stopPropagation();
        const prev = post.isSaved;
        handleUpdated({ ...post, isSaved: !prev });
        try {
            const res = await apiFetch(`/posts/${post.id}/save`, { method: 'POST' });
            handleUpdated({ ...post, isSaved: res.saved });
            toast.success(res.saved ? 'Saved to your Vault' : 'Removed from Vault');
        } catch (err) {
            handleUpdated({ ...post, isSaved: prev });
            toast.error(err.message);
        }
    };

    const handleSurpriseMe = () => {
        const pool = allPosts.length ? allPosts : posts;
        if (!pool.length) return;
        const pick = pool[Math.floor(Math.random() * pool.length)];
        toast.info(`Jumping into @${pick.User?.username || 'creator'}'s drop!`);
        openSmart(pick);
    };

    const currentTopic = TOPICS.find((t) => t.key === activeCategory) || TOPICS[0];
    const isBentoMode = activeCategory === 'For You' && !activeTag && visiblePosts.length >= 4;
    const bentoFeatured = isBentoMode ? visiblePosts.slice(0, 6) : [];
    const bentoRest = isBentoMode ? visiblePosts.slice(6) : visiblePosts;

    const renderSmartCard = (post, extraClass = '') => {
        const url = getMediaUrl(post.mediaUrl);
        const isVideo = post.mediaType === 'video' || post.category === 'video';
        const isAudio = post.mediaType === 'audio' || post.category === 'music';
        const isTweet = post.category === 'blog' && !url;
        const isThisPlaying = isAudio && music?.currentTrack?.id === post.id && music?.isPlaying;

        return (
            <article
                key={post.id}
                onClick={() => openSmart(post)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => e.key === 'Enter' && openSmart(post)}
                className={`group relative rounded-[26px] overflow-hidden border-2 border-line bg-surface card-shadow cursor-pointer transition-all hover:-translate-y-1 flex flex-col justify-between ${extraClass}`}
            >
                {isAudio ? (
                    <div className="p-3.5 space-y-2.5 flex-1 min-h-0 flex flex-col">
                        <div className="relative flex-1 min-h-[120px] rounded-2xl overflow-hidden shadow-md">
                            <AlbumCover track={post} showLabel className="w-full h-full" />
                            <span
                                className={`absolute bottom-3 right-3 w-11 h-11 rounded-full bg-[#1db954] text-black flex items-center justify-center shadow-xl transition-all ${
                                    isThisPlaying ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-2 group-hover:opacity-100 group-hover:translate-y-0'
                                }`}
                            >
                                {isThisPlaying ? <FiPause className="w-5 h-5 fill-current" /> : <FiPlay className="w-5 h-5 fill-current ml-0.5" />}
                            </span>
                        </div>
                        <div className="min-w-0">
                            <p className={`font-display font-bold text-sm truncate ${isThisPlaying ? 'text-[#1db954]' : 'text-ink'}`}>
                                {post.songTitle || 'Untitled Track'}
                            </p>
                            <p className="text-xs text-muted truncate mt-0.5">@{post.User?.username} · Play Track</p>
                        </div>
                    </div>
                ) : isTweet ? (
                    <div className="p-5 flex-1 flex flex-col justify-between gap-4 bg-gradient-to-br from-surface via-surface to-[#1d9bf0]/5">
                        <div className="space-y-2.5">
                            <div className="flex items-center justify-between gap-2">
                                <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[#1d9bf0]">
                                    <FiFeather className="w-3.5 h-3.5" /> {(post.caption || '').length > 280 ? 'Blog' : 'Tweet'}
                                </span>
                                <button
                                    type="button"
                                    onClick={(e) => handleQuickSave(e, post)}
                                    aria-label="Bookmark"
                                    className={`p-1.5 rounded-full transition ${post.isSaved ? 'text-[#1d9bf0]' : 'text-muted hover:text-ink'}`}
                                >
                                    <FiBookmark className={`w-4 h-4 ${post.isSaved ? 'fill-current' : ''}`} />
                                </button>
                            </div>
                            <p className="font-display text-base sm:text-lg font-bold text-ink leading-snug whitespace-pre-wrap line-clamp-5">
                                {post.caption}
                            </p>
                        </div>
                        <div className="flex items-center justify-between text-xs font-bold text-muted pt-3 border-t border-line/70">
                            <span className="inline-flex items-center gap-2 min-w-0">
                                <Avatar src={post.User?.profilePic} name={post.User?.username} size="xs" />
                                <span className="truncate">@{post.User?.username}</span>
                            </span>
                            <span className="inline-flex items-center gap-2.5 shrink-0">
                                <button type="button" onClick={(e) => handleQuickSpark(e, post)} className={`inline-flex items-center gap-1 ${post.isLiked ? 'text-accent' : 'hover:text-ink'}`}>
                                    <FiZap className="w-3.5 h-3.5" /> {formatCount(post.likesCount)}
                                </button>
                                <span className="inline-flex items-center gap-1"><FiMessageSquare className="w-3.5 h-3.5" /> {formatCount(post.commentsCount)}</span>
                            </span>
                        </div>
                    </div>
                ) : (
                    <>
                        {url && (
                            <div className="relative flex-1 min-h-[200px] bg-black overflow-hidden">
                                {isVideo ? (
                                    <ReelHoverPreview url={url} className="w-full h-full object-cover" />
                                ) : (
                                    <img
                                        src={url}
                                        alt={post.caption || 'Visual drop'}
                                        loading="lazy"
                                        className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                                    />
                                )}
                                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/15 to-transparent" />

                                {/* Format Badge */}
                                <span className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-black/55 backdrop-blur-sm text-white text-[10px] font-extrabold uppercase tracking-wider inline-flex items-center gap-1">
                                    {isVideo ? <><FiPlay className="w-3 h-3 fill-white" /> Reel · Hover preview</> : <><FiImage className="w-3 h-3" /> Visual</>}
                                </span>

                                {/* Hover Quick Actions */}
                                <div className="absolute top-3 right-3 flex items-center gap-1.5 opacity-90 sm:opacity-0 group-hover:opacity-100 transition">
                                    <button
                                        type="button"
                                        onClick={(e) => handleQuickSpark(e, post)}
                                        aria-label="Spark"
                                        className={`w-8 h-8 rounded-full backdrop-blur-md flex items-center justify-center transition ${
                                            post.isLiked ? 'bg-accent-fill text-white' : 'bg-black/50 text-white hover:bg-accent-fill'
                                        }`}
                                    >
                                        <FiZap className="w-4 h-4" />
                                    </button>
                                    <button
                                        type="button"
                                        onClick={(e) => handleQuickSave(e, post)}
                                        aria-label="Bookmark"
                                        className={`w-8 h-8 rounded-full backdrop-blur-md flex items-center justify-center transition ${
                                            post.isSaved ? 'bg-amber-fill text-[#1b1714]' : 'bg-black/50 text-white hover:bg-white/25'
                                        }`}
                                    >
                                        <FiBookmark className="w-4 h-4" />
                                    </button>
                                </div>

                                {/* Bottom Overlay Meta */}
                                <div className="absolute inset-x-0 bottom-0 p-4 text-white space-y-1.5">
                                    {post.caption && (
                                        <p className="font-display font-bold text-sm sm:text-base leading-snug line-clamp-2 drop-shadow">
                                            {post.caption}
                                        </p>
                                    )}
                                    <div className="flex items-center justify-between text-xs font-bold text-white/85">
                                        <span className="inline-flex items-center gap-2 min-w-0">
                                            <Avatar src={post.User?.profilePic} name={post.User?.username} size="xs" />
                                            <span className="truncate">@{post.User?.username}</span>
                                        </span>
                                        <span className="inline-flex items-center gap-2.5 shrink-0">
                                            <span className="inline-flex items-center gap-1"><FiZap className="w-3 h-3" /> {formatCount(post.likesCount)}</span>
                                            <span className="inline-flex items-center gap-1"><FiMessageSquare className="w-3 h-3" /> {formatCount(post.commentsCount)}</span>
                                        </span>
                                    </div>
                                </div>
                            </div>
                        )}
                    </>
                )}
            </article>
        );
    };

    const liveParty = parties[0] || null;
    const spotlightUrl = getMediaUrl(spotlightPost?.mediaUrl);
    const spotlightIsVideo = spotlightPost?.mediaType === 'video' || spotlightPost?.category === 'video';
    const spotlightIsAudio = spotlightPost?.mediaType === 'audio' || spotlightPost?.category === 'music';

    return (
        <div className={`relative min-h-screen bg-gradient-to-b ${currentTopic.wash} transition-colors duration-500`}>
            <div className="max-w-[1380px] mx-auto px-3 sm:px-6 pt-5 pb-16 space-y-8">
                {/* Editorial Header + Scope Mixer + Search + Surprise Me */}
                <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
                    <div>
                        <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-teal">
                            {getGreeting()}{user?.username ? `, @${user.username}` : ''}
                        </p>
                        <h1 className="font-display text-3xl sm:text-5xl font-black tracking-tight text-ink mt-1">
                            Home
                        </h1>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5">
                        <div className="inline-flex p-1 rounded-full bg-subtle border border-line">
                            {[
                                ['all', 'Everyone'],
                                ['circle', 'Circle'],
                                ['discover', 'New Voices']
                            ].map(([val, label]) => (
                                <button
                                    key={val}
                                    type="button"
                                    onClick={() => setScope(val)}
                                    className={`px-3 py-1 rounded-full text-xs font-extrabold transition ${
                                        scope === val ? 'bg-accent-fill text-white shadow-sm' : 'text-muted hover:text-ink'
                                    }`}
                                >
                                    {label}
                                </button>
                            ))}
                        </div>

                        <div className="relative flex-1 sm:flex-none sm:w-56">
                            <FiSearch className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
                            <input
                                type="text"
                                value={searchQuery}
                                onChange={(e) => {
                                    const val = e.target.value;
                                    setSearchQuery(val);
                                    if (!val.trim()) setPeople([]);
                                }}
                                placeholder="Find creators..."
                                className="w-full h-10 pl-10 pr-8 rounded-full bg-surface border-2 border-line focus:border-teal text-ink placeholder:text-muted text-sm font-medium outline-none transition"
                            />
                            {searchQuery && (
                                <button
                                    type="button"
                                    onClick={() => { setSearchQuery(''); setPeople([]); }}
                                    aria-label="Clear creator search"
                                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted hover:text-ink"
                                >
                                    <FiX className="w-4 h-4" />
                                </button>
                            )}
                        </div>

                        <button
                            type="button"
                            onClick={handleSurpriseMe}
                            className="inline-flex items-center gap-1.5 h-10 px-4 rounded-full bg-accent-fill hover:bg-accent-fill-hover text-white text-xs font-extrabold sticker-shadow active:translate-y-[1px] transition"
                        >
                            <FiShuffle className="w-3.5 h-3.5" /> Surprise Me
                        </button>

                        <div className="inline-flex p-1 rounded-full bg-subtle border border-line">
                            {[
                                ['popular', 'Top'],
                                ['discussed', 'Hot'],
                                ['recent', 'New']
                            ].map(([val, label]) => (
                                <button
                                    key={val}
                                    type="button"
                                    onClick={() => setSort(val)}
                                    className={`px-3 py-1 rounded-full text-xs font-extrabold transition ${
                                        sort === val ? 'bg-surface text-ink shadow-sm' : 'text-muted hover:text-ink'
                                    }`}
                                >
                                    {label}
                                </button>
                            ))}
                        </div>
                    </div>
                </div>

                {/* Live Creator Search Results */}
                {searchQuery.trim() && (
                    <section className="rounded-[26px] bg-surface border-2 border-teal/40 p-4 card-shadow space-y-3">
                        <p className="text-xs font-extrabold uppercase tracking-wider text-teal">
                            {searchingPeople ? 'Searching creators...' : `${people.length} matching creator${people.length === 1 ? '' : 's'}`}
                        </p>
                        {people.length > 0 && (
                            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
                                {people.map((person) => (
                                    <div key={person.id} className="flex items-center gap-3 p-2.5 rounded-2xl bg-subtle/70 border border-line">
                                        <Link to={`/profile/${person.id}`} className="flex items-center gap-2.5 min-w-0 flex-1">
                                            <Avatar src={person.profilePic} name={person.fullname || person.username} size="sm" />
                                            <div className="min-w-0">
                                                <p className="text-sm font-bold text-ink truncate">@{person.username}</p>
                                                <p className="text-xs text-muted truncate">{person.fullname}</p>
                                            </div>
                                        </Link>
                                        <FollowButton userId={person.id} initialFollowing={person.isFollowing} initialPending={person.followRequestPending} />
                                    </div>
                                ))}
                            </div>
                        )}
                    </section>
                )}

                {/* 1. EDITORIAL HERO SPOTLIGHT */}
                {spotlightPost && !activeTag && (
                    <section className="rounded-[32px] overflow-hidden border-2 border-line bg-[#111017] text-white card-shadow grid lg:grid-cols-12 min-h-[290px]">
                        <div className="lg:col-span-7 relative min-h-[230px] bg-black overflow-hidden">
                            {spotlightIsAudio ? (
                                <AlbumCover track={spotlightPost} showLabel className="w-full h-full min-h-[230px]" />
                            ) : spotlightIsVideo && spotlightUrl ? (
                                <ReelHoverPreview url={spotlightUrl} className="w-full h-full object-cover" />
                            ) : spotlightUrl ? (
                                <img src={spotlightUrl} alt={spotlightPost.caption || 'Featured'} className="w-full h-full object-cover" />
                            ) : (
                                <div className="w-full h-full bg-gradient-to-br from-[#1d9bf0] via-[#6d28d9] to-[#111017]" />
                            )}
                            <div className="absolute inset-0 bg-gradient-to-r from-black/15 via-transparent to-[#111017] hidden lg:block" />
                        </div>

                        <div className="lg:col-span-5 p-6 sm:p-8 flex flex-col justify-between gap-5">
                            <div className="space-y-3">
                                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-accent-fill text-white text-[10px] font-extrabold uppercase tracking-[0.18em]">
                                    <FiZap className="w-3 h-3 fill-white" /> Featured Right Now
                                </span>
                                <h2 className="font-display text-2xl sm:text-3xl font-black leading-tight line-clamp-3">
                                    {spotlightPost.songTitle || spotlightPost.caption || 'Spotlight Creation'}
                                </h2>
                                <div className="flex items-center gap-2.5 text-sm text-white/75">
                                    <Avatar src={spotlightPost.User?.profilePic} name={spotlightPost.User?.username} size="xs" />
                                    <span className="font-bold text-white">@{spotlightPost.User?.username}</span>
                                    <span>·</span>
                                    <span>{formatCount(spotlightPost.likesCount)} sparks</span>
                                    <span>·</span>
                                    <span>{formatCount(spotlightPost.commentsCount)} replies</span>
                                </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-2.5">
                                <button
                                    type="button"
                                    onClick={() => openSmart(spotlightPost)}
                                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-white text-[#111017] hover:scale-105 text-sm font-extrabold transition"
                                >
                                    {spotlightIsAudio ? <FiPlay className="w-4 h-4 fill-current" /> : spotlightIsVideo ? <FiPlay className="w-4 h-4 fill-current" /> : <FiArrowRight className="w-4 h-4" />}
                                    {spotlightIsAudio ? 'Play Track' : spotlightIsVideo ? 'Watch in Reels' : spotlightPost.category === 'blog' ? 'Open Thread' : 'View Visual'}
                                </button>
                                {liveParty && (
                                    <Link
                                        to={`/parties/${liveParty.code}`}
                                        className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-white/10 hover:bg-white/20 border border-white/20 text-white text-xs sm:text-sm font-bold transition"
                                    >
                                        <span className="w-2 h-2 rounded-full bg-[#1db954] animate-pulse" />
                                        Join Live Party
                                    </Link>
                                )}
                            </div>
                        </div>
                    </section>
                )}

                {/* 2. LIVE PULSE STRIP ("Happening on Samvaad") */}
                <section className="grid sm:grid-cols-3 gap-3">
                    <Link
                        to={liveParty ? `/parties/${liveParty.code}` : '/parties'}
                        className="group rounded-2xl bg-surface border-2 border-line hover:border-accent/50 p-4 flex items-center gap-3.5 card-shadow transition"
                    >
                        <div className="w-11 h-11 rounded-xl bg-accent-soft text-accent flex items-center justify-center shrink-0">
                            <FiRadio className="w-5 h-5" />
                        </div>
                        <div className="min-w-0 flex-1">
                            <p className="text-[10px] font-extrabold uppercase tracking-wider text-accent flex items-center gap-1.5">
                                <span className="w-2 h-2 rounded-full bg-accent-fill animate-pulse" />
                                {liveParty ? 'Live Watch / Listen Party' : 'Watch & Listen Parties'}
                            </p>
                            <p className="text-sm font-bold text-ink truncate mt-0.5">
                                {liveParty ? liveParty.title : 'Host a synchronized room'}
                            </p>
                        </div>
                    </Link>

                    <button
                        type="button"
                        onClick={() => trendingTags[0] && setActiveTag(trendingTags[0].label)}
                        className="group rounded-2xl bg-surface border-2 border-line hover:border-[#1d9bf0]/50 p-4 flex items-center gap-3.5 text-left card-shadow transition"
                    >
                        <div className="w-11 h-11 rounded-xl bg-[#1d9bf0]/15 text-[#1d9bf0] flex items-center justify-center shrink-0">
                            <FiHash className="w-5 h-5" />
                        </div>
                        <div className="min-w-0 flex-1">
                            <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#1d9bf0]">Trending Tag</p>
                            <p className="text-sm font-bold text-ink truncate mt-0.5">
                                {trendingTags[0] ? `${trendingTags[0].label} · ${trendingTags[0].count} posts` : '#BuildInPublic'}
                            </p>
                        </div>
                    </button>

                    <button
                        type="button"
                        onClick={() => topTrack && openSmart(topTrack)}
                        className="group rounded-2xl bg-surface border-2 border-line hover:border-[#1db954]/60 p-4 flex items-center gap-3.5 text-left card-shadow transition"
                    >
                        {topTrack ? (
                            <AlbumCover track={topTrack} compact className="w-11 h-11 rounded-xl shrink-0" />
                        ) : (
                            <div className="w-11 h-11 rounded-xl bg-[#1db954]/15 text-[#1db954] flex items-center justify-center shrink-0">
                                <FiMusic className="w-5 h-5" />
                            </div>
                        )}
                        <div className="min-w-0 flex-1">
                            <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#15803d] dark:text-[#1db954]">
                                {topTrack && music?.currentTrack?.id === topTrack.id && music?.isPlaying ? 'Now Playing' : 'Track of the Day'}
                            </p>
                            <p className="text-sm font-bold text-ink truncate mt-0.5">
                                {topTrack ? topTrack.songTitle : 'Open Music Studio'}
                            </p>
                        </div>
                    </button>
                </section>

                {/* 3. MOOD, FORMAT & LIVE HASHTAG CHIPS */}
                <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
                    {TOPICS.map((t) => {
                        const Icon = t.icon;
                        const active = !activeTag && activeCategory === t.key;
                        return (
                            <button
                                key={t.key}
                                type="button"
                                onClick={() => { setActiveTag(''); setActiveCategory(t.key); }}
                                className={`shrink-0 inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-extrabold border-2 transition ${
                                    active ? `${t.active} border-transparent sticker-shadow` : 'bg-surface border-line text-ink hover:border-ink/40'
                                }`}
                            >
                                <Icon className="w-3.5 h-3.5" /> {t.label}
                            </button>
                        );
                    })}

                    <span className="h-5 w-px bg-line shrink-0 mx-1" />

                    {trendingTags.map((tag) => {
                        const active = activeTag.toLowerCase() === tag.label.toLowerCase();
                        return (
                            <button
                                key={tag.key}
                                type="button"
                                onClick={() => setActiveTag((prev) => (prev.toLowerCase() === tag.label.toLowerCase() ? '' : tag.label))}
                                className={`shrink-0 px-3.5 py-2 rounded-full text-xs font-bold border transition ${
                                    active
                                        ? 'bg-[#1d9bf0] text-white border-[#1d9bf0]'
                                        : 'bg-surface/90 border-line text-muted hover:text-ink hover:border-[#1d9bf0]/50'
                                }`}
                            >
                                {tag.label}
                            </button>
                        );
                    })}
                </div>

                {error && (
                    <div className="rounded-2xl bg-accent-soft border-2 border-accent/30 px-4 py-3 text-sm font-semibold text-accent flex items-center justify-between">
                        <span>{error}</span>
                        <Button size="sm" variant="outline" onClick={loadPosts}>Retry</Button>
                    </div>
                )}

                {/* 4. TRUE BENTO MAGAZINE MOSAIC */}
                {loading ? (
                    <Spinner label="Curating front page..." />
                ) : visiblePosts.length === 0 && !error ? (
                    <EmptyState
                        icon={<FiCompass />}
                        title={activeTag ? `No drops tagged ${activeTag}` : 'No drops in this vibe yet'}
                        description="Try clearing the hashtag filter or pick another format."
                        actionLabel={activeTag ? 'Clear tag' : undefined}
                        onAction={activeTag ? () => setActiveTag('') : undefined}
                    />
                ) : (
                    <div className="space-y-8">
                        {isBentoMode && (
                            <div className="grid grid-cols-1 md:grid-cols-4 auto-rows-[210px] gap-4">
                                {bentoFeatured.map((post, idx) => {
                                    // Varied editorial showcase proportions
                                    const spanClass =
                                        idx === 0 ? 'md:col-span-2 md:row-span-2'
                                        : idx === 1 ? 'md:col-span-1 md:row-span-2'
                                        : idx === 2 ? 'md:col-span-1 md:row-span-1'
                                        : idx === 3 ? 'md:col-span-1 md:row-span-1'
                                        : 'md:col-span-2 md:row-span-1';
                                    return renderSmartCard(post, spanClass);
                                })}
                            </div>
                        )}

                        {bentoRest.length > 0 && (
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 items-stretch">
                                {bentoRest.map((post) => renderSmartCard(post, 'min-h-[260px]'))}
                            </div>
                        )}
                    </div>
                )}

                {/* 5. RISING CREATORS SPOTLIGHT ROW (with mini 3-work previews) */}
                {creatorsWithWork.length > 0 && (
                    <section className="space-y-4 pt-2">
                        <div className="flex items-end justify-between gap-2">
                            <div>
                                <p className="text-xs font-extrabold uppercase tracking-[0.18em] text-plum">Talent Radar</p>
                                <h2 className="font-display text-2xl font-black text-ink">Rising Creators</h2>
                            </div>
                        </div>

                        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                            {creatorsWithWork.map((creator) => (
                                <div key={creator.id} className="rounded-[26px] bg-surface border-2 border-line p-4 card-shadow flex flex-col justify-between gap-4">
                                    <div className="flex items-center justify-between gap-3">
                                        <Link to={`/profile/${creator.id}`} className="flex items-center gap-3 min-w-0 flex-1">
                                            <Avatar src={creator.profilePic} name={creator.fullname || creator.username} size="md" />
                                            <div className="min-w-0">
                                                <p className="font-display font-bold text-sm text-ink truncate hover:underline">
                                                    {creator.fullname || creator.username}
                                                </p>
                                                <p className="text-xs text-muted truncate">@{creator.username}</p>
                                            </div>
                                        </Link>
                                        <FollowButton userId={creator.id} initialFollowing={creator.isFollowing} initialPending={creator.followRequestPending} />
                                    </div>

                                    {creator.samples.length > 0 ? (
                                        <div className="grid grid-cols-3 gap-2">
                                            {creator.samples.map((s) => {
                                                const u = getMediaUrl(s.mediaUrl);
                                                const isAudio = s.mediaType === 'audio' || s.category === 'music';
                                                const isVid = s.mediaType === 'video' || s.category === 'video';
                                                return (
                                                    <button
                                                        key={s.id}
                                                        type="button"
                                                        onClick={() => openSmart(s)}
                                                        className="aspect-square rounded-xl overflow-hidden bg-subtle border border-line relative"
                                                    >
                                                        {isAudio ? (
                                                            <AlbumCover track={s} compact className="w-full h-full" />
                                                        ) : u && isVid ? (
                                                            <video src={u} muted preload="metadata" className="w-full h-full object-cover" />
                                                        ) : u ? (
                                                            <img src={u} alt="" className="w-full h-full object-cover" />
                                                        ) : (
                                                            <div className="w-full h-full p-2 flex items-center justify-center bg-[#1d9bf0]/10 text-[9px] font-bold text-ink line-clamp-3">
                                                                {s.caption}
                                                            </div>
                                                        )}
                                                    </button>
                                                );
                                            })}
                                        </div>
                                    ) : (
                                        <p className="text-xs text-muted bg-subtle/60 rounded-xl px-3 py-4 text-center">
                                            New creator exploring Samvaad
                                        </p>
                                    )}
                                </div>
                            ))}
                        </div>
                    </section>
                )}

                {/* 6. HIDDEN GEMS · WORTH DISCUSSING */}
                {hiddenGems.length > 0 && (
                    <section className="space-y-4 pt-2">
                        <div>
                            <p className="text-xs font-extrabold uppercase tracking-[0.18em] text-amber">Hidden Gems</p>
                            <h2 className="font-display text-2xl font-black text-ink">Worth discussing right now</h2>
                        </div>
                        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
                            {hiddenGems.map((gem) => renderSmartCard(gem, 'min-h-[240px]'))}
                        </div>
                    </section>
                )}
            </div>

            {selectedPost && (
                <PostDetailModal
                    post={selectedPost}
                    onClose={() => setSelectedPost(null)}
                    onUpdated={handleUpdated}
                    onDeleted={handleDeleted}
                />
            )}

            {dialoguePost && (
                <DialogueDrawer
                    post={dialoguePost}
                    onClose={() => setDialoguePost(null)}
                />
            )}
        </div>
    );
}

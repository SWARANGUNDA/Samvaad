import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
    FiSearch,
    FiZap,
    FiMessageSquare,
    FiPlay,
    FiPause,
    FiMusic,
    FiBookOpen,
    FiCompass,
    FiImage
} from 'react-icons/fi';
import { apiFetch, getMediaUrl, formatCount } from '../config/api';
import { useMusic, getAlbumGradient } from '../context/MusicContext';
import PostDetailModal from '../components/PostDetailModal';
import Avatar from '../components/ui/Avatar';
import FollowButton from '../components/ui/FollowButton';
import Button from '../components/ui/Button';
import { EmptyState, Spinner } from '../components/ui/Feedback';

const TOPICS = [
    { key: 'For You', label: 'All Vibes', desc: 'Everything trending', icon: FiCompass, style: 'bg-ink text-canvas' },
    { key: 'Photos', label: 'Visuals', desc: 'Photography & art', icon: FiImage, style: 'bg-accent-fill text-white' },
    { key: 'Videos', label: 'Cinema', desc: 'Short video reels', icon: FiPlay, style: 'bg-amber-fill text-[#1b1714]' },
    { key: 'Music', label: 'Music', desc: 'Streaming tracks', icon: FiMusic, style: 'bg-[#1db954] text-black' },
    { key: 'Blogs', label: 'Tweets & Blogs', desc: 'Short tweets & blogs', icon: FiBookOpen, style: 'bg-plum-fill text-white' }
];

export default function Explore() {
    const music = useMusic();
    const [activeCategory, setActiveCategory] = useState('For You');
    const [sort, setSort] = useState('popular');
    const [posts, setPosts] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [selectedPost, setSelectedPost] = useState(null);

    const [searchQuery, setSearchQuery] = useState('');
    const [people, setPeople] = useState([]);
    const [searchingPeople, setSearchingPeople] = useState(false);

    const loadPosts = useCallback(async () => {
        setLoading(true);
        setError('');
        try {
            const params = new URLSearchParams({ category: activeCategory, sort, limit: '30' });
            const data = await apiFetch(`/posts?${params.toString()}`);
            setPosts(Array.isArray(data) ? data : []);
        } catch (err) {
            setError(err.message || 'Could not load Discover mosaic');
            setPosts([]);
        } finally {
            setLoading(false);
        }
    }, [activeCategory, sort]);

    useEffect(() => { loadPosts(); }, [loadPosts]);

    useEffect(() => {
        const q = searchQuery.trim();
        if (!q) {
            setPeople([]);
            return;
        }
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

    const handleUpdated = (updated) => {
        setPosts((prev) => prev.map((p) => (p.id === updated.id ? { ...p, ...updated } : p)));
        if (selectedPost?.id === updated.id) setSelectedPost((p) => ({ ...p, ...updated }));
    };

    const handleDeleted = (postId) => {
        setPosts((prev) => prev.filter((p) => p.id !== postId));
        setSelectedPost(null);
    };

    return (
        <div className="max-w-[1380px] mx-auto px-3 sm:px-6 pt-5 pb-12 space-y-7">
            {/* Header + Inline People Search */}
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5">
                <div>
                    <p className="text-xs font-extrabold uppercase tracking-[0.18em] text-teal">Curated Mosaic</p>
                    <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight mt-1">
                        Discover new voices
                    </h1>
                </div>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                    <div className="relative sm:w-72">
                        <FiSearch className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                            type="text"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            placeholder="Find creators by name..."
                            className="w-full pl-10 pr-4 py-2.5 rounded-2xl bg-surface border-2 border-line focus:border-teal text-ink placeholder:text-muted text-sm font-medium outline-none transition"
                        />
                    </div>
                    <div className="inline-flex p-1 rounded-2xl bg-subtle border-2 border-line self-start">
                        {[['popular', 'Most Sparked'], ['recent', 'Freshest']].map(([val, label]) => (
                            <button
                                key={val}
                                type="button"
                                onClick={() => setSort(val)}
                                className={`px-3.5 py-1.5 rounded-xl text-xs font-extrabold transition ${
                                    sort === val ? 'bg-surface text-ink shadow-sm' : 'text-muted hover:text-ink'
                                }`}
                            >
                                {label}
                            </button>
                        ))}
                    </div>
                </div>
            </div>

            {/* Live People Search Results */}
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

            {/* Vibrant Topic Deck Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                {TOPICS.map((t) => {
                    const Icon = t.icon;
                    const active = activeCategory === t.key;
                    return (
                        <button
                            key={t.key}
                            type="button"
                            onClick={() => setActiveCategory(t.key)}
                            className={`rounded-[22px] p-4 text-left transition-all border-2 ${
                                active
                                    ? `${t.style} border-transparent sticker-shadow -translate-y-0.5`
                                    : 'bg-surface border-line text-ink hover:border-ink/40'
                            }`}
                        >
                            <Icon className="w-5 h-5 mb-2" />
                            <p className="font-display font-bold text-sm">{t.label}</p>
                            <p className={`text-[11px] mt-0.5 ${active ? 'opacity-85' : 'text-muted'}`}>{t.desc}</p>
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

            {/* VARIABLE-HEIGHT MAGAZINE MASONRY (Zero IG square grid!) */}
            {loading ? (
                <Spinner label="Curating mosaic..." />
            ) : posts.length === 0 && !error ? (
                <EmptyState
                    icon={<FiCompass />}
                    title="No drops in this vibe yet"
                    description="Try another topic deck or publish the very first piece."
                />
            ) : (
                <div className="columns-1 sm:columns-2 lg:columns-3 xl:columns-4 gap-4 space-y-4">
                    {posts.map((post) => {
                        const url = getMediaUrl(post.mediaUrl);
                        const isVideo = post.mediaType === 'video' || post.category === 'video';
                        const isAudio = post.mediaType === 'audio' || post.category === 'music';
                        const isBlog = post.category === 'blog' && !url;
                        const audioQueue = posts.filter((p) => p.mediaType === 'audio' || p.category === 'music');
                        const isCurrentTrack = isAudio && music?.currentTrack?.id === post.id;
                        const isThisPlaying = isCurrentTrack && music?.isPlaying;

                        const handleOpen = () => {
                            if (isAudio && url) {
                                music?.playTrack(post, audioQueue);
                            } else {
                                setSelectedPost(post);
                            }
                        };

                        return (
                            <article
                                key={post.id}
                                onClick={handleOpen}
                                role="button"
                                tabIndex={0}
                                onKeyDown={(e) => e.key === 'Enter' && handleOpen()}
                                className={`group break-inside-avoid rounded-[26px] overflow-hidden border-2 transition-transform hover:-translate-y-1 card-shadow cursor-pointer ${
                                    isBlog
                                        ? 'bg-surface text-ink border-line hover:border-ink/25 p-4 space-y-3'
                                        : isAudio
                                            ? 'bg-surface text-ink border-line hover:border-[#1db954]/60 p-3.5 space-y-3'
                                            : 'bg-surface border-line'
                                }`}
                            >
                                {isBlog ? (
                                    <>
                                        <div className="flex items-center justify-between gap-2">
                                            <span className="inline-flex items-center gap-2 min-w-0">
                                                <Avatar src={post.User?.profilePic} name={post.User?.username} size="xs" />
                                                <span className="text-xs font-bold text-ink truncate">@{post.User?.username}</span>
                                            </span>
                                            <span className="px-2 py-0.5 rounded-full bg-plum-soft text-plum text-[10px] font-bold shrink-0">
                                                {(post.caption || '').length > 280 ? 'Blog' : 'Tweet'}
                                            </span>
                                        </div>
                                        <p className="text-sm text-ink leading-relaxed whitespace-pre-wrap line-clamp-6">
                                            {post.caption}
                                        </p>
                                    </>
                                ) : isAudio ? (
                                    <>
                                        <div className={`relative aspect-square rounded-2xl bg-gradient-to-br ${getAlbumGradient(post.id)} flex items-center justify-center shadow-md`}>
                                            <FiMusic className="w-12 h-12 text-white/85" />
                                            <span
                                                className={`absolute bottom-3 right-3 w-11 h-11 rounded-full bg-[#1db954] text-black flex items-center justify-center shadow-xl transition-all ${
                                                    isThisPlaying
                                                        ? 'opacity-100 translate-y-0'
                                                        : 'opacity-0 translate-y-2 group-hover:opacity-100 group-hover:translate-y-0'
                                                }`}
                                            >
                                                {isThisPlaying ? <FiPause className="w-5 h-5 fill-current" /> : <FiPlay className="w-5 h-5 fill-current ml-0.5" />}
                                            </span>
                                        </div>
                                        <div className="min-w-0">
                                            <p className={`font-display font-bold text-sm truncate ${isCurrentTrack ? 'text-[#1db954]' : 'text-ink'}`}>
                                                {post.songTitle || 'Untitled Track'}
                                            </p>
                                            <p className="text-xs text-muted truncate mt-0.5">{post.caption || 'Single'}</p>
                                        </div>
                                    </>
                                ) : (
                                    <>
                                        {url && (
                                            <div className="relative bg-black overflow-hidden">
                                                {isVideo ? (
                                                    <>
                                                        <video src={url} muted preload="metadata" className="w-full max-h-80 object-cover" />
                                                        <span className="absolute top-3 right-3 px-2.5 py-1 rounded-full bg-accent-fill text-white text-[10px] font-extrabold uppercase inline-flex items-center gap-1">
                                                            <FiPlay className="w-3 h-3 fill-white" /> Cinema
                                                        </span>
                                                    </>
                                                ) : (
                                                    <img src={url} alt={post.caption || 'Story'} loading="lazy" className="w-full object-cover max-h-96" />
                                                )}
                                            </div>
                                        )}
                                        {post.caption && (
                                            <p className="px-4 pt-3.5 text-sm font-medium text-ink line-clamp-3 leading-snug">
                                                {post.caption}
                                            </p>
                                        )}
                                    </>
                                )}

                                <div className={`flex items-center justify-between gap-2 text-xs font-bold ${isAudio ? 'pt-2 border-t border-line/70 text-muted' : isBlog ? 'pt-2 border-t border-line/70 text-muted' : 'px-4 py-3 mt-1'}`}>
                                    <span className="inline-flex items-center gap-2 min-w-0">
                                        <Avatar src={post.User?.profilePic} name={post.User?.username} size="xs" />
                                        <span className="truncate">@{post.User?.username}</span>
                                    </span>
                                    <span className="inline-flex items-center gap-2.5 shrink-0 opacity-80">
                                        {isAudio ? (
                                            <button
                                                type="button"
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    setSelectedPost(post);
                                                }}
                                                title="Track details & notes"
                                                className="inline-flex items-center gap-1 hover:text-ink transition"
                                            >
                                                <FiMessageSquare className="w-3.5 h-3.5" /> {formatCount(post.commentsCount)}
                                            </button>
                                        ) : (
                                            <>
                                                <span className="inline-flex items-center gap-1"><FiZap className="w-3 h-3" /> {formatCount(post.likesCount)}</span>
                                                <span className="inline-flex items-center gap-1"><FiMessageSquare className="w-3 h-3" /> {formatCount(post.commentsCount)}</span>
                                            </>
                                        )}
                                    </span>
                                </div>
                            </article>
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

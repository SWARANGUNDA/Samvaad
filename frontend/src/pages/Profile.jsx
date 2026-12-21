import { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import {
    FiSettings,
    FiMessageSquare,
    FiLock,
    FiZap,
    FiStar,
    FiMusic,
    FiPlay,
    FiGrid
} from 'react-icons/fi';
import { apiFetch, getMediaUrl, formatCount } from '../config/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import Avatar from '../components/ui/Avatar';
import Button from '../components/ui/Button';
import FollowButton from '../components/ui/FollowButton';
import Modal from '../components/ui/Modal';
import PostDetailModal from '../components/PostDetailModal';
import { Spinner, EmptyState } from '../components/ui/Feedback';

const BANNERS = [
    'from-[#d93e1b] via-[#ea580c] to-[#f59e0b]',
    'from-[#00726f] via-[#0f766e] to-[#6d28d9]',
    'from-[#6d28d9] via-[#9333ea] to-[#d93e1b]',
    'from-[#1e1829] via-[#5b21b6] to-[#00726f]'
];

function ConnectionsModal({ userId, type, onClose }) {
    const [users, setUsers] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    useEffect(() => {
        let active = true;
        apiFetch(`/users/${userId}/${type}`)
            .then((data) => { if (active) setUsers(Array.isArray(data) ? data : []); })
            .catch((err) => { if (active) setError(err.message || 'Could not load list'); })
            .finally(() => { if (active) setLoading(false); });
        return () => { active = false; };
    }, [userId, type]);

    return (
        <Modal open onClose={onClose} title={type === 'followers' ? 'Circle' : 'Following'} maxWidth="max-w-sm">
            {loading ? <Spinner size="sm" /> : error ? (
                <p className="text-sm text-danger text-center py-6">{error}</p>
            ) : users.length === 0 ? (
                <p className="text-sm text-muted text-center py-6">Nobody here yet.</p>
            ) : (
                <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
                    {users.map((person) => (
                        <div key={person.id} className="flex items-center gap-3">
                            <Link to={`/profile/${person.id}`} onClick={onClose} className="flex items-center gap-2.5 min-w-0 flex-1">
                                <Avatar src={person.profilePic} name={person.fullname || person.username} size="sm" />
                                <div className="min-w-0">
                                    <p className="text-sm font-bold text-ink truncate">@{person.username}</p>
                                    {person.fullname && <p className="text-xs text-muted truncate">{person.fullname}</p>}
                                </div>
                            </Link>
                            {!person.isCurrentUser && (
                                <FollowButton userId={person.id} initialFollowing={person.isFollowing} initialPending={person.followRequestPending} />
                            )}
                        </div>
                    ))}
                </div>
            )}
        </Modal>
    );
}

export default function Profile() {
    const { userId } = useParams();
    const { user: currentUser } = useAuth();
    const navigate = useNavigate();
    const toast = useToast();

    const targetId = userId ? Number(userId) : currentUser?.id;
    const isOwn = !userId || Number(userId) === currentUser?.id;

    const [profile, setProfile] = useState(null);
    const [posts, setPosts] = useState([]);
    const [savedPosts, setSavedPosts] = useState([]);
    const [tab, setTab] = useState('all');
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [selectedPost, setSelectedPost] = useState(null);
    const [connectionsType, setConnectionsType] = useState(null);

    const loadProfile = useCallback(async () => {
        if (!targetId) return;
        setLoading(true);
        setError('');
        try {
            const [profileData, postsData] = await Promise.all([
                apiFetch(`/users/${targetId}`),
                apiFetch(`/posts/user/${targetId}`)
            ]);
            setProfile(profileData);
            setPosts(Array.isArray(postsData) ? postsData : []);
            if (isOwn) {
                const saved = await apiFetch('/history/saved').catch(() => []);
                setSavedPosts(Array.isArray(saved) ? saved : []);
            }
        } catch (err) {
            setError(err.message || 'Studio unavailable');
            setProfile(null);
        } finally {
            setLoading(false);
        }
    }, [targetId, isOwn]);

    useEffect(() => {
        setTab('all');
        loadProfile();
    }, [loadProfile]);

    const handleStartChat = async () => {
        try {
            const res = await apiFetch('/messages/conversations', { method: 'POST', body: { targetUserId: profile.id } });
            navigate(`/messages?conversationId=${res.conversationId}`);
        } catch (err) {
            toast.error(err.message);
        }
    };

    const handlePostUpdated = (updated) => {
        setPosts((prev) => prev.map((p) => (p.id === updated.id ? { ...p, ...updated } : p)));
        setSavedPosts((prev) => updated.isSaved === false ? prev.filter((p) => p.id !== updated.id) : prev.map((p) => (p.id === updated.id ? { ...p, ...updated } : p)));
    };

    const handlePostDeleted = (postId) => {
        setPosts((prev) => prev.filter((p) => p.id !== postId));
        setSavedPosts((prev) => prev.filter((p) => p.id !== postId));
        setProfile((p) => (p ? { ...p, postsCount: Math.max(0, (p.postsCount || 1) - 1) } : p));
    };

    if (loading) return <div className="py-20"><Spinner size="lg" label="Opening studio..." /></div>;
    if (error || !profile) {
        return (
            <div className="max-w-lg mx-auto px-4 py-16">
                <EmptyState icon={<FiGrid />} title="Studio unavailable" description={error || 'This creator does not exist.'} actionLabel="Back to Lounge" onAction={() => navigate('/')} />
            </div>
        );
    }

    const banner = BANNERS[profile.id % BANNERS.length];
    const isPrivateLocked = profile.isPrivate && !isOwn && !profile.isFollowing;

    const filterTabs = [
        ['all', 'All Works'],
        ['post', 'Visuals'],
        ['video', 'Cinema'],
        ['music', 'Tracks'],
        ['blog', 'Tweets & Blogs'],
        ...(isOwn ? [['vault', 'Vault']] : [])
    ];

    const displayed = tab === 'vault'
        ? savedPosts
        : tab === 'all'
            ? posts
            : posts.filter((p) => p.category === tab);

    return (
        <div className="max-w-5xl mx-auto px-3 sm:px-6 pt-5 pb-12 space-y-6">
            {/* CREATOR STUDIO BANNER CARD — Zero IG circle-grid clone */}
            <section className="rounded-[32px] bg-surface border-2 border-line overflow-hidden card-shadow">
                <div className={`h-32 sm:h-40 bg-gradient-to-r ${banner} relative`}>
                    <div className="absolute inset-0 opacity-20" style={{ backgroundImage: 'radial-gradient(white 1.5px, transparent 1.5px)', backgroundSize: '18px 18px' }} />
                    {profile.isPrivate && (
                        <span className="absolute top-4 right-4 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-black/30 text-white text-xs font-bold backdrop-blur-sm">
                            <FiLock className="w-3.5 h-3.5" /> Private Studio
                        </span>
                    )}
                </div>

                <div className="px-6 sm:px-8 pb-7">
                    <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 -mt-12 sm:-mt-14 relative z-10">
                        <div className="flex flex-col sm:flex-row sm:items-end gap-4">
                            <Avatar
                                src={profile.profilePic}
                                name={profile.fullname || profile.username}
                                size="2xl"
                                className="ring-4 ring-surface shadow-lg"
                            />
                            <div className="pb-1">
                                <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-ink">
                                    {profile.fullname || profile.username}
                                </h1>
                                <p className="text-sm font-semibold text-teal">@{profile.username}</p>
                            </div>
                        </div>

                        <div className="flex items-center gap-2.5 pb-1">
                            {isOwn ? (
                                <Link to="/settings">
                                    <Button variant="outline" size="sm">
                                        <FiSettings className="w-4 h-4" /> Customize Studio
                                    </Button>
                                </Link>
                            ) : (
                                <>
                                    <FollowButton
                                        userId={profile.id}
                                        initialFollowing={profile.isFollowing}
                                        initialPending={profile.followRequestPending}
                                        size="md"
                                        onChange={(res) => {
                                            setProfile((p) => ({
                                                ...p,
                                                isFollowing: res.isFollowing,
                                                followRequestPending: res.followRequestPending,
                                                followersCount: res.followersCount ?? p.followersCount
                                            }));
                                            if (res.isFollowing) loadProfile();
                                        }}
                                    />
                                    <Button variant="teal" size="md" onClick={handleStartChat}>
                                        <FiMessageSquare className="w-4 h-4" /> Message
                                    </Button>
                                </>
                            )}
                        </div>
                    </div>

                    {profile.bio && (
                        <p className="mt-5 text-sm sm:text-base text-ink leading-relaxed max-w-2xl whitespace-pre-wrap">
                            {profile.bio}
                        </p>
                    )}

                    {/* Tactile Stat Chips */}
                    <div className="mt-5 flex flex-wrap gap-2.5">
                        <div className="px-4 py-2 rounded-2xl bg-accent-soft border border-accent/20">
                            <span className="font-display font-bold text-base text-accent">{formatCount(profile.postsCount ?? posts.length)}</span>
                            <span className="ml-1.5 text-xs font-bold text-ink/75 uppercase tracking-wider">Works</span>
                        </div>
                        <button
                            type="button"
                            disabled={isPrivateLocked}
                            onClick={() => setConnectionsType('followers')}
                            className="px-4 py-2 rounded-2xl bg-teal-soft border border-teal/20 hover:opacity-85 transition disabled:cursor-default"
                        >
                            <span className="font-display font-bold text-base text-teal">{formatCount(profile.followersCount)}</span>
                            <span className="ml-1.5 text-xs font-bold text-ink/75 uppercase tracking-wider">Circle</span>
                        </button>
                        <button
                            type="button"
                            disabled={isPrivateLocked}
                            onClick={() => setConnectionsType('following')}
                            className="px-4 py-2 rounded-2xl bg-plum-soft border border-plum/20 hover:opacity-85 transition disabled:cursor-default"
                        >
                            <span className="font-display font-bold text-base text-plum">{formatCount(profile.followingCount)}</span>
                            <span className="ml-1.5 text-xs font-bold text-ink/75 uppercase tracking-wider">Following</span>
                        </button>
                    </div>
                </div>
            </section>

            {/* Filter Pills */}
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
                {filterTabs.map(([key, label]) => (
                    <button
                        key={key}
                        type="button"
                        onClick={() => setTab(key)}
                        className={`shrink-0 px-4 py-2 rounded-full text-xs font-extrabold border-2 transition ${
                            tab === key
                                ? 'bg-ink text-canvas border-ink sticker-shadow'
                                : 'bg-surface text-muted border-line hover:text-ink'
                        }`}
                    >
                        {key === 'vault' && <FiStar className="inline w-3.5 h-3.5 mr-1 -mt-0.5 text-amber" />}
                        {label}
                    </button>
                ))}
            </div>

            {isPrivateLocked ? (
                <EmptyState icon={<FiLock />} title="Private Creator Studio" description="Send a follow request to unlock their works." />
            ) : displayed.length === 0 ? (
                <EmptyState
                    icon={tab === 'vault' ? <FiStar /> : <FiGrid />}
                    title={tab === 'vault' ? 'Your Vault is empty' : 'Nothing in this shelf yet'}
                    description={tab === 'vault' ? 'Star any drop in the lounge to keep it in your Vault.' : isOwn ? 'Drop your first creation to light up your studio.' : 'Check back later for new work.'}
                    actionLabel={isOwn && tab !== 'vault' ? 'Create Drop' : undefined}
                    onAction={isOwn && tab !== 'vault' ? () => navigate('/create') : undefined}
                />
            ) : (
                <div className="columns-1 sm:columns-2 lg:columns-3 gap-4 space-y-4">
                    {displayed.map((post) => {
                        const url = getMediaUrl(post.mediaUrl);
                        const isVideo = post.mediaType === 'video' || post.category === 'video';
                        const isAudio = post.mediaType === 'audio' || post.category === 'music';
                        const isBlog = post.category === 'blog' && !url;

                        return (
                            <button
                                key={post.id}
                                type="button"
                                onClick={() => setSelectedPost(post)}
                                className={`break-inside-avoid w-full rounded-[26px] overflow-hidden border-2 text-left card-shadow transition hover:-translate-y-1 ${
                                    isBlog ? 'bg-surface text-ink border-line p-5' : isAudio ? 'bg-vinyl text-white border-vinyl-border p-5' : 'bg-surface border-line text-ink'
                                }`}
                            >
                                {isBlog ? (
                                    <div className="space-y-2.5">
                                        <div className="flex items-center justify-between">
                                            <span className="text-xs font-bold text-muted">@{profile.username}</span>
                                            <span className="px-2 py-0.5 rounded-full bg-plum-soft text-plum text-[10px] font-bold">
                                                {(post.caption || '').length > 280 ? 'Blog' : 'Tweet'}
                                            </span>
                                        </div>
                                        <p className="text-sm text-ink leading-relaxed line-clamp-6 whitespace-pre-wrap">{post.caption}</p>
                                    </div>
                                ) : isAudio ? (
                                    <div className="flex items-center gap-3">
                                        <FiMusic className="w-8 h-8 text-[#fbbf24] shrink-0" />
                                        <div className="min-w-0">
                                            <p className="font-display font-bold text-sm truncate">{post.songTitle || 'Audio Track'}</p>
                                            <p className="text-xs text-white/60 truncate">{post.caption}</p>
                                        </div>
                                    </div>
                                ) : (
                                    <>
                                        {url && (
                                            <div className="relative bg-black">
                                                {isVideo ? (
                                                    <>
                                                        <video src={url} muted preload="metadata" className="w-full max-h-72 object-cover" />
                                                        <span className="absolute top-3 right-3 w-8 h-8 rounded-xl bg-accent-fill text-white flex items-center justify-center">
                                                            <FiPlay className="w-4 h-4 fill-white ml-0.5" />
                                                        </span>
                                                    </>
                                                ) : (
                                                    <img src={url} alt={post.caption || ''} loading="lazy" className="w-full max-h-80 object-cover" />
                                                )}
                                            </div>
                                        )}
                                        {post.caption && <p className="px-4 pt-3 text-sm font-medium text-ink line-clamp-2">{post.caption}</p>}
                                    </>
                                )}
                                <div className={`flex items-center gap-3 text-xs font-bold ${isAudio ? 'mt-4 pt-3 border-t border-white/15 opacity-80' : isBlog ? 'mt-3 pt-2.5 border-t border-line/70 text-muted' : 'px-4 py-3 opacity-80'}`}>
                                    <span className="inline-flex items-center gap-1"><FiZap className="w-3.5 h-3.5" /> {formatCount(post.likesCount)}</span>
                                    <span className="inline-flex items-center gap-1"><FiMessageSquare className="w-3.5 h-3.5" /> {formatCount(post.commentsCount)}</span>
                                </div>
                            </button>
                        );
                    })}
                </div>
            )}

            {selectedPost && (
                <PostDetailModal post={selectedPost} onClose={() => setSelectedPost(null)} onUpdated={handlePostUpdated} onDeleted={handlePostDeleted} />
            )}
            {connectionsType && (
                <ConnectionsModal userId={profile.id} type={connectionsType} onClose={() => setConnectionsType(null)} />
            )}
        </div>
    );
}

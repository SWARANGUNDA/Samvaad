import { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import {
    FiGrid,
    FiBookmark,
    FiSettings,
    FiMessageCircle,
    FiLock,
    FiHeart,
    FiPlay,
    FiMusic,
    FiFileText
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
        <Modal
            open
            onClose={onClose}
            title={type === 'followers' ? 'Followers' : 'Following'}
            maxWidth="max-w-sm"
        >
            {loading ? (
                <Spinner size="sm" />
            ) : error ? (
                <p className="text-sm text-danger text-center py-6">{error}</p>
            ) : users.length === 0 ? (
                <p className="text-sm text-muted text-center py-6">No users here yet.</p>
            ) : (
                <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
                    {users.map((person) => (
                        <div key={person.id} className="flex items-center gap-3">
                            <Link
                                to={`/profile/${person.id}`}
                                onClick={onClose}
                                className="flex items-center gap-2.5 min-w-0 flex-1"
                            >
                                <Avatar src={person.profilePic} name={person.fullname || person.username} size="sm" />
                                <div className="min-w-0">
                                    <p className="text-sm font-semibold text-ink truncate">@{person.username}</p>
                                    {person.fullname && <p className="text-xs text-muted truncate">{person.fullname}</p>}
                                </div>
                            </Link>
                            {!person.isCurrentUser && (
                                <FollowButton
                                    userId={person.id}
                                    initialFollowing={person.isFollowing}
                                    initialPending={person.followRequestPending}
                                />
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
    const [tab, setTab] = useState('posts');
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
            setError(err.message || 'User profile could not be loaded');
            setProfile(null);
        } finally {
            setLoading(false);
        }
    }, [targetId, isOwn]);

    useEffect(() => {
        setTab('posts');
        loadProfile();
    }, [loadProfile]);

    const handleStartChat = async () => {
        if (!profile) return;
        try {
            const res = await apiFetch('/messages/conversations', {
                method: 'POST',
                body: { targetUserId: profile.id }
            });
            navigate(`/messages?conversationId=${res.conversationId}`);
        } catch (err) {
            toast.error(err.message || 'Could not start conversation');
        }
    };

    const handlePostUpdated = (updated) => {
        setPosts((prev) => prev.map((p) => (p.id === updated.id ? { ...p, ...updated } : p)));
        setSavedPosts((prev) =>
            updated.isSaved === false
                ? prev.filter((p) => p.id !== updated.id)
                : prev.map((p) => (p.id === updated.id ? { ...p, ...updated } : p))
        );
    };

    const handlePostDeleted = (postId) => {
        setPosts((prev) => prev.filter((p) => p.id !== postId));
        setSavedPosts((prev) => prev.filter((p) => p.id !== postId));
        setProfile((p) => (p ? { ...p, postsCount: Math.max(0, (p.postsCount || 1) - 1) } : p));
    };

    if (loading) {
        return <div className="py-16"><Spinner size="lg" label="Loading profile..." /></div>;
    }

    if (error || !profile) {
        return (
            <div className="max-w-lg mx-auto px-4 py-16">
                <EmptyState
                    icon={<FiGrid />}
                    title="Profile unavailable"
                    description={error || 'This account does not exist.'}
                    actionLabel="Back to Feed"
                    onAction={() => navigate('/')}
                />
            </div>
        );
    }

    const isPrivateLocked = profile.isPrivate && !isOwn && !profile.isFollowing;
    const gridPosts = tab === 'saved' ? savedPosts : posts;

    return (
        <div className="max-w-4xl mx-auto px-4 sm:px-6 pt-6 pb-12 space-y-6">
            {/* Profile Hero Card */}
            <section className="rounded-3xl bg-surface border border-line p-6 sm:p-8 card-shadow">
                <div className="flex flex-col sm:flex-row items-center sm:items-start gap-6">
                    <Avatar
                        src={profile.profilePic}
                        name={profile.fullname || profile.username}
                        size="2xl"
                    />

                    <div className="flex-1 min-w-0 text-center sm:text-left space-y-3">
                        <div className="flex flex-col sm:flex-row sm:items-center gap-3 flex-wrap">
                            <div className="min-w-0">
                                <h1 className="font-display text-2xl font-bold tracking-tight flex items-center justify-center sm:justify-start gap-2">
                                    {profile.fullname || profile.username}
                                    {profile.isPrivate && <FiLock className="w-4 h-4 text-muted" title="Private account" />}
                                </h1>
                                <p className="text-sm text-muted">@{profile.username}</p>
                            </div>

                            <div className="flex items-center justify-center sm:justify-start gap-2 sm:ml-auto">
                                {isOwn ? (
                                    <Link to="/settings">
                                        <Button variant="secondary" size="sm">
                                            <FiSettings className="w-4 h-4" /> Edit Profile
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
                                        <Button variant="outline" size="md" onClick={handleStartChat}>
                                            <FiMessageCircle className="w-4 h-4" /> Message
                                        </Button>
                                    </>
                                )}
                            </div>
                        </div>

                        {profile.bio && (
                            <p className="text-sm text-ink leading-relaxed max-w-xl whitespace-pre-wrap">
                                {profile.bio}
                            </p>
                        )}

                        {/* Stats */}
                        <div className="flex items-center justify-center sm:justify-start gap-6 pt-1">
                            <div>
                                <span className="text-base font-bold text-ink">{formatCount(profile.postsCount ?? posts.length)}</span>
                                <span className="ml-1.5 text-sm text-muted">Posts</span>
                            </div>
                            <button
                                type="button"
                                disabled={isPrivateLocked}
                                onClick={() => setConnectionsType('followers')}
                                className="hover:text-accent transition disabled:cursor-default"
                            >
                                <span className="text-base font-bold text-ink">{formatCount(profile.followersCount)}</span>
                                <span className="ml-1.5 text-sm text-muted">Followers</span>
                            </button>
                            <button
                                type="button"
                                disabled={isPrivateLocked}
                                onClick={() => setConnectionsType('following')}
                                className="hover:text-accent transition disabled:cursor-default"
                            >
                                <span className="text-base font-bold text-ink">{formatCount(profile.followingCount)}</span>
                                <span className="ml-1.5 text-sm text-muted">Following</span>
                            </button>
                        </div>
                    </div>
                </div>
            </section>

            {/* Tabs */}
            <div className="flex items-center justify-center gap-2 border-b border-line pb-2">
                <button
                    type="button"
                    onClick={() => setTab('posts')}
                    className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition ${
                        tab === 'posts' ? 'bg-accent-soft text-accent' : 'text-muted hover:text-ink hover:bg-subtle'
                    }`}
                >
                    <FiGrid className="w-4 h-4" /> Posts
                </button>
                {isOwn && (
                    <button
                        type="button"
                        onClick={() => setTab('saved')}
                        className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition ${
                            tab === 'saved' ? 'bg-accent-soft text-accent' : 'text-muted hover:text-ink hover:bg-subtle'
                        }`}
                    >
                        <FiBookmark className="w-4 h-4" /> Saved
                    </button>
                )}
            </div>

            {/* Grid */}
            {isPrivateLocked ? (
                <EmptyState
                    icon={<FiLock />}
                    title="This account is private"
                    description="Send a follow request to see their posts, reels, and stories."
                />
            ) : gridPosts.length === 0 ? (
                <EmptyState
                    icon={tab === 'saved' ? <FiBookmark /> : <FiGrid />}
                    title={tab === 'saved' ? 'No saved posts yet' : 'No posts yet'}
                    description={
                        tab === 'saved'
                            ? 'Bookmark posts from the feed or explore page to revisit them here.'
                            : isOwn
                                ? 'Share your first photo, reel, music track, or blog!'
                                : `@${profile.username} has not shared any posts yet.`
                    }
                    actionLabel={isOwn && tab === 'posts' ? 'Create Post' : undefined}
                    onAction={isOwn && tab === 'posts' ? () => navigate('/create') : undefined}
                />
            ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-4">
                    {gridPosts.map((post) => {
                        const url = getMediaUrl(post.mediaUrl);
                        const isVideo = post.mediaType === 'video' || post.category === 'video';
                        const isAudio = post.mediaType === 'audio' || post.category === 'music';
                        const isBlog = post.category === 'blog' && !url;

                        return (
                            <button
                                key={post.id}
                                type="button"
                                onClick={() => setSelectedPost(post)}
                                className="group relative aspect-square rounded-2xl overflow-hidden bg-surface border border-line text-left card-shadow"
                            >
                                {isBlog ? (
                                    <div className="w-full h-full p-4 bg-gradient-to-br from-accent-soft via-subtle to-rose-soft/60 flex flex-col justify-between">
                                        <FiFileText className="w-5 h-5 text-accent" />
                                        <p className="text-xs sm:text-sm text-ink line-clamp-5">{post.caption}</p>
                                    </div>
                                ) : isAudio ? (
                                    <div className="w-full h-full p-4 bg-gradient-to-br from-indigo-500/15 to-rose-500/15 flex flex-col items-center justify-center gap-2 text-center">
                                        <FiMusic className="w-8 h-8 text-accent" />
                                        <p className="text-xs font-bold text-ink line-clamp-2">{post.songTitle || 'Audio'}</p>
                                    </div>
                                ) : isVideo && url ? (
                                    <>
                                        <video src={url} muted preload="metadata" className="w-full h-full object-cover" />
                                        <span className="absolute top-2.5 right-2.5 w-7 h-7 rounded-full bg-black/60 text-white flex items-center justify-center">
                                            <FiPlay className="w-3.5 h-3.5 fill-white ml-0.5" />
                                        </span>
                                    </>
                                ) : url ? (
                                    <img src={url} alt={post.caption || 'Post'} loading="lazy" className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
                                ) : null}

                                <div className="absolute inset-0 bg-black/45 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-4 text-white text-sm font-bold">
                                    <span className="inline-flex items-center gap-1">
                                        <FiHeart className="w-4 h-4 fill-white" /> {formatCount(post.likesCount)}
                                    </span>
                                    <span className="inline-flex items-center gap-1">
                                        <FiMessageCircle className="w-4 h-4 fill-white" /> {formatCount(post.commentsCount)}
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
                    onUpdated={handlePostUpdated}
                    onDeleted={handlePostDeleted}
                />
            )}

            {connectionsType && (
                <ConnectionsModal
                    userId={profile.id}
                    type={connectionsType}
                    onClose={() => setConnectionsType(null)}
                />
            )}
        </div>
    );
}

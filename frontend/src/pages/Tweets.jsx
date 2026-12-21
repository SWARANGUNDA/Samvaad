import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
    FiHome,
    FiHash,
    FiBell,
    FiMail,
    FiBookmark,
    FiUser,
    FiFeather,
    FiSearch,
    FiImage,
    FiX,
    FiCpu
} from 'react-icons/fi';
import { apiFetch } from '../config/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import TweetRow from '../components/TweetRow';
import DialogueDrawer from '../components/DialogueDrawer';
import ShareModal from '../components/ShareModal';
import Avatar from '../components/ui/Avatar';
import FollowButton from '../components/ui/FollowButton';
import { Spinner, EmptyState } from '../components/ui/Feedback';

const TWEET_LIMIT = 280;

function CharRing({ count }) {
    const ratio = Math.min(1, count / TWEET_LIMIT);
    const radius = 10;
    const circ = 2 * Math.PI * radius;
    const dashOffset = circ * (1 - ratio);
    const isBlog = count > TWEET_LIMIT;
    const color = isBlog ? '#1d9bf0' : count >= 260 ? '#f59e0b' : '#1d9bf0';

    return (
        <div className="flex items-center gap-2">
            {isBlog ? (
                <span className="px-2 py-0.5 rounded-full bg-[#1d9bf0]/15 text-[#1d9bf0] text-[11px] font-bold">
                    Blog · {count} chars
                </span>
            ) : (
                <svg className="w-6 h-6 -rotate-90" viewBox="0 0 24 24" aria-label={`${count} of ${TWEET_LIMIT} characters`}>
                    <circle cx="12" cy="12" r={radius} fill="none" stroke="currentColor" strokeWidth="2.5" className="text-line dark:text-[#2f3336]" />
                    <circle
                        cx="12"
                        cy="12"
                        r={radius}
                        fill="none"
                        stroke={color}
                        strokeWidth="2.5"
                        strokeDasharray={circ}
                        strokeDashoffset={dashOffset}
                        strokeLinecap="round"
                    />
                </svg>
            )}
        </div>
    );
}

export default function Tweets() {
    const { user } = useAuth();
    const toast = useToast();
    const navigate = useNavigate();

    const [navTab, setNavTab] = useState('home'); // 'home' | 'explore' | 'bookmarks' | 'mine'
    const [feedTab, setFeedTab] = useState('all'); // 'all' (For you) | 'circle' (Following)
    const [posts, setPosts] = useState([]);
    const [savedPosts, setSavedPosts] = useState([]);
    const [suggestions, setSuggestions] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    // Search / hashtag filter
    const [searchQuery, setSearchQuery] = useState('');

    // Inline Composer
    const [draft, setDraft] = useState('');
    const [imageFile, setImageFile] = useState(null);
    const [imagePreview, setImagePreview] = useState('');
    const [posting, setPosting] = useState(false);
    const composerRef = useRef(null);
    const fileRef = useRef(null);

    // Drawers / Modals
    const [replyPost, setReplyPost] = useState(null);
    const [repostTarget, setRepostTarget] = useState(null);

    const loadTimeline = useCallback(async () => {
        setLoading(true);
        setError('');
        try {
            const params = new URLSearchParams({
                category: 'Blogs',
                sort: navTab === 'explore' ? 'popular' : 'recent',
                scope: navTab === 'home' && feedTab === 'circle' ? 'circle' : 'all',
                limit: '50'
            });
            const [feedData, savedData] = await Promise.all([
                apiFetch(`/posts?${params.toString()}`),
                navTab === 'bookmarks' ? apiFetch('/history/saved').catch(() => []) : Promise.resolve(null)
            ]);
            setPosts(Array.isArray(feedData) ? feedData : []);
            if (Array.isArray(savedData)) {
                setSavedPosts(savedData.filter((p) => p.category === 'blog'));
            }
        } catch (err) {
            setError(err.message || 'Could not load timeline');
        } finally {
            setLoading(false);
        }
    }, [navTab, feedTab]);

    useEffect(() => { loadTimeline(); }, [loadTimeline]);

    useEffect(() => {
        apiFetch('/users/suggested')
            .then((res) => setSuggestions(Array.isArray(res) ? res.slice(0, 4) : []))
            .catch(() => setSuggestions([]));
    }, []);

    useEffect(() => {
        if (!imageFile) {
            setImagePreview('');
            return;
        }
        const url = URL.createObjectURL(imageFile);
        setImagePreview(url);
        return () => URL.revokeObjectURL(url);
    }, [imageFile]);

    // Dynamically compute live Trending Hashtags from actual tweets/blogs in PostgreSQL
    const trendingTags = useMemo(() => {
        const counts = new Map();
        for (const p of posts) {
            const matches = (p.caption || '').match(/#[a-zA-Z0-9_]+/g) || [];
            const unique = new Set(matches.map((m) => m.toLowerCase()));
            for (const tag of unique) {
                const orig = matches.find((m) => m.toLowerCase() === tag) || tag;
                const entry = counts.get(tag);
                if (entry) entry.count += 1;
                else counts.set(tag, { tag: orig, count: 1 });
            }
        }
        return [...counts.values()].sort((a, b) => b.count - a.count).slice(0, 6);
    }, [posts]);

    const displayedPosts = useMemo(() => {
        let base = navTab === 'bookmarks'
            ? savedPosts
            : navTab === 'mine'
                ? posts.filter((p) => p.userId === user?.id || p.User?.id === user?.id)
                : posts;

        const q = searchQuery.trim().toLowerCase();
        if (q) {
            base = base.filter((p) =>
                `${p.caption || ''} ${p.User?.username || ''} ${p.User?.fullname || ''}`
                    .toLowerCase()
                    .includes(q)
            );
        }
        return base;
    }, [navTab, posts, savedPosts, user?.id, searchQuery]);

    const handleSubmitPost = async (e) => {
        e.preventDefault();
        if (!draft.trim() && !imageFile) return;
        setPosting(true);
        try {
            const form = new FormData();
            form.append('category', 'blog');
            form.append('caption', draft.trim());
            if (imageFile) form.append('media', imageFile);

            const created = await apiFetch('/posts', {
                method: 'POST',
                body: form
            });
            setPosts((prev) => [created, ...prev]);
            setDraft('');
            setImageFile(null);
            toast.success(draft.trim().length > TWEET_LIMIT ? 'Blog published!' : 'Tweet posted!');
        } catch (err) {
            toast.error(err.message || 'Could not publish post');
        } finally {
            setPosting(false);
        }
    };

    const handleUpdated = (updated) => {
        setPosts((prev) => prev.map((p) => (p.id === updated.id ? { ...p, ...updated } : p)));
        setSavedPosts((prev) => updated.isSaved === false
            ? prev.filter((p) => p.id !== updated.id)
            : prev.map((p) => (p.id === updated.id ? { ...p, ...updated } : p)));
    };

    const handleDeleted = (postId) => {
        setPosts((prev) => prev.filter((p) => p.id !== postId));
        setSavedPosts((prev) => prev.filter((p) => p.id !== postId));
    };

    const leftItems = [
        { key: 'home', label: 'Home', icon: FiHome, action: () => { setNavTab('home'); setSearchQuery(''); } },
        { key: 'explore', label: 'Explore', icon: FiHash, action: () => setNavTab('explore') },
        { key: 'notifications', label: 'Notifications', icon: FiBell, action: () => navigate('/notifications') },
        { key: 'messages', label: 'Messages', icon: FiMail, action: () => navigate('/messages') },
        { key: 'bookmarks', label: 'Bookmarks', icon: FiBookmark, action: () => setNavTab('bookmarks') },
        { key: 'mine', label: 'Profile', icon: FiUser, action: () => setNavTab('mine') }
    ];

    return (
        <div className="min-h-[calc(100vh-88px)] w-full bg-surface dark:bg-[#000000] text-ink dark:text-[#e7e9ea]">
            <div className="max-w-[1260px] mx-auto flex justify-center gap-0 lg:gap-6 px-0 sm:px-3">
                {/* LEFT COLUMN: Iconic X Navigation Rail */}
                <aside className="hidden sm:flex flex-col justify-between sticky top-[88px] h-[calc(100vh-96px)] w-16 lg:w-[232px] py-4 px-2 shrink-0">
                    <div className="space-y-2">
                        <div className="flex items-center gap-3 px-3 pb-3">
                            <span className="w-10 h-10 rounded-full bg-ink dark:bg-white text-canvas dark:text-black flex items-center justify-center shrink-0">
                                <FiFeather className="w-5 h-5" />
                            </span>
                            <span className="hidden lg:inline font-display font-black text-xl tracking-tight">Pulse X</span>
                        </div>

                        <nav className="space-y-1">
                            {leftItems.map((item) => {
                                const Icon = item.icon;
                                const active = navTab === item.key;
                                return (
                                    <button
                                        key={item.key}
                                        type="button"
                                        onClick={item.action}
                                        title={item.label}
                                        className={`w-full flex items-center justify-center lg:justify-start gap-4 px-3 py-2.5 rounded-full text-[17px] transition hover:bg-subtle dark:hover:bg-white/10 ${
                                            active ? 'font-extrabold text-ink dark:text-white' : 'font-medium text-ink/85 dark:text-[#e7e9ea]'
                                        }`}
                                    >
                                        <Icon className={`w-6 h-6 shrink-0 ${active ? 'stroke-[2.6]' : ''}`} />
                                        <span className="hidden lg:inline">{item.label}</span>
                                    </button>
                                );
                            })}
                        </nav>

                        <button
                            type="button"
                            onClick={() => {
                                setNavTab('home');
                                setTimeout(() => composerRef.current?.focus(), 60);
                            }}
                            className="mt-4 w-full h-12 rounded-full bg-[#1d9bf0] hover:bg-[#1a8cd8] text-white font-extrabold text-[15px] flex items-center justify-center gap-2 shadow-sm transition"
                        >
                            <FiFeather className="w-5 h-5 lg:hidden" />
                            <span className="hidden lg:inline">Post</span>
                        </button>
                    </div>

                    <Link
                        to="/profile"
                        className="flex items-center justify-center lg:justify-start gap-3 p-2.5 rounded-full hover:bg-subtle dark:hover:bg-white/10 transition"
                    >
                        <Avatar src={user?.profilePic} name={user?.fullname || user?.username} size="sm" className="rounded-full shrink-0" />
                        <div className="hidden lg:block min-w-0">
                            <p className="text-sm font-bold truncate">{user?.fullname || user?.username}</p>
                            <p className="text-xs text-muted dark:text-[#71767b] truncate">@{user?.username}</p>
                        </div>
                    </Link>
                </aside>

                {/* CENTER COLUMN: Authentic Hairline-Bordered X Timeline */}
                <section className="w-full max-w-[600px] min-h-[calc(100vh-88px)] border-x border-line dark:border-[#2f3336] bg-surface dark:bg-[#000000] pb-28 md:pb-16">
                    {/* Sticky Top Tabs */}
                    <div className="sticky top-[80px] z-20 backdrop-blur-md bg-surface/85 dark:bg-[#000000]/80 border-b border-line dark:border-[#2f3336]">
                        {navTab === 'home' ? (
                            <div className="grid grid-cols-2">
                                {[
                                    ['all', 'For you'],
                                    ['circle', 'Following']
                                ].map(([val, label]) => {
                                    const active = feedTab === val;
                                    return (
                                        <button
                                            key={val}
                                            type="button"
                                            onClick={() => setFeedTab(val)}
                                            className="relative py-3.5 text-sm hover:bg-subtle/60 dark:hover:bg-white/5 transition"
                                        >
                                            <span className={active ? 'font-extrabold text-ink dark:text-white' : 'font-medium text-muted dark:text-[#71767b]'}>
                                                {label}
                                            </span>
                                            {active && (
                                                <span className="absolute bottom-0 left-1/2 -translate-x-1/2 w-16 h-1 rounded-full bg-[#1d9bf0]" />
                                            )}
                                        </button>
                                    );
                                })}
                            </div>
                        ) : (
                            <div className="px-4 py-3 flex items-center justify-between gap-3">
                                <div>
                                    <h1 className="font-display text-lg font-extrabold leading-tight">
                                        {navTab === 'bookmarks' ? 'Bookmarks' : navTab === 'explore' ? 'Explore Tweets & Blogs' : 'Your Posts'}
                                    </h1>
                                    <p className="text-xs text-muted dark:text-[#71767b]">
                                        {displayedPosts.length} item{displayedPosts.length === 1 ? '' : 's'}
                                    </p>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => { setNavTab('home'); setSearchQuery(''); }}
                                    className="px-3 py-1.5 rounded-full text-xs font-bold border border-line dark:border-[#2f3336] hover:bg-subtle dark:hover:bg-white/10"
                                >
                                    Back to Home
                                </button>
                            </div>
                        )}

                        {/* Mobile Quick Nav Strip */}
                        <div className="sm:hidden flex items-center justify-around border-t border-line dark:border-[#2f3336] py-1.5 text-muted">
                            {leftItems.slice(0, 5).map((item) => {
                                const Icon = item.icon;
                                return (
                                    <button
                                        key={item.key}
                                        type="button"
                                        onClick={item.action}
                                        aria-label={item.label}
                                        className={`p-2 rounded-full ${navTab === item.key ? 'text-[#1d9bf0]' : ''}`}
                                    >
                                        <Icon className="w-5 h-5" />
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    {/* Active Search / Hashtag Filter Banner */}
                    {searchQuery.trim() && (
                        <div className="px-4 py-2.5 bg-[#1d9bf0]/10 border-b border-line dark:border-[#2f3336] flex items-center justify-between gap-2 text-xs font-bold text-[#1d9bf0]">
                            <span>Filtering timeline by &ldquo;{searchQuery}&rdquo;</span>
                            <button
                                type="button"
                                onClick={() => setSearchQuery('')}
                                className="inline-flex items-center gap-1 hover:underline"
                            >
                                <FiX className="w-3.5 h-3.5" /> Clear
                            </button>
                        </div>
                    )}

                    {/* Inline X Composer ("What is happening?!") */}
                    {navTab === 'home' && (
                        <form
                            onSubmit={handleSubmitPost}
                            className="px-4 py-3.5 border-b border-line dark:border-[#2f3336] flex gap-3"
                        >
                            <Avatar
                                src={user?.profilePic}
                                name={user?.fullname || user?.username}
                                size="md"
                                className="rounded-full shrink-0 mt-1"
                            />
                            <div className="flex-1 min-w-0 space-y-2.5">
                                <textarea
                                    ref={composerRef}
                                    rows={Math.min(8, Math.max(2, draft.split('\n').length))}
                                    value={draft}
                                    onChange={(e) => setDraft(e.target.value)}
                                    placeholder="What is happening?! Use #hashtags or write longer for a Blog."
                                    className="w-full bg-transparent text-[19px] leading-snug text-ink dark:text-[#e7e9ea] placeholder:text-muted dark:placeholder:text-[#71767b] outline-none resize-none"
                                />

                                {imagePreview && (
                                    <div className="relative rounded-2xl overflow-hidden border border-line dark:border-[#2f3336]">
                                        <img src={imagePreview} alt="Preview" className="w-full max-h-72 object-cover" />
                                        <button
                                            type="button"
                                            onClick={() => setImageFile(null)}
                                            aria-label="Remove image"
                                            className="absolute top-2 right-2 w-8 h-8 rounded-full bg-black/75 text-white flex items-center justify-center"
                                        >
                                            <FiX className="w-4 h-4" />
                                        </button>
                                    </div>
                                )}

                                <div className="flex items-center justify-between pt-2 border-t border-line/60 dark:border-[#2f3336]/70">
                                    <div className="flex items-center gap-1">
                                        <input
                                            ref={fileRef}
                                            type="file"
                                            accept="image/*"
                                            onChange={(e) => setImageFile(e.target.files?.[0] || null)}
                                            className="hidden"
                                        />
                                        <button
                                            type="button"
                                            onClick={() => fileRef.current?.click()}
                                            title="Attach image"
                                            className="p-2 rounded-full text-[#1d9bf0] hover:bg-[#1d9bf0]/10 transition"
                                        >
                                            <FiImage className="w-5 h-5" />
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => navigate('/ai')}
                                            title="Draft with Bittu AI"
                                            className="p-2 rounded-full text-[#1d9bf0] hover:bg-[#1d9bf0]/10 transition"
                                        >
                                            <FiCpu className="w-5 h-5" />
                                        </button>
                                    </div>

                                    <div className="flex items-center gap-3">
                                        {draft.length > 0 && <CharRing count={draft.length} />}
                                        <button
                                            type="submit"
                                            disabled={posting || (!draft.trim() && !imageFile)}
                                            className="px-5 py-2 rounded-full bg-[#1d9bf0] hover:bg-[#1a8cd8] text-white text-sm font-extrabold transition disabled:opacity-45"
                                        >
                                            {posting ? 'Posting...' : draft.trim().length > TWEET_LIMIT ? 'Publish Blog' : 'Post'}
                                        </button>
                                    </div>
                                </div>
                            </div>
                        </form>
                    )}

                    {error && (
                        <div className="m-4 rounded-xl bg-accent-soft border border-accent/30 px-4 py-3 text-sm font-semibold text-accent">
                            {error}
                        </div>
                    )}

                    {/* Hairline-Divided Feed Stream */}
                    {loading ? (
                        <div className="py-16"><Spinner label="Loading timeline..." /></div>
                    ) : displayedPosts.length === 0 ? (
                        <div className="p-6">
                            <EmptyState
                                icon={<FiFeather />}
                                title={navTab === 'bookmarks' ? 'No bookmarked posts yet' : 'Nothing on this timeline yet'}
                                description={
                                    navTab === 'bookmarks'
                                        ? 'Tap the bookmark icon on any tweet or blog to save it for later.'
                                        : feedTab === 'circle'
                                            ? 'Follow more creators or switch back to For you.'
                                            : 'Share the first thought or try clearing your search.'
                                }
                            />
                        </div>
                    ) : (
                        <div className="divide-y divide-line dark:divide-[#2f3336]">
                            {displayedPosts.map((post) => (
                                <TweetRow
                                    key={post.id}
                                    post={post}
                                    onUpdated={handleUpdated}
                                    onDeleted={handleDeleted}
                                    onReply={(p) => setReplyPost(p)}
                                    onRepost={(p) => setRepostTarget(p)}
                                    onHashtagClick={(tag) => setSearchQuery(tag)}
                                    onMentionClick={(username) => setSearchQuery(username)}
                                />
                            ))}
                        </div>
                    )}
                </section>

                {/* RIGHT COLUMN: Search + AI Writer + What's happening + Who to follow */}
                <aside className="hidden lg:flex flex-col gap-4 sticky top-[88px] h-[calc(100vh-96px)] overflow-y-auto no-scrollbar w-[310px] xl:w-[348px] py-3 shrink-0">
                    {/* Pill Search */}
                    <div className="relative">
                        <FiSearch className="w-4 h-4 text-muted dark:text-[#71767b] absolute left-4 top-1/2 -translate-y-1/2" />
                        <input
                            type="text"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            placeholder="Search tweets, #tags, @users"
                            className="w-full h-11 pl-11 pr-9 rounded-full bg-subtle dark:bg-[#202327] border border-transparent focus:border-[#1d9bf0] text-sm text-ink dark:text-[#e7e9ea] placeholder:text-muted dark:placeholder:text-[#71767b] outline-none transition"
                        />
                        {searchQuery && (
                            <button
                                type="button"
                                onClick={() => setSearchQuery('')}
                                aria-label="Clear search"
                                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-muted hover:text-ink"
                            >
                                <FiX className="w-4 h-4" />
                            </button>
                        )}
                    </div>

                    {/* Samvaad AI Writer Card (X Premium slot replacement) */}
                    <div className="rounded-2xl border border-line dark:border-[#2f3336] bg-subtle/50 dark:bg-[#16181c] p-4 space-y-2">
                        <h2 className="font-display font-extrabold text-lg leading-tight">Draft with Bittu AI</h2>
                        <p className="text-xs text-muted dark:text-[#71767b] leading-relaxed">
                            Turn quick ideas into sharp tweets, threads, or long-form blog posts in seconds.
                        </p>
                        <button
                            type="button"
                            onClick={() => navigate('/ai')}
                            className="mt-1 px-4 py-2 rounded-full bg-[#1d9bf0] hover:bg-[#1a8cd8] text-white text-xs font-extrabold transition"
                        >
                            Open AI Studio
                        </button>
                    </div>

                    {/* Live Trending Hashtags ("What's happening") */}
                    <div className="rounded-2xl border border-line dark:border-[#2f3336] bg-subtle/50 dark:bg-[#16181c] overflow-hidden">
                        <h2 className="font-display font-extrabold text-lg px-4 pt-3.5 pb-2">What&apos;s happening</h2>
                        {trendingTags.length === 0 ? (
                            <p className="px-4 pb-4 text-xs text-muted dark:text-[#71767b]">
                                Add #hashtags to your posts to start trending topics.
                            </p>
                        ) : (
                            <div className="divide-y divide-line/50 dark:divide-[#2f3336]/60">
                                {trendingTags.map((t) => (
                                    <button
                                        key={t.tag}
                                        type="button"
                                        onClick={() => setSearchQuery(t.tag)}
                                        className="w-full text-left px-4 py-3 hover:bg-subtle dark:hover:bg-white/5 transition"
                                    >
                                        <p className="text-[11px] text-muted dark:text-[#71767b]">Trending in Samvaad</p>
                                        <p className="text-sm font-extrabold text-ink dark:text-[#e7e9ea]">{t.tag}</p>
                                        <p className="text-[11px] text-muted dark:text-[#71767b]">{t.count} post{t.count === 1 ? '' : 's'}</p>
                                    </button>
                                ))}
                            </div>
                        )}
                    </div>

                    {/* Who to Follow */}
                    {suggestions.length > 0 && (
                        <div className="rounded-2xl border border-line dark:border-[#2f3336] bg-subtle/50 dark:bg-[#16181c] overflow-hidden">
                            <h2 className="font-display font-extrabold text-lg px-4 pt-3.5 pb-2">Who to follow</h2>
                            <div className="divide-y divide-line/50 dark:divide-[#2f3336]/60">
                                {suggestions.map((person) => (
                                    <div key={person.id} className="flex items-center gap-3 px-4 py-3">
                                        <Link to={`/profile/${person.id}`} className="flex items-center gap-2.5 min-w-0 flex-1">
                                            <Avatar src={person.profilePic} name={person.fullname || person.username} size="sm" className="rounded-full shrink-0" />
                                            <div className="min-w-0">
                                                <p className="text-sm font-bold truncate hover:underline">{person.fullname || person.username}</p>
                                                <p className="text-xs text-muted dark:text-[#71767b] truncate">@{person.username}</p>
                                            </div>
                                        </Link>
                                        <FollowButton
                                            userId={person.id}
                                            initialFollowing={person.isFollowing}
                                            initialPending={person.followRequestPending}
                                        />
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}
                </aside>
            </div>

            {replyPost && (
                <DialogueDrawer
                    post={replyPost}
                    onClose={() => setReplyPost(null)}
                />
            )}

            {repostTarget && (
                <ShareModal
                    post={repostTarget}
                    onClose={() => setRepostTarget(null)}
                    onShared={(sharesCount) => {
                        handleUpdated({ ...repostTarget, sharesCount });
                    }}
                />
            )}
        </div>
    );
}

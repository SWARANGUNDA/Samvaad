import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import EmojiPicker from 'emoji-picker-react';
import {
    FiBookmark,
    FiFeather,
    FiSearch,
    FiImage,
    FiX,
    FiCpu,
    FiSmile,
    FiRadio,
    FiMessageCircle,
    FiTrendingUp
} from 'react-icons/fi';
import { apiFetch } from '../config/api';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';
import TweetRow from '../components/TweetRow';
import DialogueDrawer from '../components/DialogueDrawer';
import ShareModal from '../components/ShareModal';
import Modal from '../components/ui/Modal';
import Avatar from '../components/ui/Avatar';
import FollowButton from '../components/ui/FollowButton';
import { Spinner, EmptyState } from '../components/ui/Feedback';

const TWEET_LIMIT = 280;
const QUICK_TAGS = ['#BuildInPublic', '#WebDev', '#React', '#UIUX', '#SystemDesign'];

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

function QuoteTweetModal({ target, onClose, onQuoted }) {
    const toast = useToast();
    const [comment, setComment] = useState('');
    const [submitting, setSubmitting] = useState(false);

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!comment.trim()) return;
        setSubmitting(true);
        try {
            const snippet = (target.caption || '').replace(/\s+/g, ' ').slice(0, 180);
            const composed = `${comment.trim()}\n> @${target.User?.username || 'user'}: ${snippet}`;
            const form = new FormData();
            form.append('category', 'blog');
            form.append('caption', composed);
            const created = await apiFetch('/posts', { method: 'POST', body: form });
            apiFetch(`/posts/${target.id}/share`, { method: 'POST' }).catch(() => {});
            toast.success('Quote Tweet published!');
            onQuoted(created);
        } catch (err) {
            toast.error(err.message || 'Could not post quote tweet');
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <Modal open onClose={onClose} title="Quote Tweet" subtitle={`Quoting @${target.User?.username}`} maxWidth="max-w-lg">
            <form onSubmit={handleSubmit} className="space-y-4">
                <textarea
                    rows={3}
                    autoFocus
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    placeholder="Add your comment or stance..."
                    className="w-full rounded-xl bg-subtle border border-line focus:border-[#1d9bf0] p-3 text-sm text-ink outline-none resize-none"
                />
                <div className="rounded-2xl border border-line bg-subtle/50 p-3 space-y-1">
                    <p className="text-xs font-extrabold text-[#1d9bf0]">@{target.User?.username}</p>
                    <p className="text-sm text-ink line-clamp-4">{target.caption}</p>
                </div>
                <div className="flex justify-end gap-2">
                    <button type="button" onClick={onClose} className="px-4 py-2 rounded-full text-xs font-bold text-muted hover:text-ink">
                        Cancel
                    </button>
                    <button
                        type="submit"
                        disabled={submitting || !comment.trim()}
                        className="px-5 py-2 rounded-full bg-[#1d9bf0] hover:bg-[#1a8cd8] text-white text-xs font-extrabold disabled:opacity-45"
                    >
                        {submitting ? 'Posting...' : 'Post Quote'}
                    </button>
                </div>
            </form>
        </Modal>
    );
}

export default function Tweets() {
    const { user } = useAuth();
    const { isDark } = useTheme();
    const toast = useToast();
    const navigate = useNavigate();

    const [activeTab, setActiveTab] = useState('for_you'); // 'for_you' | 'following' | 'media' | 'bookmarks' | 'mine'
    const [posts, setPosts] = useState([]);
    const [savedPosts, setSavedPosts] = useState([]);
    const [suggestions, setSuggestions] = useState([]);
    const [liveParties, setLiveParties] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    // Search / hashtag filter
    const [searchQuery, setSearchQuery] = useState('');

    // Inline Composer
    const [draft, setDraft] = useState('');
    const [imageFile, setImageFile] = useState(null);
    const [imagePreview, setImagePreview] = useState('');
    const [showEmoji, setShowEmoji] = useState(false);
    const [posting, setPosting] = useState(false);
    const fileRef = useRef(null);

    // Drawers / Modals
    const [replyPost, setReplyPost] = useState(null);
    const [repostTarget, setRepostTarget] = useState(null);
    const [quoteTarget, setQuoteTarget] = useState(null);

    const loadTimeline = useCallback(async () => {
        setLoading(true);
        setError('');
        try {
            const params = new URLSearchParams({
                category: 'Blogs',
                sort: 'recent',
                scope: activeTab === 'following' ? 'circle' : 'all',
                limit: '50'
            });
            const [feedData, savedData] = await Promise.all([
                apiFetch(`/posts?${params.toString()}`),
                activeTab === 'bookmarks' ? apiFetch('/history/saved').catch(() => []) : Promise.resolve(null)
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
    }, [activeTab]);

    useEffect(() => { loadTimeline(); }, [loadTimeline]);

    useEffect(() => {
        apiFetch('/users/suggested')
            .then((res) => setSuggestions(Array.isArray(res) ? res.slice(0, 4) : []))
            .catch(() => setSuggestions([]));
        apiFetch('/parties')
            .then((res) => setLiveParties(Array.isArray(res) ? res.slice(0, 2) : []))
            .catch(() => setLiveParties([]));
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

    // Dynamically compute live Trending Hashtags from actual tweets in PostgreSQL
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

    const hotDebate = useMemo(() => {
        return [...posts].sort((a, b) => (b.commentsCount || 0) - (a.commentsCount || 0))[0] || null;
    }, [posts]);

    const displayedPosts = useMemo(() => {
        let base = activeTab === 'bookmarks'
            ? savedPosts
            : activeTab === 'mine'
                ? posts.filter((p) => p.userId === user?.id || p.User?.id === user?.id)
                : activeTab === 'media'
                    ? posts.filter((p) => Boolean(p.mediaUrl))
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
    }, [activeTab, posts, savedPosts, user?.id, searchQuery]);

    const handleSubmitPost = async (e) => {
        if (e) e.preventDefault();
        if ((!draft.trim() && !imageFile) || posting) return;
        setPosting(true);
        try {
            const form = new FormData();
            form.append('category', 'blog');
            form.append('caption', draft.trim());
            if (imageFile) form.append('media', imageFile);

            const created = await apiFetch('/posts', { method: 'POST', body: form });
            setPosts((prev) => [created, ...prev]);
            setDraft('');
            setImageFile(null);
            setShowEmoji(false);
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

    const timelineTabs = [
        { key: 'for_you', label: 'For you' },
        { key: 'following', label: 'Following' },
        { key: 'media', label: 'Media' },
        { key: 'bookmarks', label: 'Saved' },
        { key: 'mine', label: 'Mine' }
    ];

    return (
        <div className="min-h-[calc(100vh-88px)] w-full bg-surface dark:bg-[#000000] text-ink dark:text-[#e7e9ea]">
            <div className="max-w-[1060px] mx-auto flex justify-center gap-0 lg:gap-7 px-0 sm:px-4">
                {/* CENTER COLUMN: Authentic Hairline-Bordered X Timeline */}
                <section className="w-full max-w-[650px] min-h-[calc(100vh-88px)] border-x border-line dark:border-[#2f3336] bg-surface dark:bg-[#000000] pb-28 md:pb-16">
                    {/* Sticky Top Tabs */}
                    <div className="sticky top-[80px] z-20 backdrop-blur-md bg-surface/85 dark:bg-[#000000]/80 border-b border-line dark:border-[#2f3336]">
                        <div className="grid grid-cols-5">
                            {timelineTabs.map((tab) => {
                                const active = activeTab === tab.key;
                                return (
                                    <button
                                        key={tab.key}
                                        type="button"
                                        onClick={() => setActiveTab(tab.key)}
                                        className="relative py-3.5 text-[11px] sm:text-sm hover:bg-subtle/60 dark:hover:bg-white/5 transition"
                                    >
                                        <span className={`inline-flex items-center gap-1 ${active ? 'font-extrabold text-ink dark:text-white' : 'font-medium text-muted dark:text-[#71767b]'}`}>
                                            {tab.key === 'bookmarks' && <FiBookmark className="w-3.5 h-3.5 hidden sm:inline" />}
                                            {tab.label}
                                        </span>
                                        {active && (
                                            <span className="absolute bottom-0 left-1/2 -translate-x-1/2 w-12 h-1 rounded-full bg-[#1d9bf0]" />
                                        )}
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    {/* Active Search / Hashtag Filter Banner */}
                    {searchQuery.trim() && (
                        <div className="px-4 py-2.5 bg-[#1d9bf0]/10 border-b border-line dark:border-[#2f3336] flex items-center justify-between gap-2 text-xs font-bold text-[#1d9bf0]">
                            <span>Filtering tweets by &ldquo;{searchQuery}&rdquo;</span>
                            <button type="button" onClick={() => setSearchQuery('')} className="inline-flex items-center gap-1 hover:underline">
                                <FiX className="w-3.5 h-3.5" /> Clear
                            </button>
                        </div>
                    )}

                    {/* Inline X Composer ("What is happening?!") */}
                    {(activeTab === 'for_you' || activeTab === 'following') && (
                        <form onSubmit={handleSubmitPost} className="relative px-4 py-3.5 border-b border-line dark:border-[#2f3336] flex gap-3">
                            <Avatar
                                src={user?.profilePic}
                                name={user?.fullname || user?.username}
                                size="md"
                                className="rounded-full shrink-0 mt-1"
                            />
                            <div className="flex-1 min-w-0 space-y-2.5">
                                <textarea
                                    rows={Math.min(8, Math.max(2, draft.split('\n').length))}
                                    value={draft}
                                    onChange={(e) => setDraft(e.target.value)}
                                    onKeyDown={(e) => {
                                        if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') handleSubmitPost();
                                    }}
                                    placeholder="What is happening?!"
                                    className="w-full bg-transparent text-[19px] leading-snug text-ink dark:text-[#e7e9ea] placeholder:text-muted dark:placeholder:text-[#71767b] outline-none resize-none"
                                />

                                {/* Quick Hashtag Pills */}
                                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                                    {QUICK_TAGS.map((tag) => (
                                        <button
                                            key={tag}
                                            type="button"
                                            onClick={() => setDraft((prev) => `${prev}${prev && !prev.endsWith(' ') ? ' ' : ''}${tag} `)}
                                            className="shrink-0 px-2.5 py-0.5 rounded-full bg-[#1d9bf0]/10 hover:bg-[#1d9bf0]/20 text-[#1d9bf0] text-[11px] font-bold transition"
                                        >
                                            {tag}
                                        </button>
                                    ))}
                                </div>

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
                                        <button type="button" onClick={() => fileRef.current?.click()} title="Attach image" className="p-2 rounded-full text-[#1d9bf0] hover:bg-[#1d9bf0]/10 transition">
                                            <FiImage className="w-5 h-5" />
                                        </button>
                                        <button type="button" onClick={() => setShowEmoji((v) => !v)} title="Add emoji" className="p-2 rounded-full text-[#1d9bf0] hover:bg-[#1d9bf0]/10 transition">
                                            <FiSmile className="w-5 h-5" />
                                        </button>
                                        <button type="button" onClick={() => navigate('/ai')} title="Draft with Bittu AI" className="p-2 rounded-full text-[#1d9bf0] hover:bg-[#1d9bf0]/10 transition">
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
                                            {posting ? 'Posting...' : draft.trim().length > TWEET_LIMIT ? 'Publish' : 'Post'}
                                        </button>
                                    </div>
                                </div>
                            </div>

                            {showEmoji && (
                                <div className="absolute left-14 top-full mt-1 z-30 pop-shadow rounded-2xl overflow-hidden border border-line dark:border-[#2f3336]">
                                    <EmojiPicker
                                        theme={isDark ? 'dark' : 'light'}
                                        onEmojiClick={(e) => setDraft((prev) => prev + e.emoji)}
                                        height={340}
                                        width={290}
                                    />
                                </div>
                            )}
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
                                title={activeTab === 'bookmarks' ? 'No saved tweets yet' : activeTab === 'media' ? 'No media tweets yet' : 'No tweets yet'}
                                description={
                                    activeTab === 'bookmarks'
                                        ? 'Tap the bookmark icon on any tweet to save it here.'
                                        : activeTab === 'media'
                                            ? 'Attach a photo inside the composer to show up in Media.'
                                            : activeTab === 'following'
                                                ? 'Follow more creators or switch back to For you.'
                                                : 'Share the first tweet or clear your search filter.'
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
                                    onQuote={(p) => setQuoteTarget(p)}
                                    onHashtagClick={(tag) => setSearchQuery(tag)}
                                    onMentionClick={(username) => setSearchQuery(username)}
                                />
                            ))}
                        </div>
                    )}
                </section>

                {/* RIGHT COLUMN: Search + Live Party + Hot Debate + Trends + Who to follow */}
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
                            <button type="button" onClick={() => setSearchQuery('')} aria-label="Clear search" className="absolute right-3.5 top-1/2 -translate-y-1/2 text-muted hover:text-ink">
                                <FiX className="w-4 h-4" />
                            </button>
                        )}
                    </div>

                    {/* Live Party Spaces Teaser */}
                    {liveParties.length > 0 && (
                        <Link
                            to={`/parties/${liveParties[0].code}`}
                            className="rounded-2xl border border-[#7c3aed]/40 bg-gradient-to-r from-[#6d28d9]/20 via-[#1d9bf0]/15 to-transparent p-3.5 flex items-center gap-3 hover:border-[#7c3aed] transition"
                        >
                            <span className="w-10 h-10 rounded-full bg-[#6d28d9] text-white flex items-center justify-center shrink-0">
                                <FiRadio className="w-5 h-5 animate-pulse" />
                            </span>
                            <div className="min-w-0 flex-1">
                                <p className="text-[10px] font-extrabold uppercase tracking-wider text-plum flex items-center gap-1">
                                    <span className="w-1.5 h-1.5 rounded-full bg-[#1db954] animate-pulse" /> Live Party Now
                                </p>
                                <p className="text-sm font-bold truncate">{liveParties[0].title}</p>
                            </div>
                        </Link>
                    )}

                    {/* Hot Debate Spotlight */}
                    {hotDebate && (hotDebate.commentsCount || 0) > 0 && (
                        <button
                            type="button"
                            onClick={() => setReplyPost(hotDebate)}
                            className="text-left rounded-2xl border border-line dark:border-[#2f3336] bg-subtle/50 dark:bg-[#16181c] p-4 space-y-2 hover:border-[#1d9bf0]/60 transition"
                        >
                            <span className="inline-flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider text-[#1d9bf0]">
                                <FiTrendingUp className="w-3.5 h-3.5" /> Hot Debate · {hotDebate.commentsCount} replies
                            </span>
                            <p className="text-sm font-bold text-ink dark:text-[#e7e9ea] line-clamp-3 leading-snug">
                                {hotDebate.caption}
                            </p>
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-muted dark:text-[#71767b]">
                                <FiMessageCircle className="w-3.5 h-3.5" /> Join Stance thread
                            </span>
                        </button>
                    )}

                    {/* Samvaad AI Writer Card */}
                    <div className="rounded-2xl border border-line dark:border-[#2f3336] bg-subtle/50 dark:bg-[#16181c] p-4 space-y-2">
                        <h2 className="font-display font-extrabold text-base leading-tight">Draft with Bittu AI</h2>
                        <p className="text-xs text-muted dark:text-[#71767b] leading-relaxed">
                            Turn quick thoughts into sharp tweets or threads in seconds.
                        </p>
                        <button
                            type="button"
                            onClick={() => navigate('/ai')}
                            className="mt-1 px-4 py-1.5 rounded-full bg-[#1d9bf0] hover:bg-[#1a8cd8] text-white text-xs font-extrabold transition"
                        >
                            Open AI Studio
                        </button>
                    </div>

                    {/* Live Trending Hashtags */}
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

            {replyPost && <DialogueDrawer post={replyPost} onClose={() => setReplyPost(null)} />}

            {repostTarget && (
                <ShareModal
                    post={repostTarget}
                    onClose={() => setRepostTarget(null)}
                    onShared={(sharesCount) => handleUpdated({ ...repostTarget, sharesCount })}
                />
            )}

            {quoteTarget && (
                <QuoteTweetModal
                    target={quoteTarget}
                    onClose={() => setQuoteTarget(null)}
                    onQuoted={(created) => {
                        setPosts((prev) => [created, ...prev]);
                        setQuoteTarget(null);
                    }}
                />
            )}
        </div>
    );
}

import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    FiSearch,
    FiX,
    FiGlobe,
    FiPlay,
    FiMusic,
    FiFeather,
    FiUsers,
    FiExternalLink,
    FiArrowLeft,
    FiHome,
    FiFilm,
    FiRadio,
    FiMessageSquare,
    FiCpu,
    FiBarChart2,
    FiPlayCircle
} from 'react-icons/fi';
import { apiFetch } from '../config/api';
import { useMusic } from '../context/MusicContext';
import Modal from './ui/Modal';
import Avatar from './ui/Avatar';
import FollowButton from './ui/FollowButton';
import AlbumCover from './AlbumCover';
import { Spinner } from './ui/Feedback';

const QUICK_JUMPS = [
    { label: 'Home', to: '/', icon: FiHome, color: 'text-accent' },
    { label: 'Videos', to: '/videos', icon: FiPlayCircle, color: 'text-[#ff0033]' },
    { label: 'Reels', to: '/reels', icon: FiFilm, color: 'text-amber' },
    { label: 'Music', to: '/music', icon: FiMusic, color: 'text-[#1db954]' },
    { label: 'Tweets', to: '/tweets', icon: FiFeather, color: 'text-[#1d9bf0]' },
    { label: 'Parties', to: '/parties', icon: FiRadio, color: 'text-accent' },
    { label: 'Rooms', to: '/messages', icon: FiMessageSquare, color: 'text-teal' },
    { label: 'Browser', to: '/browse', icon: FiGlobe, color: 'text-teal' },
    { label: 'AI Lab', to: '/ai', icon: FiCpu, color: 'text-plum' },
    { label: 'Pulse', to: '/analytics', icon: FiBarChart2, color: 'text-plum' }
];

const TABS = [
    { key: 'all', label: 'All' },
    { key: 'web', label: 'Web', icon: FiGlobe },
    { key: 'videos', label: 'Videos', icon: FiPlayCircle },
    { key: 'people', label: 'People', icon: FiUsers },
    { key: 'tweets', label: 'Tweets', icon: FiFeather },
    { key: 'music', label: 'Music', icon: FiMusic }
];

export default function SearchDrawer({ onClose }) {
    const navigate = useNavigate();
    const music = useMusic();

    const [query, setQuery] = useState('');
    const [tab, setTab] = useState('all');
    const [loading, setLoading] = useState(false);

    const [internal, setInternal] = useState({ users: [], tweets: [], videos: [], music: [], playlists: [] });
    const [webData, setWebData] = useState({ instantAnswer: null, results: [] });
    const [ytResults, setYtResults] = useState([]);
    const [article, setArticle] = useState(null);
    const [articleLoading, setArticleLoading] = useState(false);

    useEffect(() => {
        const trimmed = query.trim();
        if (!trimmed) {
            return undefined;
        }
        const timer = setTimeout(async () => {
            setLoading(true);
            try {
                const [allRes, webRes, ytRes] = await Promise.all([
                    apiFetch(`/media/search-all?q=${encodeURIComponent(trimmed)}`).catch(() => ({ users: [], tweets: [], videos: [], music: [], playlists: [] })),
                    (tab === 'all' || tab === 'web')
                        ? apiFetch(`/media/web-search?q=${encodeURIComponent(trimmed)}`).catch(() => ({ instantAnswer: null, results: [] }))
                        : Promise.resolve(null),
                    (tab === 'all' || tab === 'videos')
                        ? apiFetch(`/media/youtube-search?q=${encodeURIComponent(trimmed)}`).catch(() => ({ items: [] }))
                        : Promise.resolve(null)
                ]);
                setInternal(allRes);
                if (webRes) setWebData(webRes);
                if (ytRes) setYtResults(Array.isArray(ytRes.items) ? ytRes.items : []);
            } finally {
                setLoading(false);
            }
        }, 300);
        return () => clearTimeout(timer);
    }, [query, tab]);

    const openWikiReader = async (title) => {
        setArticleLoading(true);
        try {
            const data = await apiFetch(`/media/wiki-article?title=${encodeURIComponent(title)}`);
            setArticle(data);
        } catch {
            setArticle(null);
        } finally {
            setArticleLoading(false);
        }
    };

    const go = (path) => {
        onClose?.();
        navigate(path);
    };

    const hasQuery = Boolean(query.trim());

    return (
        <Modal
            open
            onClose={onClose}
            title={article ? article.title : 'Unified Search & Web Reader'}
            subtitle={article ? (article.description || 'In-app Wikipedia summary') : 'Search people, tweets, music, YouTube videos, and the web — right inside Samvaad'}
            maxWidth="max-w-2xl"
        >
            {article ? (
                <div className="space-y-4">
                    <button
                        type="button"
                        onClick={() => setArticle(null)}
                        className="inline-flex items-center gap-1.5 text-xs font-extrabold text-teal hover:underline"
                    >
                        <FiArrowLeft className="w-3.5 h-3.5" /> Back to results
                    </button>

                    <div className="rounded-2xl bg-subtle/60 border border-line p-4 sm:p-5 space-y-4 max-h-[60vh] overflow-y-auto">
                        {article.thumbnail && (
                            <img src={article.thumbnail} alt={article.title} className="w-full max-h-60 object-cover rounded-xl" />
                        )}
                        <p className="text-sm text-ink leading-relaxed whitespace-pre-wrap">{article.extract}</p>
                        {article.url && (
                            <a
                                href={article.url}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-surface border border-line text-xs font-bold text-ink hover:border-teal transition"
                            >
                                Open full article <FiExternalLink className="w-3.5 h-3.5" />
                            </a>
                        )}
                    </div>
                </div>
            ) : (
                <div className="space-y-4">
                    {/* Search Input */}
                    <div className="relative">
                        <FiSearch className="w-4 h-4 text-muted absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                            autoFocus
                            type="text"
                            value={query}
                            onChange={(e) => {
                                const v = e.target.value;
                                setQuery(v);
                                if (!v.trim()) {
                                    setInternal({ users: [], tweets: [], videos: [], music: [], playlists: [] });
                                    setWebData({ instantAnswer: null, results: [] });
                                    setYtResults([]);
                                }
                            }}
                            placeholder="Search Samvaad, YouTube videos, or the web..."
                            className="w-full h-11 pl-11 pr-9 rounded-2xl bg-subtle text-ink placeholder:text-muted text-sm border border-transparent focus:border-accent focus:bg-surface outline-none transition"
                        />
                        {query && (
                            <button
                                type="button"
                                onClick={() => {
                                    setQuery('');
                                    setInternal({ users: [], tweets: [], videos: [], music: [], playlists: [] });
                                    setWebData({ instantAnswer: null, results: [] });
                                    setYtResults([]);
                                }}
                                aria-label="Clear search"
                                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted hover:text-ink"
                            >
                                <FiX className="w-4 h-4" />
                            </button>
                        )}
                    </div>

                    {/* Filter Tabs */}
                    <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                        {TABS.map((t) => {
                            const Icon = t.icon;
                            const active = tab === t.key;
                            return (
                                <button
                                    key={t.key}
                                    type="button"
                                    onClick={() => setTab(t.key)}
                                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-extrabold shrink-0 transition ${
                                        active ? 'bg-ink text-canvas' : 'bg-subtle text-muted hover:text-ink'
                                    }`}
                                >
                                    {Icon && <Icon className="w-3.5 h-3.5" />}
                                    {t.label}
                                </button>
                            );
                        })}
                    </div>

                    {/* Quick Jumps when empty */}
                    {!hasQuery ? (
                        <div className="space-y-3 pt-1">
                            <p className="text-[11px] font-extrabold uppercase tracking-wider text-muted">Quick Jump</p>
                            <div className="grid grid-cols-3 gap-2">
                                {QUICK_JUMPS.map((j) => {
                                    const Icon = j.icon;
                                    return (
                                        <button
                                            key={j.to}
                                            type="button"
                                            onClick={() => go(j.to)}
                                            className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl bg-subtle/70 hover:bg-line/70 text-left transition"
                                        >
                                            <Icon className={`w-4 h-4 ${j.color}`} />
                                            <span className="text-xs font-bold text-ink">{j.label}</span>
                                        </button>
                                    );
                                })}
                            </div>
                        </div>
                    ) : loading || articleLoading ? (
                        <Spinner size="sm" label={articleLoading ? 'Opening reader...' : 'Searching across Samvaad & web...'} />
                    ) : (
                        <div className="space-y-5 max-h-[55vh] overflow-y-auto pr-1">
                            {/* WEB INSTANT ANSWER + WIKIPEDIA RESULTS */}
                            {(tab === 'all' || tab === 'web') && (webData.instantAnswer || webData.results.length > 0) && (
                                <section className="space-y-2.5">
                                    <p className="text-[11px] font-extrabold uppercase tracking-wider text-teal flex items-center gap-1.5">
                                        <FiGlobe className="w-3.5 h-3.5" /> Web &amp; Knowledge
                                    </p>

                                    {webData.instantAnswer && (
                                        <div className="rounded-2xl bg-teal-soft/70 border border-teal/30 p-3.5 space-y-1.5">
                                            <p className="text-sm font-extrabold text-ink">{webData.instantAnswer.heading}</p>
                                            <p className="text-xs text-ink/85 leading-relaxed">{webData.instantAnswer.text}</p>
                                            {webData.instantAnswer.url && (
                                                <a href={webData.instantAnswer.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[11px] font-bold text-teal hover:underline">
                                                    {webData.instantAnswer.source} <FiExternalLink className="w-3 h-3" />
                                                </a>
                                            )}
                                        </div>
                                    )}

                                    <div className="space-y-1.5">
                                        {webData.results.slice(0, tab === 'web' ? 10 : 4).map((r) => (
                                            <div key={r.id} className="p-3 rounded-xl bg-subtle/60 hover:bg-subtle transition flex items-start justify-between gap-3">
                                                <div className="min-w-0 flex-1">
                                                    <p className="text-sm font-bold text-ink truncate">{r.title}</p>
                                                    <p className="text-xs text-muted line-clamp-2 mt-0.5">{r.snippet}</p>
                                                </div>
                                                <div className="flex items-center gap-1.5 shrink-0">
                                                    {r.wikiTitle && (
                                                        <button
                                                            type="button"
                                                            onClick={() => openWikiReader(r.wikiTitle)}
                                                            className="px-2.5 py-1 rounded-full bg-teal-fill text-white text-[10px] font-extrabold hover:opacity-90"
                                                        >
                                                            Read here
                                                        </button>
                                                    )}
                                                    <a href={r.url} target="_blank" rel="noreferrer" aria-label="Open external link" className="p-1.5 rounded-full text-muted hover:text-ink">
                                                        <FiExternalLink className="w-3.5 h-3.5" />
                                                    </a>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </section>
                            )}

                            {/* VIDEOS (YouTube + Samvaad Originals) */}
                            {(tab === 'all' || tab === 'videos') && (internal.videos.length > 0 || ytResults.length > 0) && (
                                <section className="space-y-2">
                                    <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#ff0033] flex items-center gap-1.5">
                                        <FiPlayCircle className="w-3.5 h-3.5" /> Videos (Play inside Samvaad)
                                    </p>
                                    <div className="space-y-1.5">
                                        {internal.videos.slice(0, 3).map((v) => (
                                            <button
                                                key={`sv-${v.id}`}
                                                type="button"
                                                onClick={() => go(`/videos?post=${v.id}`)}
                                                className="w-full flex items-center gap-3 p-2 rounded-xl hover:bg-subtle text-left transition"
                                            >
                                                <span className="w-10 h-10 rounded-lg bg-accent-fill text-white flex items-center justify-center shrink-0">
                                                    <FiPlay className="w-4 h-4 fill-white" />
                                                </span>
                                                <div className="min-w-0 flex-1">
                                                    <p className="text-sm font-bold text-ink truncate">{v.caption || 'Samvaad Video'}</p>
                                                    <p className="text-xs text-muted">Original · @{v.User?.username}</p>
                                                </div>
                                            </button>
                                        ))}
                                        {ytResults.slice(0, tab === 'videos' ? 8 : 3).map((yt) => (
                                            <button
                                                key={yt.id}
                                                type="button"
                                                onClick={() => go(`/videos?yt=${yt.videoId}`)}
                                                className="w-full flex items-center gap-3 p-2 rounded-xl hover:bg-subtle text-left transition"
                                            >
                                                <img src={yt.thumbnail} alt="" className="w-16 h-10 rounded-lg object-cover shrink-0 bg-black" />
                                                <div className="min-w-0 flex-1">
                                                    <p className="text-sm font-bold text-ink truncate">{yt.title}</p>
                                                    <p className="text-xs text-muted truncate">YouTube · {yt.channelTitle}</p>
                                                </div>
                                            </button>
                                        ))}
                                    </div>
                                </section>
                            )}

                            {/* PEOPLE */}
                            {(tab === 'all' || tab === 'people') && internal.users.length > 0 && (
                                <section className="space-y-2">
                                    <p className="text-[11px] font-extrabold uppercase tracking-wider text-muted flex items-center gap-1.5">
                                        <FiUsers className="w-3.5 h-3.5" /> People
                                    </p>
                                    {internal.users.map((person) => (
                                        <div
                                            key={person.id}
                                            role="button"
                                            tabIndex={0}
                                            onClick={() => go(`/profile/${person.id}`)}
                                            onKeyDown={(e) => e.key === 'Enter' && go(`/profile/${person.id}`)}
                                            className="flex items-center gap-3 p-2 rounded-xl hover:bg-subtle transition cursor-pointer"
                                        >
                                            <Avatar src={person.profilePic} name={person.fullname || person.username} size="sm" />
                                            <div className="min-w-0 flex-1">
                                                <p className="text-sm font-bold text-ink truncate">@{person.username}</p>
                                                <p className="text-xs text-muted truncate">{person.fullname || 'Member'}</p>
                                            </div>
                                            <FollowButton userId={person.id} initialFollowing={person.isFollowing} initialPending={person.followRequestPending} />
                                        </div>
                                    ))}
                                </section>
                            )}

                            {/* MUSIC */}
                            {(tab === 'all' || tab === 'music') && internal.music.length > 0 && (
                                <section className="space-y-2">
                                    <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#15803d] dark:text-[#1db954] flex items-center gap-1.5">
                                        <FiMusic className="w-3.5 h-3.5" /> Music Catalog
                                    </p>
                                    {internal.music.map((track) => (
                                        <button
                                            key={track.id}
                                            type="button"
                                            onClick={() => {
                                                music?.playTrack(track, internal.music, 'Search');
                                                go('/music');
                                            }}
                                            className="w-full flex items-center gap-3 p-2 rounded-xl hover:bg-subtle text-left transition"
                                        >
                                            <AlbumCover track={track} compact className="w-10 h-10 rounded-lg" />
                                            <div className="min-w-0 flex-1">
                                                <p className="text-sm font-bold text-ink truncate">{track.songTitle || 'Untitled Track'}</p>
                                                <p className="text-xs text-muted truncate">Play inside Music Studio</p>
                                            </div>
                                        </button>
                                    ))}
                                </section>
                            )}

                            {/* TWEETS */}
                            {(tab === 'all' || tab === 'tweets') && internal.tweets.length > 0 && (
                                <section className="space-y-2">
                                    <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#1d9bf0] flex items-center gap-1.5">
                                        <FiFeather className="w-3.5 h-3.5" /> Tweets &amp; Blogs
                                    </p>
                                    {internal.tweets.map((t) => (
                                        <button
                                            key={t.id}
                                            type="button"
                                            onClick={() => go('/tweets')}
                                            className="w-full p-2.5 rounded-xl bg-subtle/50 hover:bg-subtle text-left transition"
                                        >
                                            <p className="text-xs font-bold text-[#1d9bf0]">@{t.User?.username}</p>
                                            <p className="text-xs text-ink line-clamp-2 mt-0.5">{t.caption}</p>
                                        </button>
                                    ))}
                                </section>
                            )}

                            {/* Empty fallback */}
                            {!internal.users.length && !internal.tweets.length && !internal.videos.length && !internal.music.length && !webData.results.length && !webData.instantAnswer && !ytResults.length && (
                                <p className="text-sm text-muted text-center py-8">
                                    No results found for &ldquo;{query.trim()}&rdquo;.
                                </p>
                            )}
                        </div>
                    )}
                </div>
            )}
        </Modal>
    );
}

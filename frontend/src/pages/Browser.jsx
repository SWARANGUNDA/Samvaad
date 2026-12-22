import { useState, useEffect, useCallback } from 'react';
import {
    FiPlus,
    FiX,
    FiArrowLeft,
    FiArrowRight,
    FiRotateCw,
    FiStar,
    FiGlobe,
    FiExternalLink,
    FiSearch,
    FiBookOpen,
    FiCode,
    FiMessageSquare,
    FiCompass,
    FiZap,
    FiShield
} from 'react-icons/fi';
import { apiFetch, formatCount } from '../config/api';
import { useToast } from '../context/ToastContext';
import { Spinner } from '../components/ui/Feedback';

const BOOKMARKS_KEY = 'swaran_browser_bookmarks_v1';

const DEFAULT_BOOKMARKS = [
    { label: 'React', type: 'search', value: 'React' },
    { label: 'System Design', type: 'search', value: 'System Design' },
    { label: 'WebSockets', type: 'wiki', value: 'WebSocket' },
    { label: 'AI News', type: 'search', value: 'Artificial Intelligence' }
];

const SPEED_DIALS = [
    { label: 'Wikipedia', sub: 'Encyclopedia', query: 'Computer science', icon: FiBookOpen, bg: 'from-[#334155] to-[#0f172a]' },
    { label: 'Web Dev', sub: 'Dev.to & Repos', query: 'javascript', icon: FiCode, bg: 'from-[#0284c7] to-[#1e1b4b]' },
    { label: 'System Design', sub: 'Architecture', query: 'Distributed computing', icon: FiZap, bg: 'from-[#d93e1b] to-[#7c2d12]' },
    { label: 'Open Source', sub: 'GitHub Stars', query: 'tailwindcss', icon: FiCompass, bg: 'from-[#0f766e] to-[#064e3b]' }
];

function loadBookmarks() {
    try {
        const raw = localStorage.getItem(BOOKMARKS_KEY);
        const parsed = raw ? JSON.parse(raw) : null;
        return Array.isArray(parsed) && parsed.length ? parsed : DEFAULT_BOOKMARKS;
    } catch {
        return DEFAULT_BOOKMARKS;
    }
}

function makeHomeTab(id) {
    return {
        id,
        title: 'New Tab',
        address: 'swaran://home',
        history: [{ mode: 'home', address: 'swaran://home', title: 'New Tab' }],
        historyIndex: 0,
        mode: 'home', // 'home' | 'search' | 'reader'
        loading: false,
        error: '',
        data: null
    };
}

function isUrlInput(raw = '') {
    return /^https?:\/\//i.test(raw.trim()) || /^[a-z0-9-]+(\.[a-z0-9-]+)+\//i.test(raw.trim());
}

export default function Browser() {
    const toast = useToast();

    const [tabs, setTabs] = useState(() => [makeHomeTab(1)]);
    const [activeTabId, setActiveTabId] = useState(1);
    const [nextId, setNextId] = useState(2);
    const [omnibox, setOmnibox] = useState('');
    const [bookmarks, setBookmarks] = useState(loadBookmarks);
    const [feed, setFeed] = useState({ hn: [], devto: [] });
    const [feedLoading, setFeedLoading] = useState(true);

    const activeTab = tabs.find((t) => t.id === activeTabId) || tabs[0];

    useEffect(() => {
        apiFetch('/media/browse-feed')
            .then((d) => setFeed({ hn: d?.hn || [], devto: d?.devto || [] }))
            .catch(() => {})
            .finally(() => setFeedLoading(false));
    }, []);

    const updateTab = useCallback((id, patch) => {
        setTabs((prev) => prev.map((t) => (t.id === id ? (typeof patch === 'function' ? patch(t) : { ...t, ...patch }) : t)));
    }, []);

    const pushHistory = (tab, entry) => {
        const sliced = tab.history.slice(0, tab.historyIndex + 1);
        const next = [...sliced, entry].slice(-20);
        return { history: next, historyIndex: next.length - 1 };
    };

    const runEntry = useCallback(async (tabId, entry, recordHistory = true) => {
        updateTab(tabId, (t) => ({
            ...t,
            mode: entry.mode,
            address: entry.address,
            title: entry.title,
            loading: entry.mode !== 'home',
            error: '',
            data: entry.mode === 'home' ? null : t.data,
            ...(recordHistory ? pushHistory(t, entry) : {})
        }));

        if (entry.mode === 'home') {
            setOmnibox('');
            return;
        }
        setOmnibox(entry.address.startsWith('swaran://') ? (entry.query || '') : entry.address);

        try {
            let data;
            if (entry.mode === 'search') {
                data = await apiFetch(`/media/browse-search?q=${encodeURIComponent(entry.query)}`);
                updateTab(tabId, { loading: false, data, title: `${entry.query} — Search` });
            } else if (entry.mode === 'reader' && entry.kind && entry.sourceId) {
                data = await apiFetch(`/media/browse-item?kind=${encodeURIComponent(entry.kind)}&id=${encodeURIComponent(entry.sourceId)}`);
                updateTab(tabId, { loading: false, data, title: data.title || entry.title, address: data.url || entry.address });
                setOmnibox(data.url || entry.address);
            } else if (entry.mode === 'reader' && entry.url) {
                data = await apiFetch(`/media/reader?url=${encodeURIComponent(entry.url)}`);
                updateTab(tabId, { loading: false, data, title: data.title || entry.title, address: data.url || entry.url });
            }
        } catch (err) {
            updateTab(tabId, { loading: false, error: err.message || 'Could not load content from source' });
        }
    }, [updateTab]);

    const handleNavigate = (e) => {
        e.preventDefault();
        const raw = omnibox.trim();
        if (!raw) {
            runEntry(activeTab.id, { mode: 'home', address: 'swaran://home', title: 'New Tab' });
            return;
        }
        if (isUrlInput(raw)) {
            const url = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
            runEntry(activeTab.id, {
                mode: 'reader',
                address: url,
                url,
                title: url.replace(/^https?:\/\//, '').slice(0, 28)
            });
            return;
        }
        runEntry(activeTab.id, {
            mode: 'search',
            query: raw,
            address: `swaran://search?q=${encodeURIComponent(raw)}`,
            title: `${raw} — Search`
        });
    };

    const handleBack = () => {
        if (!activeTab || activeTab.historyIndex <= 0) return;
        const idx = activeTab.historyIndex - 1;
        const entry = activeTab.history[idx];
        updateTab(activeTab.id, { historyIndex: idx });
        runEntry(activeTab.id, entry, false);
    };

    const handleForward = () => {
        if (!activeTab || activeTab.historyIndex >= activeTab.history.length - 1) return;
        const idx = activeTab.historyIndex + 1;
        const entry = activeTab.history[idx];
        updateTab(activeTab.id, { historyIndex: idx });
        runEntry(activeTab.id, entry, false);
    };

    const handleReload = () => {
        const entry = activeTab?.history[activeTab.historyIndex];
        if (entry) runEntry(activeTab.id, entry, false);
    };

    const addNewTab = () => {
        const id = nextId;
        setNextId((n) => n + 1);
        setTabs((prev) => [...prev, makeHomeTab(id)]);
        setActiveTabId(id);
        setOmnibox('');
    };

    const closeTab = (e, id) => {
        e.stopPropagation();
        if (tabs.length === 1) {
            const fresh = makeHomeTab(nextId);
            setNextId((n) => n + 1);
            setTabs([fresh]);
            setActiveTabId(fresh.id);
            setOmnibox('');
            return;
        }
        const remaining = tabs.filter((t) => t.id !== id);
        setTabs(remaining);
        if (activeTabId === id) {
            const target = remaining[remaining.length - 1];
            setActiveTabId(target.id);
            setOmnibox(target.mode === 'home' ? '' : target.address);
        }
    };

    const toggleBookmark = () => {
        if (!activeTab || activeTab.mode === 'home') return;
        const label = (activeTab.title || '').replace(' — Search', '').slice(0, 24);
        const entry = activeTab.history[activeTab.historyIndex];
        if (!entry) return;

        const exists = bookmarks.some((b) => b.label === label);
        const next = exists
            ? bookmarks.filter((b) => b.label !== label)
            : [
                {
                    label,
                    type: entry.mode === 'search' ? 'search' : entry.kind || 'url',
                    value: entry.mode === 'search' ? entry.query : (entry.sourceId || entry.url)
                },
                ...bookmarks
            ].slice(0, 10);
        setBookmarks(next);
        localStorage.setItem(BOOKMARKS_KEY, JSON.stringify(next));
        toast.success(exists ? 'Bookmark removed' : `Bookmarked "${label}"`);
    };

    const openBookmark = (bm) => {
        if (bm.type === 'search') {
            runEntry(activeTab.id, {
                mode: 'search',
                query: bm.value,
                address: `swaran://search?q=${encodeURIComponent(bm.value)}`,
                title: `${bm.value} — Search`
            });
        } else if (bm.type === 'wiki' || bm.type === 'devto' || bm.type === 'hn') {
            runEntry(activeTab.id, {
                mode: 'reader',
                kind: bm.type,
                sourceId: bm.value,
                address: `swaran://read/${bm.type}/${bm.value}`,
                title: bm.label
            });
        } else {
            runEntry(activeTab.id, {
                mode: 'reader',
                url: bm.value,
                address: bm.value,
                title: bm.label
            });
        }
    };

    const openItem = (item) => {
        runEntry(activeTab.id, {
            mode: 'reader',
            kind: item.kind,
            sourceId: item.sourceId,
            address: item.url || `swaran://read/${item.kind}/${item.sourceId}`,
            title: item.title
        });
    };

    const isBookmarked = activeTab && activeTab.mode !== 'home'
        && bookmarks.some((b) => b.label === (activeTab.title || '').replace(' — Search', '').slice(0, 24));

    return (
        <div className="max-w-[1400px] mx-auto px-2 sm:px-4 pt-2 pb-16">
            {/* REAL BROWSER WINDOW SHELL */}
            <div className="rounded-[26px] border-2 border-line bg-surface card-shadow overflow-hidden flex flex-col min-h-[calc(100vh-120px)]">
                {/* 1. TAB BAR */}
                <div className="bg-subtle border-b border-line px-3 pt-2.5 flex items-end gap-1.5 overflow-x-auto no-scrollbar">
                    <div className="flex items-center gap-1.5 pr-3 pb-2 shrink-0">
                        <span className="w-3 h-3 rounded-full bg-[#ff5f57]" />
                        <span className="w-3 h-3 rounded-full bg-[#febc2e]" />
                        <span className="w-3 h-3 rounded-full bg-[#28c840]" />
                        <span className="ml-2 text-[11px] font-extrabold tracking-tight text-muted hidden sm:inline">
                            Swaran Browser
                        </span>
                    </div>

                    {tabs.map((tab) => {
                        const active = tab.id === activeTabId;
                        return (
                            <div
                                key={tab.id}
                                role="button"
                                tabIndex={0}
                                onClick={() => {
                                    setActiveTabId(tab.id);
                                    setOmnibox(tab.mode === 'home' ? '' : (tab.history[tab.historyIndex]?.query || tab.address));
                                }}
                                onKeyDown={(e) => e.key === 'Enter' && setActiveTabId(tab.id)}
                                className={`group flex items-center gap-2 min-w-[130px] max-w-[220px] px-3.5 py-2 rounded-t-xl text-xs font-bold border-x border-t transition cursor-pointer shrink-0 ${
                                    active
                                        ? 'bg-surface text-ink border-line -mb-px pb-2.5'
                                        : 'bg-subtle/40 text-muted border-transparent hover:bg-surface/60'
                                }`}
                            >
                                <FiGlobe className={`w-3.5 h-3.5 shrink-0 ${active ? 'text-teal' : 'text-muted'}`} />
                                <span className="truncate flex-1">{tab.title}</span>
                                <button
                                    type="button"
                                    onClick={(e) => closeTab(e, tab.id)}
                                    aria-label="Close tab"
                                    className="p-0.5 rounded-full hover:bg-line text-muted hover:text-ink"
                                >
                                    <FiX className="w-3 h-3" />
                                </button>
                            </div>
                        );
                    })}

                    <button
                        type="button"
                        onClick={addNewTab}
                        title="New tab"
                        aria-label="New tab"
                        className="mb-1.5 ml-1 w-7 h-7 rounded-full hover:bg-line text-ink flex items-center justify-center shrink-0 transition"
                    >
                        <FiPlus className="w-4 h-4" />
                    </button>
                </div>

                {/* 2. TOOLBAR & OMNIBOX */}
                <div className="px-3 sm:px-4 py-2.5 bg-surface border-b border-line flex items-center gap-2">
                    <button
                        type="button"
                        onClick={handleBack}
                        disabled={!activeTab || activeTab.historyIndex <= 0}
                        aria-label="Back"
                        className="w-8 h-8 rounded-full hover:bg-subtle disabled:opacity-35 flex items-center justify-center text-ink transition"
                    >
                        <FiArrowLeft className="w-4 h-4" />
                    </button>
                    <button
                        type="button"
                        onClick={handleForward}
                        disabled={!activeTab || activeTab.historyIndex >= activeTab.history.length - 1}
                        aria-label="Forward"
                        className="w-8 h-8 rounded-full hover:bg-subtle disabled:opacity-35 flex items-center justify-center text-ink transition"
                    >
                        <FiArrowRight className="w-4 h-4" />
                    </button>
                    <button
                        type="button"
                        onClick={handleReload}
                        aria-label="Reload"
                        className="w-8 h-8 rounded-full hover:bg-subtle flex items-center justify-center text-ink transition"
                    >
                        <FiRotateCw className={`w-3.5 h-3.5 ${activeTab?.loading ? 'animate-spin' : ''}`} />
                    </button>

                    <form onSubmit={handleNavigate} className="flex-1 flex items-center h-10 px-3.5 rounded-full bg-subtle border-2 border-transparent focus-within:border-teal focus-within:bg-surface transition gap-2">
                        <FiShield className="w-3.5 h-3.5 text-teal shrink-0" title="Safe Reader Mode — external data fetched securely via Samvaad backend" />
                        <input
                            type="text"
                            value={omnibox}
                            onChange={(e) => setOmnibox(e.target.value)}
                            placeholder="Search with Swaran Browser or paste any https:// article URL..."
                            className="flex-1 min-w-0 bg-transparent text-sm text-ink placeholder:text-muted outline-none"
                        />
                        {omnibox && (
                            <button type="button" onClick={() => setOmnibox('')} aria-label="Clear address" className="text-muted hover:text-ink">
                                <FiX className="w-3.5 h-3.5" />
                            </button>
                        )}
                        <button type="submit" aria-label="Go" className="text-teal hover:opacity-80">
                            <FiSearch className="w-4 h-4" />
                        </button>
                    </form>

                    <button
                        type="button"
                        onClick={toggleBookmark}
                        disabled={!activeTab || activeTab.mode === 'home'}
                        title="Bookmark page"
                        aria-label="Bookmark page"
                        className={`w-8 h-8 rounded-full hover:bg-subtle disabled:opacity-35 flex items-center justify-center transition ${
                            isBookmarked ? 'text-amber' : 'text-muted hover:text-ink'
                        }`}
                    >
                        <FiStar className={`w-4 h-4 ${isBookmarked ? 'fill-current' : ''}`} />
                    </button>

                    {activeTab?.data?.url && (
                        <a
                            href={activeTab.data.url}
                            target="_blank"
                            rel="noreferrer"
                            title="Open original source"
                            aria-label="Open original source"
                            className="hidden sm:flex w-8 h-8 rounded-full hover:bg-subtle items-center justify-center text-muted hover:text-ink transition"
                        >
                            <FiExternalLink className="w-4 h-4" />
                        </a>
                    )}
                </div>

                {/* 3. BOOKMARKS BAR */}
                <div className="px-4 py-1.5 bg-subtle/40 border-b border-line/70 flex items-center gap-2 overflow-x-auto no-scrollbar">
                    <button
                        type="button"
                        onClick={() => runEntry(activeTab.id, { mode: 'home', address: 'swaran://home', title: 'New Tab' })}
                        className="px-2.5 py-1 rounded-lg hover:bg-surface text-[11px] font-bold text-ink shrink-0"
                    >
                        Home
                    </button>
                    <span className="w-px h-3.5 bg-line shrink-0" />
                    {bookmarks.map((bm) => (
                        <button
                            key={bm.label}
                            type="button"
                            onClick={() => openBookmark(bm)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg hover:bg-surface text-[11px] font-semibold text-muted hover:text-ink shrink-0 transition"
                        >
                            <FiStar className="w-3 h-3 text-amber" /> {bm.label}
                        </button>
                    ))}
                </div>

                {/* 4. BROWSER VIEWPORT */}
                <div className="flex-1 overflow-y-auto p-5 sm:p-8 bg-canvas/40">
                    {activeTab?.loading ? (
                        <div className="py-24"><Spinner size="lg" label="Fetching from external source..." /></div>
                    ) : activeTab?.error ? (
                        <div className="max-w-lg mx-auto py-16 text-center space-y-4">
                            <p className="font-display text-xl font-bold text-ink">Couldn&apos;t load that page</p>
                            <p className="text-sm text-muted">{activeTab.error}</p>
                            <div className="flex justify-center gap-3">
                                <button
                                    type="button"
                                    onClick={() => runEntry(activeTab.id, { mode: 'home', address: 'swaran://home', title: 'New Tab' })}
                                    className="px-4 py-2 rounded-full bg-subtle text-ink text-xs font-bold"
                                >
                                    Back Home
                                </button>
                                {activeTab.address?.startsWith('http') && (
                                    <a
                                        href={activeTab.address}
                                        target="_blank"
                                        rel="noreferrer"
                                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-teal-fill text-white text-xs font-bold"
                                    >
                                        Open external site <FiExternalLink className="w-3.5 h-3.5" />
                                    </a>
                                )}
                            </div>
                        </div>
                    ) : activeTab?.mode === 'search' && activeTab.data ? (
                        /* MULTI-SOURCE SEARCH RESULTS */
                        <div className="max-w-5xl mx-auto grid lg:grid-cols-12 gap-6">
                            <div className="lg:col-span-8 space-y-4">
                                <p className="text-xs font-bold text-muted">
                                    Showing results from Wikipedia, DuckDuckGo, Dev.to &amp; Hacker News for <strong className="text-ink">&ldquo;{activeTab.data.query}&rdquo;</strong>
                                </p>

                                {activeTab.data.instantAnswer && (
                                    <div className="rounded-2xl bg-surface border-2 border-teal/40 p-5 space-y-2 card-shadow">
                                        <span className="text-[10px] font-extrabold uppercase tracking-wider text-teal">
                                            Instant Answer · {activeTab.data.instantAnswer.source}
                                        </span>
                                        <h2 className="font-display text-xl font-bold text-ink">{activeTab.data.instantAnswer.heading}</h2>
                                        <p className="text-sm text-ink/90 leading-relaxed">{activeTab.data.instantAnswer.text}</p>
                                    </div>
                                )}

                                {(activeTab.data.results || []).length === 0 ? (
                                    <p className="text-sm text-muted py-8">No results found. Try another query.</p>
                                ) : (
                                    <div className="space-y-3">
                                        {activeTab.data.results.map((r) => (
                                            <article
                                                key={r.id}
                                                onClick={() => openItem(r)}
                                                role="button"
                                                tabIndex={0}
                                                onKeyDown={(e) => e.key === 'Enter' && openItem(r)}
                                                className="rounded-2xl bg-surface border border-line hover:border-teal p-4 card-shadow cursor-pointer transition space-y-1.5"
                                            >
                                                <div className="flex items-center justify-between gap-2">
                                                    <span className="text-[10px] font-extrabold uppercase tracking-wider text-teal">
                                                        {r.source} · Read inside Swaran Browser
                                                    </span>
                                                    <a
                                                        href={r.url}
                                                        target="_blank"
                                                        rel="noreferrer"
                                                        onClick={(e) => e.stopPropagation()}
                                                        className="text-muted hover:text-ink"
                                                        title="Open source"
                                                    >
                                                        <FiExternalLink className="w-3.5 h-3.5" />
                                                    </a>
                                                </div>
                                                <h3 className="font-display font-bold text-base text-ink hover:text-teal transition">
                                                    {r.title}
                                                </h3>
                                                <p className="text-xs sm:text-sm text-muted line-clamp-2 leading-relaxed">{r.snippet}</p>
                                            </article>
                                        ))}
                                    </div>
                                )}
                            </div>

                            {/* GitHub Repositories Side Panel */}
                            <aside className="lg:col-span-4 space-y-3">
                                <p className="text-xs font-extrabold uppercase tracking-wider text-muted flex items-center gap-1.5">
                                    <FiCode className="w-3.5 h-3.5" /> Top GitHub Repos
                                </p>
                                {(activeTab.data.repos || []).length === 0 ? (
                                    <p className="text-xs text-muted">No repositories matched.</p>
                                ) : (
                                    activeTab.data.repos.map((repo) => (
                                        <a
                                            key={repo.id}
                                            href={repo.url}
                                            target="_blank"
                                            rel="noreferrer"
                                            className="block rounded-2xl bg-surface border border-line hover:border-accent p-4 space-y-1.5 card-shadow transition"
                                        >
                                            <p className="text-sm font-bold text-ink truncate">{repo.name}</p>
                                            <p className="text-xs text-muted line-clamp-2">{repo.description}</p>
                                            <p className="text-[11px] font-bold text-accent">
                                                ★ {formatCount(repo.stars)} · {repo.language}
                                            </p>
                                        </a>
                                    ))
                                )}
                            </aside>
                        </div>
                    ) : activeTab?.mode === 'reader' && activeTab.data ? (
                        /* CLEAN IN-APP ARTICLE READER */
                        <article className="max-w-3xl mx-auto rounded-[28px] bg-surface border-2 border-line p-6 sm:p-10 space-y-6 card-shadow">
                            <div className="space-y-2 border-b border-line pb-5">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-teal-soft text-teal text-[10px] font-extrabold uppercase tracking-wider">
                                        <FiBookOpen className="w-3 h-3" /> {activeTab.data.source} · Swaran Reader
                                    </span>
                                    {activeTab.data.url && (
                                        <a
                                            href={activeTab.data.url}
                                            target="_blank"
                                            rel="noreferrer"
                                            className="inline-flex items-center gap-1.5 text-xs font-bold text-muted hover:text-ink"
                                        >
                                            View Original <FiExternalLink className="w-3.5 h-3.5" />
                                        </a>
                                    )}
                                </div>
                                <h1 className="font-display text-2xl sm:text-4xl font-black text-ink leading-tight">
                                    {activeTab.data.title}
                                </h1>
                                {activeTab.data.subtitle && (
                                    <p className="text-sm font-semibold text-muted">{activeTab.data.subtitle}</p>
                                )}
                            </div>

                            {activeTab.data.thumbnail && (
                                <img src={activeTab.data.thumbnail} alt="" className="w-full max-h-80 object-cover rounded-2xl border border-line" />
                            )}

                            <div className="space-y-4 text-[15px] leading-[1.75] text-ink/95">
                                {(activeTab.data.paragraphs || []).length > 0 ? (
                                    activeTab.data.paragraphs.map((p, i) => <p key={i}>{p}</p>)
                                ) : (
                                    <p className="text-muted text-sm">No text body provided — view comments below or open original source.</p>
                                )}
                            </div>

                            {/* Hacker News Discussion Comments */}
                            {Array.isArray(activeTab.data.comments) && activeTab.data.comments.length > 0 && (
                                <section className="pt-6 border-t border-line space-y-4">
                                    <h2 className="font-display font-bold text-lg text-ink flex items-center gap-2">
                                        <FiMessageSquare className="w-4 h-4 text-accent" /> Top Discussion ({activeTab.data.comments.length})
                                    </h2>
                                    <div className="space-y-3">
                                        {activeTab.data.comments.map((c) => (
                                            <div key={c.id} className="rounded-2xl bg-subtle/60 border border-line/70 p-4 space-y-1">
                                                <p className="text-xs font-extrabold text-accent">@{c.author}</p>
                                                <p className="text-sm text-ink/90 leading-relaxed">{c.text}</p>
                                            </div>
                                        ))}
                                    </div>
                                </section>
                            )}
                        </article>
                    ) : (
                        /* BRANDED NEW TAB HOME ("Swaran Browser") */
                        <div className="max-w-5xl mx-auto space-y-10 pt-4">
                            <div className="text-center space-y-4">
                                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-teal-soft text-teal text-[11px] font-extrabold uppercase tracking-[0.2em]">
                                    <FiGlobe className="w-3.5 h-3.5" /> Built Inside Samvaad
                                </span>
                                <h1 className="font-display text-4xl sm:text-6xl font-black tracking-tight text-ink">
                                    Swaran <span className="text-teal">Browser</span>
                                </h1>
                                <p className="text-sm text-muted max-w-md mx-auto">
                                    Search Wikipedia, Dev.to, Hacker News, GitHub, and public HTTPS articles — fetched live and displayed cleanly right here.
                                </p>

                                <form onSubmit={handleNavigate} className="max-w-2xl mx-auto pt-2">
                                    <div className="flex items-center gap-2 p-2 pl-5 rounded-full bg-surface border-2 border-line focus-within:border-teal card-shadow transition">
                                        <FiSearch className="w-5 h-5 text-muted shrink-0" />
                                        <input
                                            type="text"
                                            value={omnibox}
                                            onChange={(e) => setOmnibox(e.target.value)}
                                            placeholder="Ask anything, search topics, or paste https://..."
                                            className="flex-1 min-w-0 bg-transparent text-base text-ink placeholder:text-muted outline-none"
                                        />
                                        <button
                                            type="submit"
                                            className="px-6 py-2.5 rounded-full bg-teal-fill text-white text-sm font-extrabold hover:opacity-92 transition shrink-0"
                                        >
                                            Search
                                        </button>
                                    </div>
                                </form>
                            </div>

                            {/* Speed Dials */}
                            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
                                {SPEED_DIALS.map((d) => {
                                    const Icon = d.icon;
                                    return (
                                        <button
                                            key={d.label}
                                            type="button"
                                            onClick={() => runEntry(activeTab.id, {
                                                mode: 'search',
                                                query: d.query,
                                                address: `swaran://search?q=${encodeURIComponent(d.query)}`,
                                                title: `${d.query} — Search`
                                            })}
                                            className={`rounded-2xl p-4 text-left text-white bg-gradient-to-br ${d.bg} hover:-translate-y-0.5 transition card-shadow space-y-3`}
                                        >
                                            <Icon className="w-5 h-5 opacity-90" />
                                            <div>
                                                <p className="font-display font-bold text-sm">{d.label}</p>
                                                <p className="text-[11px] text-white/75">{d.sub}</p>
                                            </div>
                                        </button>
                                    );
                                })}
                            </div>

                            {/* Live External Feeds (Hacker News + Dev.to) */}
                            {feedLoading ? (
                                <Spinner size="sm" label="Loading live web stories..." />
                            ) : (
                                <div className="grid lg:grid-cols-2 gap-6">
                                    <section className="space-y-3">
                                        <h2 className="font-display text-lg font-black text-ink">Trending on Dev.to</h2>
                                        <div className="space-y-2.5">
                                            {feed.devto.slice(0, 5).map((item) => (
                                                <button
                                                    key={item.id}
                                                    type="button"
                                                    onClick={() => openItem(item)}
                                                    className="w-full flex items-center gap-3 p-3 rounded-2xl bg-surface border border-line hover:border-teal text-left card-shadow transition"
                                                >
                                                    {item.thumbnail && (
                                                        <img src={item.thumbnail} alt="" loading="lazy" className="w-20 h-14 rounded-xl object-cover shrink-0 bg-subtle" />
                                                    )}
                                                    <div className="min-w-0 flex-1">
                                                        <p className="text-sm font-bold text-ink line-clamp-2 leading-snug">{item.title}</p>
                                                        <p className="text-[11px] text-muted truncate mt-1">{item.snippet}</p>
                                                    </div>
                                                </button>
                                            ))}
                                        </div>
                                    </section>

                                    <section className="space-y-3">
                                        <h2 className="font-display text-lg font-black text-ink">Hacker News Front Page</h2>
                                        <div className="space-y-2.5">
                                            {feed.hn.slice(0, 6).map((item) => (
                                                <button
                                                    key={item.id}
                                                    type="button"
                                                    onClick={() => openItem(item)}
                                                    className="w-full p-3.5 rounded-2xl bg-surface border border-line hover:border-accent text-left card-shadow transition"
                                                >
                                                    <p className="text-sm font-bold text-ink line-clamp-2 leading-snug">{item.title}</p>
                                                    <p className="text-[11px] text-muted mt-1">{item.snippet}</p>
                                                </button>
                                            ))}
                                        </div>
                                    </section>
                                </div>
                            )}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}

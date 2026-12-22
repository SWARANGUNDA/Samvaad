import { useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    FiHome,
    FiSearch,
    FiPlay,
    FiPause,
    FiShuffle,
    FiCheck,
    FiPlusCircle,
    FiPlus,
    FiEdit2,
    FiTrash2,
    FiRadio,
    FiMessageSquare,
    FiMusic,
    FiChevronLeft,
    FiSidebar,
    FiX,
    FiClock,
    FiUploadCloud
} from 'react-icons/fi';
import { apiFetch, formatCount } from '../config/api';
import { useAuth } from '../context/AuthContext';
import { useMusic } from '../context/MusicContext';
import { useToast } from '../context/ToastContext';
import AlbumCover from '../components/AlbumCover';
import { getCoverTheme } from '../utils/musicThemes';
import MusicLibrarySidebar from '../components/MusicLibrarySidebar';
import NowPlayingPanel from '../components/NowPlayingPanel';
import { PlaylistFormModal, AddToPlaylistModal, AddTracksPickerModal } from '../components/PlaylistModals';
import CreatePostModal from '../components/CreatePostModal';
import DialogueDrawer from '../components/DialogueDrawer';
import Avatar from '../components/ui/Avatar';
import { Spinner, EmptyState } from '../components/ui/Feedback';

function classifyTrack(track) {
    const text = `${track?.songTitle || ''} ${track?.caption || ''}`.toLowerCase();
    if (text.includes('podcast') || text.includes('ep.') || text.includes('episode')) return 'podcast';
    if (text.includes('audiobook') || text.includes('ch.') || text.includes('chapter')) return 'audiobook';
    return 'music';
}

function EqualizerBars() {
    return (
        <span className="inline-flex items-end gap-0.5 h-3.5" aria-hidden="true">
            <span className="w-[3px] h-2 bg-[#1db954] animate-pulse rounded-full" />
            <span className="w-[3px] h-3.5 bg-[#1db954] animate-bounce rounded-full" />
            <span className="w-[3px] h-2.5 bg-[#1db954] animate-pulse rounded-full" />
        </span>
    );
}

export default function Music() {
    const { user } = useAuth();
    const isAdmin = Boolean(user?.isAdmin);
    const music = useMusic();
    const toast = useToast();
    const navigate = useNavigate();

    const [tracks, setTracks] = useState([]);
    const [playlists, setPlaylists] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    // Spotify desktop workspace UI state
    const [sidebarCollapsed, setSidebarCollapsed] = useState(true); // Sleek rail by default like screenshot
    const [mobileLibraryOpen, setMobileLibraryOpen] = useState(false);
    const [view, setView] = useState({ type: 'home' }); // home | liked | playlist | artist | all
    const [homeFilter, setHomeFilter] = useState('All'); // All | Music | Podcasts | Audiobooks
    const [searchQuery, setSearchQuery] = useState('');

    // Modals & drawers
    const [uploadOpen, setUploadOpen] = useState(false);
    const [playlistModal, setPlaylistModal] = useState(null); // null | { mode: 'create' | 'edit', initial? }
    const [addTrackModal, setAddTrackModal] = useState(null); // track object to add to playlists
    const [pickerPlaylist, setPickerPlaylist] = useState(null); // playlist object to bulk-add tracks
    const [notesTrack, setNotesTrack] = useState(null);

    const loadAll = useCallback(async () => {
        setLoading(true);
        setError('');
        try {
            const [trackData, playlistData] = await Promise.all([
                apiFetch('/posts?category=Music&sort=recent&limit=50'),
                apiFetch('/playlists')
            ]);
            setTracks(Array.isArray(trackData) ? trackData.filter((t) => t.mediaUrl) : []);
            setPlaylists(Array.isArray(playlistData) ? playlistData : []);
        } catch (err) {
            setError(err.message || 'Could not load Music workspace');
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => { loadAll(); }, [loadAll]);

    // Sync Liked status when toggled from bottom player bar
    useEffect(() => {
        const onSaved = (e) => {
            const { postId, saved } = e.detail || {};
            if (!postId) return;
            setTracks((prev) => prev.map((t) => (t.id === postId ? { ...t, isSaved: saved } : t)));
            setPlaylists((prev) => prev.map((pl) => ({
                ...pl,
                tracks: (pl.tracks || []).map((t) => (t.id === postId ? { ...t, isSaved: saved } : t))
            })));
        };
        const onOpenLyrics = () => {
            if (music?.currentTrack) setNotesTrack(music.currentTrack);
        };
        window.addEventListener('samvaad:track-saved', onSaved);
        window.addEventListener('samvaad:open-lyrics', onOpenLyrics);
        return () => {
            window.removeEventListener('samvaad:track-saved', onSaved);
            window.removeEventListener('samvaad:open-lyrics', onOpenLyrics);
        };
    }, [music?.currentTrack]);

    const likedTracks = useMemo(() => tracks.filter((t) => t.isSaved), [tracks]);

    const artists = useMemo(() => {
        const map = new Map();
        for (const t of tracks) {
            if (!t.User?.id) continue;
            const existing = map.get(t.User.id);
            if (existing) {
                existing.trackCount += 1;
            } else {
                map.set(t.User.id, { ...t.User, trackCount: 1 });
            }
        }
        return [...map.values()];
    }, [tracks]);

    const filteredTracksByPill = useMemo(() => {
        if (homeFilter === 'All') return tracks;
        const target = homeFilter === 'Music' ? 'music' : homeFilter === 'Podcasts' ? 'podcast' : 'audiobook';
        return tracks.filter((t) => classifyTrack(t) === target);
    }, [tracks, homeFilter]);

    const filteredPlaylistsByPill = useMemo(() => {
        if (homeFilter === 'All') return playlists;
        const target = homeFilter === 'Music' ? 'playlist' : homeFilter === 'Podcasts' ? 'podcast' : 'audiobook';
        return playlists.filter((p) => p.category === target);
    }, [playlists, homeFilter]);

    const activePlaylist = useMemo(
        () => (view.type === 'playlist' ? playlists.find((p) => p.id === view.id) || null : null),
        [view, playlists]
    );

    const activeArtist = useMemo(
        () => (view.type === 'artist' ? artists.find((a) => a.id === view.userId) || null : null),
        [view, artists]
    );

    const searchMatches = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        if (!q) return null;
        return {
            tracks: tracks.filter((t) => `${t.songTitle || ''} ${t.caption || ''} ${t.User?.username || ''}`.toLowerCase().includes(q)),
            playlists: playlists.filter((p) => `${p.title || ''} ${p.description || ''} ${p.Owner?.username || ''}`.toLowerCase().includes(q))
        };
    }, [searchQuery, tracks, playlists]);

    // Quick-access 2x4 tiles (exact match to Spotify screenshot)
    const quickTiles = useMemo(() => {
        const items = [{ kind: 'liked', id: 'liked', title: 'Liked Songs', tracks: likedTracks }];
        for (const pl of filteredPlaylistsByPill) {
            if (items.length >= 8) break;
            items.push({ kind: 'playlist', id: pl.id, title: pl.title, playlist: pl, tracks: pl.tracks || [] });
        }
        for (const t of filteredTracksByPill) {
            if (items.length >= 8) break;
            items.push({ kind: 'track', id: `t-${t.id}`, title: t.songTitle || 'Untitled', track: t, tracks: [t] });
        }
        return items.slice(0, 8);
    }, [likedTracks, filteredPlaylistsByPill, filteredTracksByPill]);

    const spotlightTrack = useMemo(() => {
        if (!filteredTracksByPill.length) return null;
        return [...filteredTracksByPill].sort((a, b) => (b.viewsCount || 0) - (a.viewsCount || 0))[0];
    }, [filteredTracksByPill]);

    const handleToggleLike = async (track, e) => {
        if (e) e.stopPropagation();
        try {
            const res = await apiFetch(`/posts/${track.id}/save`, { method: 'POST' });
            setTracks((prev) => prev.map((t) => (t.id === track.id ? { ...t, isSaved: res.saved } : t)));
            setPlaylists((prev) => prev.map((pl) => ({
                ...pl,
                tracks: (pl.tracks || []).map((t) => (t.id === track.id ? { ...t, isSaved: res.saved } : t))
            })));
            music?.updateTrackMeta(track.id, { isSaved: res.saved });
            toast.success(res.saved ? 'Added to Liked Songs' : 'Removed from Liked Songs');
        } catch (err) {
            toast.error(err.message);
        }
    };

    const handleStartParty = async (track, e) => {
        if (e) e.stopPropagation();
        if (!track) return;
        try {
            const party = await apiFetch('/parties', {
                method: 'POST',
                body: { title: track.songTitle || 'Listening Session', postId: track.id }
            });
            toast.success('Listening Party is live!');
            navigate(`/parties/${party.code}`);
        } catch (err) {
            toast.error(err.message);
        }
    };

    const handlePlayList = (list, label, e) => {
        if (e) e.stopPropagation();
        if (!list?.length) {
            toast.info('No tracks in this collection yet.');
            return;
        }
        const activeHere = music?.contextLabel === label && list.some((t) => t.id === music?.currentTrack?.id);
        if (activeHere) {
            music?.togglePlay();
            return;
        }
        music?.playTrack(list[0], list, label);
    };

    const handleShuffleList = (list, label) => {
        if (!list?.length) return;
        const pick = list[Math.floor(Math.random() * list.length)];
        if (!music?.shuffle) music?.toggleShuffle();
        music?.playTrack(pick, list, label);
    };

    const handlePlaylistUpdated = (updated) => {
        setPlaylists((prev) => {
            const exists = prev.some((p) => p.id === updated.id);
            return exists ? prev.map((p) => (p.id === updated.id ? updated : p)) : [...prev, updated];
        });
        if (pickerPlaylist?.id === updated.id) setPickerPlaylist(updated);
    };

    const handleDeletePlaylist = async (playlist) => {
        const { confirm } = toast;
        const ok = await confirm({
            title: `Delete "${playlist.title}"?`,
            message: 'This removes the playlist from your library (the original tracks stay on Samvaad).',
            confirmLabel: 'Delete',
            danger: true
        });
        if (!ok) return;
        try {
            await apiFetch(`/playlists/${playlist.id}`, { method: 'DELETE' });
            setPlaylists((prev) => prev.filter((p) => p.id !== playlist.id));
            setView({ type: 'home' });
            toast.success(`Deleted "${playlist.title}"`);
        } catch (err) {
            toast.error(err.message);
        }
    };

    const handleRemoveTrackFromPlaylist = async (playlist, track, e) => {
        e.stopPropagation();
        try {
            const res = await apiFetch(`/playlists/${playlist.id}/tracks/${track.id}`, { method: 'DELETE' });
            if (res.playlist) handlePlaylistUpdated(res.playlist);
            toast.success('Removed from playlist');
        } catch (err) {
            toast.error(err.message);
        }
    };

    const renderTrackTable = (list, contextLabel, removablePlaylist = null) => (
        <div className="rounded-xl overflow-hidden bg-surface/60 dark:bg-transparent">
            <div className="grid grid-cols-12 gap-3 px-3 sm:px-4 py-2 border-b border-line dark:border-white/10 text-[11px] font-bold uppercase tracking-wider text-muted">
                <div className="col-span-1 text-center">#</div>
                <div className="col-span-7 sm:col-span-5">Title</div>
                <div className="hidden sm:block sm:col-span-3">Details</div>
                <div className="col-span-4 sm:col-span-3 flex items-center justify-end gap-1 pr-1">
                    <FiClock className="w-3.5 h-3.5" />
                </div>
            </div>

            <div className="divide-y divide-line/30 dark:divide-white/5">
                {list.map((track, idx) => {
                    const isCurrent = music?.currentTrack?.id === track.id;
                    const isThisPlaying = isCurrent && music?.isPlaying;
                    return (
                        <div
                            key={`${track.id}-${idx}`}
                            onClick={() => music?.playTrack(track, list, contextLabel)}
                            role="button"
                            tabIndex={0}
                            onKeyDown={(e) => e.key === 'Enter' && music?.playTrack(track, list, contextLabel)}
                            className={`group grid grid-cols-12 gap-3 items-center px-3 sm:px-4 py-2.5 rounded-lg transition cursor-pointer ${
                                isCurrent ? 'bg-[#1db954]/10 dark:bg-white/10' : 'hover:bg-subtle/80 dark:hover:bg-white/10'
                            }`}
                        >
                            <div className="col-span-1 flex items-center justify-center text-xs font-bold text-muted">
                                {isThisPlaying ? (
                                    <EqualizerBars />
                                ) : (
                                    <>
                                        <span className={`group-hover:hidden ${isCurrent ? 'text-[#15803d] dark:text-[#1db954]' : ''}`}>{idx + 1}</span>
                                        <FiPlay className="w-3.5 h-3.5 fill-current hidden group-hover:block text-ink" />
                                    </>
                                )}
                            </div>

                            <div className="col-span-7 sm:col-span-5 flex items-center gap-3 min-w-0">
                                <AlbumCover track={track} compact className="w-10 h-10 rounded-md" />
                                <div className="min-w-0">
                                    <p className={`text-sm font-semibold truncate ${isCurrent ? 'text-[#15803d] dark:text-[#1db954]' : 'text-ink'}`}>
                                        {track.songTitle || 'Untitled Track'}
                                    </p>
                                    <p className="text-xs text-muted truncate">
                                        @{track.User?.username} · {formatCount(track.viewsCount)} plays
                                    </p>
                                </div>
                            </div>

                            <div className="hidden sm:block sm:col-span-3 min-w-0">
                                <p className="text-xs text-muted truncate">{track.caption || 'Original audio'}</p>
                            </div>

                            <div className="col-span-4 sm:col-span-3 flex items-center justify-end gap-1">
                                <button
                                    type="button"
                                    onClick={(e) => handleToggleLike(track, e)}
                                    title={track.isSaved ? 'Remove from Liked Songs' : 'Save to Liked Songs'}
                                    aria-label="Like track"
                                    className={`p-1.5 rounded-full transition ${
                                        track.isSaved
                                            ? 'text-[#15803d] dark:text-[#1db954]'
                                            : 'text-muted hover:text-ink'
                                    }`}
                                >
                                    {track.isSaved ? (
                                        <span className="w-4 h-4 rounded-full bg-[#1db954] text-black flex items-center justify-center">
                                            <FiCheck className="w-2.5 h-2.5 stroke-[3]" />
                                        </span>
                                    ) : (
                                        <FiPlusCircle className="w-4 h-4" />
                                    )}
                                </button>
                                <button
                                    type="button"
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        setAddTrackModal(track);
                                    }}
                                    title="Add to playlist"
                                    aria-label="Add to playlist"
                                    className="hidden sm:flex p-1.5 rounded-full text-muted hover:text-ink transition"
                                >
                                    <FiPlus className="w-4 h-4" />
                                </button>
                                <button
                                    type="button"
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        setNotesTrack(track);
                                    }}
                                    title="Timestamped notes & AI summary"
                                    aria-label="Open track notes"
                                    className="hidden sm:flex p-1.5 rounded-full text-muted hover:text-teal transition"
                                >
                                    <FiMessageSquare className="w-4 h-4" />
                                </button>
                                <button
                                    type="button"
                                    onClick={(e) => handleStartParty(track, e)}
                                    title="Host Listening Party"
                                    aria-label="Host listening party"
                                    className="hidden md:flex p-1.5 rounded-full text-muted hover:text-[#1db954] transition"
                                >
                                    <FiRadio className="w-4 h-4" />
                                </button>
                                {removablePlaylist?.isOwner && (
                                    <button
                                        type="button"
                                        onClick={(e) => handleRemoveTrackFromPlaylist(removablePlaylist, track, e)}
                                        title="Remove from playlist"
                                        aria-label="Remove from playlist"
                                        className="p-1.5 rounded-full text-muted hover:text-danger transition"
                                    >
                                        <FiTrash2 className="w-3.5 h-3.5" />
                                    </button>
                                )}
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
    );

    const hasPlayer = Boolean(music?.currentTrack);

    // Center panel gradient wash based on current view
    const headerWash = view.type === 'liked'
        ? 'from-[#450af5]/40 via-[#3b0764]/20 to-transparent'
        : view.type === 'playlist' && activePlaylist
            ? `bg-gradient-to-b ${getCoverTheme(activePlaylist.id, activePlaylist.coverTheme).bg} opacity-35`
            : 'from-[#1db954]/20 via-[#0f766e]/10 to-transparent';

    return (
        <div
            className={`w-full px-2 sm:px-3 pt-1 flex flex-col ${
                hasPlayer ? 'pb-44 md:pb-2 md:h-[calc(100vh-170px)]' : 'pb-24 md:pb-2 md:h-[calc(100vh-92px)]'
            }`}
        >
            {/* 3-Column Spotify Desktop Shell */}
            <div className="flex-1 min-h-0 flex gap-2">
                {/* LEFT COLUMN: Your Library Rail / Sidebar */}
                <MusicLibrarySidebar
                    collapsed={sidebarCollapsed}
                    onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
                    playlists={playlists}
                    artists={artists}
                    likedCount={likedTracks.length}
                    activeView={view}
                    activeContextLabel={music?.contextLabel}
                    isPlaying={music?.isPlaying}
                    onSelectView={(next) => {
                        setSearchQuery('');
                        setView(next);
                    }}
                    onOpenCreatePlaylist={() => setPlaylistModal({ mode: 'create' })}
                    mobileOpen={mobileLibraryOpen}
                    onCloseMobile={() => setMobileLibraryOpen(false)}
                />

                {/* CENTER COLUMN: Main Spotify Stage */}
                <section className="relative flex-1 min-w-0 h-full bg-surface dark:bg-[#121212] border border-line dark:border-white/5 rounded-xl overflow-hidden flex flex-col">
                    {/* Ambient top wash */}
                    {view.type === 'playlist' && activePlaylist ? (
                        <div className={`pointer-events-none absolute inset-x-0 top-0 h-64 ${headerWash} [mask-image:linear-gradient(to_bottom,black,transparent)]`} />
                    ) : (
                        <div className={`pointer-events-none absolute inset-x-0 top-0 h-64 bg-gradient-to-b ${headerWash}`} />
                    )}

                    {/* Inner Sticky Spotify Top Bar (Home + "What do you want to play?" + Upload) */}
                    <div className="relative z-10 flex items-center justify-between gap-2.5 px-3 sm:px-5 py-3 border-b border-line/40 dark:border-white/5 shrink-0">
                        <div className="flex items-center gap-2 shrink-0">
                            <button
                                type="button"
                                onClick={() => setMobileLibraryOpen(true)}
                                aria-label="Open library"
                                className="md:hidden w-9 h-9 rounded-full bg-subtle dark:bg-[#1f1f1f] text-ink flex items-center justify-center"
                            >
                                <FiSidebar className="w-4 h-4" />
                            </button>
                            {view.type !== 'home' && (
                                <button
                                    type="button"
                                    onClick={() => { setSearchQuery(''); setView({ type: 'home' }); }}
                                    aria-label="Back to Music Home"
                                    className="w-9 h-9 rounded-full bg-subtle dark:bg-[#1f1f1f] hover:bg-line dark:hover:bg-[#2a2a2a] text-ink flex items-center justify-center transition"
                                >
                                    <FiChevronLeft className="w-5 h-5" />
                                </button>
                            )}
                            <button
                                type="button"
                                onClick={() => { setSearchQuery(''); setView({ type: 'home' }); }}
                                title="Music Home"
                                aria-label="Music Home"
                                className={`w-10 h-10 rounded-full flex items-center justify-center transition ${
                                    view.type === 'home' && !searchQuery
                                        ? 'bg-ink text-canvas dark:bg-[#282828] dark:text-white'
                                        : 'bg-subtle dark:bg-[#1f1f1f] text-muted hover:text-ink'
                                }`}
                            >
                                <FiHome className="w-5 h-5" />
                            </button>
                        </div>

                        {/* Centered Spotify Search Pill */}
                        <div className="flex-1 max-w-md relative">
                            <FiSearch className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
                            <input
                                type="text"
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                placeholder="What do you want to play?"
                                className="w-full h-10 pl-10 pr-9 rounded-full bg-subtle dark:bg-[#242424] hover:dark:bg-[#2a2a2a] border border-transparent focus:border-ink/40 dark:focus:border-white/50 text-ink placeholder:text-muted text-sm font-medium outline-none transition"
                            />
                            {searchQuery && (
                                <button
                                    type="button"
                                    onClick={() => setSearchQuery('')}
                                    aria-label="Clear search"
                                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted hover:text-ink"
                                >
                                    <FiX className="w-4 h-4" />
                                </button>
                            )}
                        </div>

                        {/* Admin-Only Upload Track + Right Panel toggle */}
                        <div className="flex items-center gap-2 shrink-0">
                            {isAdmin && (
                                <button
                                    type="button"
                                    onClick={() => setUploadOpen(true)}
                                    title="Admin: Upload music to Samvaad catalog"
                                    className="inline-flex items-center gap-1.5 h-9 px-3 sm:px-3.5 rounded-full bg-[#1db954] hover:bg-[#1ed760] text-black text-xs font-extrabold transition"
                                >
                                    <FiUploadCloud className="w-4 h-4" />
                                    <span className="hidden sm:inline">Upload Track</span>
                                </button>
                            )}
                            <button
                                type="button"
                                onClick={() => music?.setRightPanelOpen((v) => !v)}
                                title={music?.rightPanelOpen ? 'Hide Now Playing' : 'Show Now Playing'}
                                className={`hidden xl:flex w-9 h-9 rounded-full items-center justify-center transition ${
                                    music?.rightPanelOpen
                                        ? 'bg-[#1db954]/20 text-[#15803d] dark:text-[#1db954]'
                                        : 'bg-subtle dark:bg-[#1f1f1f] text-muted hover:text-ink'
                                }`}
                            >
                                <FiSidebar className="w-4 h-4 rotate-180" />
                            </button>
                        </div>
                    </div>

                    {/* Scrollable Center Stage Content */}
                    <div className="relative z-10 flex-1 overflow-y-auto no-scrollbar px-4 sm:px-6 pb-10 pt-3 space-y-7">
                        {error && (
                            <div className="rounded-xl bg-accent-soft border border-accent/30 px-4 py-3 text-sm font-semibold text-accent">
                                {error}
                            </div>
                        )}

                        {loading ? (
                            <div className="py-20"><Spinner label="Opening your music studio..." /></div>
                        ) : searchMatches ? (
                            /* INSTANT SEARCH RESULTS */
                            <div className="space-y-6">
                                <h1 className="font-display text-2xl font-bold text-ink">
                                    Results for &ldquo;{searchQuery}&rdquo;
                                </h1>
                                {searchMatches.playlists.length === 0 && searchMatches.tracks.length === 0 ? (
                                    <EmptyState
                                        icon={<FiSearch />}
                                        title="No matches found"
                                        description="Try searching another title, creator, podcast, or playlist name."
                                    />
                                ) : (
                                    <>
                                        {searchMatches.playlists.length > 0 && (
                                            <section className="space-y-3">
                                                <h2 className="font-display text-lg font-bold text-ink">Playlists &amp; Shows</h2>
                                                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                                                    {searchMatches.playlists.map((pl) => (
                                                        <div
                                                            key={pl.id}
                                                            onClick={() => { setSearchQuery(''); setView({ type: 'playlist', id: pl.id }); }}
                                                            role="button"
                                                            tabIndex={0}
                                                            onKeyDown={(e) => e.key === 'Enter' && setView({ type: 'playlist', id: pl.id })}
                                                            className="group p-3 rounded-xl bg-subtle/50 dark:bg-[#181818] hover:bg-subtle dark:hover:bg-[#282828] transition cursor-pointer space-y-2.5"
                                                        >
                                                            <div className="relative">
                                                                <AlbumCover variant="playlist" playlist={pl} className="w-full aspect-square rounded-lg" />
                                                                <button
                                                                    type="button"
                                                                    onClick={(e) => handlePlayList(pl.tracks, pl.title, e)}
                                                                    aria-label={`Play ${pl.title}`}
                                                                    className="absolute bottom-2 right-2 w-10 h-10 rounded-full bg-[#1db954] text-black flex items-center justify-center shadow-xl opacity-0 translate-y-2 group-hover:opacity-100 group-hover:translate-y-0 transition"
                                                                >
                                                                    <FiPlay className="w-4 h-4 fill-current ml-0.5" />
                                                                </button>
                                                            </div>
                                                            <p className="text-sm font-bold text-ink truncate">{pl.title}</p>
                                                            <p className="text-xs text-muted truncate capitalize">{pl.category} · {pl.trackCount} tracks</p>
                                                        </div>
                                                    ))}
                                                </div>
                                            </section>
                                        )}
                                        {searchMatches.tracks.length > 0 && (
                                            <section className="space-y-3">
                                                <h2 className="font-display text-lg font-bold text-ink">Songs &amp; Episodes</h2>
                                                {renderTrackTable(searchMatches.tracks, 'Search Results')}
                                            </section>
                                        )}
                                    </>
                                )}
                            </div>
                        ) : view.type === 'liked' ? (
                            /* LIKED SONGS VIEW */
                            <div className="space-y-6">
                                <div className="flex flex-col sm:flex-row sm:items-end gap-5 pt-2">
                                    <AlbumCover variant="liked" className="w-40 h-40 sm:w-48 sm:h-48 rounded-xl shadow-2xl" />
                                    <div className="space-y-2">
                                        <span className="text-xs font-extrabold uppercase tracking-wider text-ink/80">Playlist</span>
                                        <h1 className="font-display text-4xl sm:text-6xl font-black tracking-tight text-ink leading-none">
                                            Liked Songs
                                        </h1>
                                        <p className="text-sm text-muted font-semibold">{likedTracks.length} saved track{likedTracks.length === 1 ? '' : 's'}</p>
                                    </div>
                                </div>

                                <div className="flex items-center gap-4">
                                    <button
                                        type="button"
                                        onClick={() => handlePlayList(likedTracks, 'Liked Songs')}
                                        disabled={!likedTracks.length}
                                        className="w-14 h-14 rounded-full bg-[#1db954] hover:bg-[#1ed760] hover:scale-105 text-black flex items-center justify-center shadow-lg transition disabled:opacity-40"
                                    >
                                        {music?.isPlaying && music?.contextLabel === 'Liked Songs'
                                            ? <FiPause className="w-6 h-6 fill-current" />
                                            : <FiPlay className="w-6 h-6 fill-current ml-0.5" />}
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => handleShuffleList(likedTracks, 'Liked Songs')}
                                        disabled={!likedTracks.length}
                                        className="text-muted hover:text-[#1db954] transition disabled:opacity-40"
                                        title="Shuffle Liked Songs"
                                    >
                                        <FiShuffle className="w-6 h-6" />
                                    </button>
                                </div>

                                {likedTracks.length === 0 ? (
                                    <EmptyState
                                        icon={<FiMusic />}
                                        title="Songs you like will appear here"
                                        description="Tap the + circle or heart next to any track to build your Liked Songs library."
                                        actionLabel="Browse Music Home"
                                        onAction={() => setView({ type: 'home' })}
                                    />
                                ) : renderTrackTable(likedTracks, 'Liked Songs')}
                            </div>
                        ) : view.type === 'playlist' && activePlaylist ? (
                            /* PLAYLIST / PODCAST / AUDIOBOOK VIEW */
                            <div className="space-y-6">
                                <div className="flex flex-col sm:flex-row sm:items-end gap-5 pt-2">
                                    <AlbumCover variant="playlist" playlist={activePlaylist} className="w-40 h-40 sm:w-48 sm:h-48 rounded-xl shadow-2xl" />
                                    <div className="space-y-2 min-w-0">
                                        <span className="text-xs font-extrabold uppercase tracking-wider text-ink/80">
                                            {activePlaylist.category} {activePlaylist.isPublic ? '· Public' : '· Private'}
                                        </span>
                                        <h1 className="font-display text-3xl sm:text-5xl font-black tracking-tight text-ink leading-tight">
                                            {activePlaylist.title}
                                        </h1>
                                        {activePlaylist.description && (
                                            <p className="text-sm text-muted max-w-xl">{activePlaylist.description}</p>
                                        )}
                                        <p className="text-xs font-bold text-ink/80">
                                            @{activePlaylist.Owner?.username} · {activePlaylist.tracks.length} track{activePlaylist.tracks.length === 1 ? '' : 's'}
                                        </p>
                                    </div>
                                </div>

                                <div className="flex flex-wrap items-center gap-3">
                                    <button
                                        type="button"
                                        onClick={() => handlePlayList(activePlaylist.tracks, activePlaylist.title)}
                                        disabled={!activePlaylist.tracks.length}
                                        className="w-14 h-14 rounded-full bg-[#1db954] hover:bg-[#1ed760] hover:scale-105 text-black flex items-center justify-center shadow-lg transition disabled:opacity-40"
                                    >
                                        {music?.isPlaying && music?.contextLabel === activePlaylist.title
                                            ? <FiPause className="w-6 h-6 fill-current" />
                                            : <FiPlay className="w-6 h-6 fill-current ml-0.5" />}
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => handleShuffleList(activePlaylist.tracks, activePlaylist.title)}
                                        disabled={!activePlaylist.tracks.length}
                                        className="p-2 text-muted hover:text-[#1db954] transition disabled:opacity-40"
                                        title="Shuffle playlist"
                                    >
                                        <FiShuffle className="w-6 h-6" />
                                    </button>
                                    {activePlaylist.tracks[0] && (
                                        <button
                                            type="button"
                                            onClick={() => handleStartParty(activePlaylist.tracks[0])}
                                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-line dark:border-white/20 text-xs font-bold text-ink hover:border-[#1db954] transition"
                                        >
                                            <FiRadio className="w-4 h-4 text-[#1db954]" /> Listen Party
                                        </button>
                                    )}
                                    {activePlaylist.isOwner && (
                                        <>
                                            <button
                                                type="button"
                                                onClick={() => setPickerPlaylist(activePlaylist)}
                                                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-subtle dark:bg-[#242424] hover:bg-line dark:hover:bg-[#2f2f2f] text-xs font-bold text-ink transition"
                                            >
                                                <FiPlus className="w-4 h-4" /> Add tracks
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => setPlaylistModal({ mode: 'edit', initial: activePlaylist })}
                                                title="Edit playlist"
                                                className="p-2 rounded-full text-muted hover:text-ink hover:bg-subtle dark:hover:bg-[#242424]"
                                            >
                                                <FiEdit2 className="w-4 h-4" />
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => handleDeletePlaylist(activePlaylist)}
                                                title="Delete playlist"
                                                className="p-2 rounded-full text-muted hover:text-danger hover:bg-rose-soft/30"
                                            >
                                                <FiTrash2 className="w-4 h-4" />
                                            </button>
                                        </>
                                    )}
                                </div>

                                {activePlaylist.tracks.length === 0 ? (
                                    <EmptyState
                                        icon={<FiMusic />}
                                        title="This playlist is empty"
                                        description="Add tracks from the Samvaad library to build your rotation."
                                        actionLabel={activePlaylist.isOwner ? 'Add tracks' : 'Browse Home'}
                                        onAction={() => (activePlaylist.isOwner ? setPickerPlaylist(activePlaylist) : setView({ type: 'home' }))}
                                    />
                                ) : renderTrackTable(activePlaylist.tracks, activePlaylist.title, activePlaylist)}
                            </div>
                        ) : view.type === 'artist' && activeArtist ? (
                            /* ARTIST VIEW */
                            (() => {
                                const artistTracks = tracks.filter((t) => t.User?.id === activeArtist.id);
                                return (
                                    <div className="space-y-6">
                                        <div className="flex flex-col sm:flex-row sm:items-end gap-5 pt-2">
                                            <Avatar src={activeArtist.profilePic} name={activeArtist.fullname || activeArtist.username} size="2xl" className="rounded-full shadow-2xl ring-4 ring-[#1db954]/30" />
                                            <div className="space-y-1.5">
                                                <span className="text-xs font-extrabold uppercase tracking-wider text-[#15803d] dark:text-[#1db954]">Verified Creator</span>
                                                <h1 className="font-display text-4xl sm:text-5xl font-black text-ink">
                                                    {activeArtist.fullname || activeArtist.username}
                                                </h1>
                                                <p className="text-sm text-muted">@{activeArtist.username} · {artistTracks.length} track{artistTracks.length === 1 ? '' : 's'}</p>
                                            </div>
                                        </div>
                                        <div className="flex items-center gap-3">
                                            <button
                                                type="button"
                                                onClick={() => handlePlayList(artistTracks, activeArtist.fullname || activeArtist.username)}
                                                className="w-14 h-14 rounded-full bg-[#1db954] hover:bg-[#1ed760] hover:scale-105 text-black flex items-center justify-center shadow-lg transition"
                                            >
                                                <FiPlay className="w-6 h-6 fill-current ml-0.5" />
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => navigate(`/profile/${activeArtist.id}`)}
                                                className="px-4 py-2 rounded-full border border-line dark:border-white/20 text-xs font-bold text-ink hover:border-[#1db954] transition"
                                            >
                                                Open Full Studio
                                            </button>
                                        </div>
                                        {renderTrackTable(artistTracks, activeArtist.fullname || activeArtist.username)}
                                    </div>
                                );
                            })()
                        ) : view.type === 'all' ? (
                            /* ALL TRACKS VIEW */
                            <div className="space-y-5">
                                <h1 className="font-display text-3xl font-black text-ink">All Music &amp; Shows</h1>
                                {renderTrackTable(filteredTracksByPill, 'Soundwaves Radio')}
                            </div>
                        ) : (
                            /* SPOTIFY HOME VIEW — EXACT MATCH TO UPLOADED SCREENSHOT */
                            <>
                                {/* Featured Spotlight Banner (replaces Visa ad slot with Samvaad Featured Drop!) */}
                                {spotlightTrack && (
                                    <div className="rounded-2xl overflow-hidden bg-gradient-to-r from-[#18181b] via-[#132a1d] to-[#0c1a12] border border-white/10 text-white grid md:grid-cols-12 items-stretch shadow-xl">
                                        <div className="md:col-span-5 min-h-[168px] relative">
                                            <AlbumCover track={spotlightTrack} showLabel className="w-full h-full min-h-[168px]" />
                                        </div>
                                        <div className="md:col-span-7 p-5 sm:p-6 flex flex-col justify-between gap-4">
                                            <div>
                                                <span className="inline-flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-[0.2em] text-[#1db954]">
                                                    Featured Spotlight · @{spotlightTrack.User?.username}
                                                </span>
                                                <h1 className="font-display text-2xl sm:text-3xl font-black leading-tight mt-1.5">
                                                    {spotlightTrack.songTitle}
                                                </h1>
                                                <p className="text-xs sm:text-sm text-white/75 line-clamp-2 mt-1.5">
                                                    {spotlightTrack.caption || 'Stream live or spin up a synchronized Listening Party right inside Samvaad.'}
                                                </p>
                                            </div>
                                            <div className="flex flex-wrap items-center gap-2.5">
                                                <button
                                                    type="button"
                                                    onClick={() => music?.playTrack(spotlightTrack, filteredTracksByPill, 'Soundwaves Radio')}
                                                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#1db954] hover:bg-[#1ed760] text-black text-xs sm:text-sm font-extrabold transition"
                                                >
                                                    <FiPlay className="w-4 h-4 fill-current" /> Play now
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => handleStartParty(spotlightTrack)}
                                                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 text-white text-xs sm:text-sm font-bold transition"
                                                >
                                                    <FiRadio className="w-4 h-4 text-[#1db954]" /> Listen Party
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                )}

                                {/* Filter Pills Row: All | Music | Podcasts | Audiobooks */}
                                <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
                                    {['All', 'Music', 'Podcasts', 'Audiobooks'].map((pill) => (
                                        <button
                                            key={pill}
                                            type="button"
                                            onClick={() => setHomeFilter(pill)}
                                            className={`px-3.5 py-1.5 rounded-full text-xs font-bold shrink-0 transition ${
                                                homeFilter === pill
                                                    ? 'bg-ink text-canvas dark:bg-white dark:text-black'
                                                    : 'bg-subtle dark:bg-[#232323] text-ink hover:bg-line dark:hover:bg-[#2f2f2f]'
                                            }`}
                                        >
                                            {pill}
                                        </button>
                                    ))}
                                </div>

                                {/* 2x4 Quick-Access Tiles Grid (Gym, Morning, Liked Songs, etc.) */}
                                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                                    {quickTiles.map((tile) => {
                                        const isActive =
                                            (tile.kind === 'liked' && music?.contextLabel === 'Liked Songs' && music?.isPlaying) ||
                                            (tile.kind === 'playlist' && music?.contextLabel === tile.title && music?.isPlaying) ||
                                            (tile.kind === 'track' && music?.currentTrack?.id === tile.track?.id && music?.isPlaying);
                                        return (
                                            <div
                                                key={`${tile.kind}-${tile.id}`}
                                                onClick={() => {
                                                    if (tile.kind === 'liked') setView({ type: 'liked' });
                                                    else if (tile.kind === 'playlist') setView({ type: 'playlist', id: tile.id });
                                                    else music?.playTrack(tile.track, filteredTracksByPill, 'Soundwaves Radio');
                                                }}
                                                role="button"
                                                tabIndex={0}
                                                onKeyDown={(e) => {
                                                    if (e.key !== 'Enter') return;
                                                    if (tile.kind === 'liked') setView({ type: 'liked' });
                                                    else if (tile.kind === 'playlist') setView({ type: 'playlist', id: tile.id });
                                                    else music?.playTrack(tile.track, filteredTracksByPill, 'Soundwaves Radio');
                                                }}
                                                className="group relative h-14 rounded-md overflow-hidden bg-subtle/90 dark:bg-[#232323]/90 hover:bg-line/80 dark:hover:bg-[#333333] flex items-center gap-3 pr-2 transition cursor-pointer"
                                            >
                                                {tile.kind === 'liked' ? (
                                                    <AlbumCover variant="liked" compact className="w-14 h-14 rounded-none" />
                                                ) : tile.kind === 'playlist' ? (
                                                    <AlbumCover variant="playlist" playlist={tile.playlist} compact className="w-14 h-14 rounded-none" />
                                                ) : (
                                                    <AlbumCover track={tile.track} compact className="w-14 h-14 rounded-none" />
                                                )}
                                                <span className="text-sm font-bold text-ink truncate flex-1 pr-9">
                                                    {tile.title}
                                                </span>
                                                <button
                                                    type="button"
                                                    onClick={(e) => {
                                                        if (tile.kind === 'track') {
                                                            e.stopPropagation();
                                                            music?.playTrack(tile.track, filteredTracksByPill, 'Soundwaves Radio');
                                                        } else {
                                                            handlePlayList(tile.tracks, tile.title, e);
                                                        }
                                                    }}
                                                    aria-label={`Play ${tile.title}`}
                                                    className={`absolute right-2.5 w-10 h-10 rounded-full bg-[#1db954] text-black flex items-center justify-center shadow-lg transition ${
                                                        isActive ? 'opacity-100 scale-100' : 'opacity-0 scale-90 group-hover:opacity-100 group-hover:scale-100'
                                                    }`}
                                                >
                                                    {isActive ? <FiPause className="w-4 h-4 fill-current" /> : <FiPlay className="w-4 h-4 fill-current ml-0.5" />}
                                                </button>
                                            </div>
                                        );
                                    })}
                                </div>

                                {/* "More of what you like" Shelf */}
                                <section className="space-y-3">
                                    <div className="flex items-end justify-between gap-2">
                                        <div>
                                            <p className="text-[11px] font-semibold text-muted">Hear a little bit of everything you love.</p>
                                            <h2 className="font-display text-2xl font-black text-ink leading-tight">More of what you like</h2>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() => setView({ type: 'all' })}
                                            className="text-xs font-extrabold text-muted hover:text-ink hover:underline"
                                        >
                                            Show all
                                        </button>
                                    </div>

                                    {filteredTracksByPill.length === 0 ? (
                                        <EmptyState
                                            icon={<FiMusic />}
                                            title={`No ${homeFilter.toLowerCase()} yet`}
                                            description={isAdmin ? 'Upload audio to populate this shelf.' : 'New tracks added by Samvaad Music will appear here.'}
                                            actionLabel={isAdmin ? 'Upload Track' : undefined}
                                            onAction={isAdmin ? () => setUploadOpen(true) : undefined}
                                        />
                                    ) : (
                                        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-5 gap-3.5">
                                            {filteredTracksByPill.slice(0, 6).map((track) => {
                                                const isCurrent = music?.currentTrack?.id === track.id;
                                                const isThisPlaying = isCurrent && music?.isPlaying;
                                                return (
                                                    <div
                                                        key={track.id}
                                                        onClick={() => music?.playTrack(track, filteredTracksByPill, 'Soundwaves Radio')}
                                                        role="button"
                                                        tabIndex={0}
                                                        onKeyDown={(e) => e.key === 'Enter' && music?.playTrack(track, filteredTracksByPill, 'Soundwaves Radio')}
                                                        className="group rounded-xl p-3 bg-subtle/40 dark:bg-[#181818] hover:bg-subtle dark:hover:bg-[#282828] transition cursor-pointer space-y-2.5"
                                                    >
                                                        <div className="relative aspect-square rounded-lg overflow-hidden shadow-md">
                                                            <AlbumCover track={track} showLabel className="w-full h-full" />
                                                            <span
                                                                className={`absolute bottom-2.5 right-2.5 w-11 h-11 rounded-full bg-[#1db954] text-black flex items-center justify-center shadow-xl transition-all ${
                                                                    isThisPlaying
                                                                        ? 'opacity-100 translate-y-0'
                                                                        : 'opacity-0 translate-y-2 group-hover:opacity-100 group-hover:translate-y-0'
                                                                }`}
                                                            >
                                                                {isThisPlaying ? <FiPause className="w-5 h-5 fill-current" /> : <FiPlay className="w-5 h-5 fill-current ml-0.5" />}
                                                            </span>
                                                        </div>
                                                        <div className="min-w-0">
                                                            <p className={`text-sm font-bold truncate ${isCurrent ? 'text-[#15803d] dark:text-[#1db954]' : 'text-ink'}`}>
                                                                {track.songTitle || 'Untitled Track'}
                                                            </p>
                                                            <p className="text-xs text-muted truncate mt-0.5">
                                                                @{track.User?.username} · {formatCount(track.viewsCount)} plays
                                                            </p>
                                                        </div>
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    )}
                                </section>

                                {/* Your Playlists & Curated Mixes Shelf */}
                                {playlists.length > 0 && (
                                    <section className="space-y-3">
                                        <div className="flex items-end justify-between gap-2">
                                            <h2 className="font-display text-2xl font-black text-ink">Playlists &amp; Libraries</h2>
                                            <button
                                                type="button"
                                                onClick={() => setPlaylistModal({ mode: 'create' })}
                                                className="inline-flex items-center gap-1 text-xs font-extrabold text-[#15803d] dark:text-[#1db954] hover:underline"
                                            >
                                                <FiPlus className="w-3.5 h-3.5" /> New playlist
                                            </button>
                                        </div>
                                        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-6 gap-3.5">
                                            {playlists.map((pl) => (
                                                <div
                                                    key={pl.id}
                                                    onClick={() => setView({ type: 'playlist', id: pl.id })}
                                                    role="button"
                                                    tabIndex={0}
                                                    onKeyDown={(e) => e.key === 'Enter' && setView({ type: 'playlist', id: pl.id })}
                                                    className="group rounded-xl p-3 bg-subtle/40 dark:bg-[#181818] hover:bg-subtle dark:hover:bg-[#282828] transition cursor-pointer space-y-2.5"
                                                >
                                                    <div className="relative aspect-square rounded-lg overflow-hidden shadow-md">
                                                        <AlbumCover variant="playlist" playlist={pl} className="w-full h-full" />
                                                        <button
                                                            type="button"
                                                            onClick={(e) => handlePlayList(pl.tracks, pl.title, e)}
                                                            aria-label={`Play ${pl.title}`}
                                                            className="absolute bottom-2 right-2 w-10 h-10 rounded-full bg-[#1db954] text-black flex items-center justify-center shadow-xl opacity-0 translate-y-2 group-hover:opacity-100 group-hover:translate-y-0 transition"
                                                        >
                                                            <FiPlay className="w-4 h-4 fill-current ml-0.5" />
                                                        </button>
                                                    </div>
                                                    <div className="min-w-0">
                                                        <p className="text-sm font-bold text-ink truncate">{pl.title}</p>
                                                        <p className="text-xs text-muted truncate capitalize">
                                                            {pl.category} · {pl.trackCount} track{pl.trackCount === 1 ? '' : 's'}
                                                        </p>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    </section>
                                )}

                                {/* Recently Added Compact Tracklist */}
                                {filteredTracksByPill.length > 0 && (
                                    <section className="space-y-3">
                                        <h2 className="font-display text-2xl font-black text-ink">All Tracks &amp; Episodes</h2>
                                        {renderTrackTable(filteredTracksByPill, 'Soundwaves Radio')}
                                    </section>
                                )}
                            </>
                        )}
                    </div>
                </section>

                {/* RIGHT COLUMN: Now Playing + Lyrics Preview + About the Artist + Queue */}
                {music?.rightPanelOpen && (
                    <NowPlayingPanel
                        onToggleLike={handleToggleLike}
                        onOpenNotes={(track) => setNotesTrack(track)}
                        onSelectArtist={(userId) => setView({ type: 'artist', userId })}
                        onClose={() => music?.setRightPanelOpen(false)}
                    />
                )}
            </div>

            {/* Modals & Drawers */}
            {uploadOpen && isAdmin && (
                <CreatePostModal
                    defaultCategory="music"
                    onClose={() => setUploadOpen(false)}
                    onCreated={() => {
                        setUploadOpen(false);
                        loadAll();
                    }}
                />
            )}

            {playlistModal && (
                <PlaylistFormModal
                    initial={playlistModal.mode === 'edit' ? playlistModal.initial : null}
                    onClose={() => setPlaylistModal(null)}
                    onSaved={(saved) => {
                        handlePlaylistUpdated(saved);
                        setPlaylistModal(null);
                        setView({ type: 'playlist', id: saved.id });
                    }}
                />
            )}

            {addTrackModal && (
                <AddToPlaylistModal
                    track={addTrackModal}
                    playlists={playlists}
                    onClose={() => setAddTrackModal(null)}
                    onUpdated={(updated) => handlePlaylistUpdated(updated)}
                    onCreateNew={() => {
                        setAddTrackModal(null);
                        setPlaylistModal({ mode: 'create' });
                    }}
                />
            )}

            {pickerPlaylist && (
                <AddTracksPickerModal
                    playlist={pickerPlaylist}
                    allTracks={tracks}
                    onClose={() => setPickerPlaylist(null)}
                    onUpdated={handlePlaylistUpdated}
                />
            )}

            {notesTrack && (
                <DialogueDrawer
                    post={notesTrack}
                    currentMediaTime={music?.currentTrack?.id === notesTrack.id ? music?.currentTime : 0}
                    onSeekTimestamp={(sec) => {
                        if (music?.currentTrack?.id !== notesTrack.id) {
                            music?.playTrack(notesTrack, tracks, 'Soundwaves Radio');
                            setTimeout(() => music?.seek(sec), 250);
                        } else {
                            music?.seek(sec);
                        }
                    }}
                    onClose={() => setNotesTrack(null)}
                />
            )}
        </div>
    );
}

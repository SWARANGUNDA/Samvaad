import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    FiPlay,
    FiPause,
    FiShuffle,
    FiHeart,
    FiSearch,
    FiPlus,
    FiMusic,
    FiRadio,
    FiMessageSquare,
    FiHeadphones
} from 'react-icons/fi';
import { apiFetch, formatCount } from '../config/api';
import { useMusic, getAlbumGradient } from '../context/MusicContext';
import { useToast } from '../context/ToastContext';
import CreatePostModal from '../components/CreatePostModal';
import DialogueDrawer from '../components/DialogueDrawer';
import { Spinner, EmptyState } from '../components/ui/Feedback';

export default function Music() {
    const music = useMusic();
    const toast = useToast();
    const navigate = useNavigate();

    const [tracks, setTracks] = useState([]);
    const [tab, setTab] = useState('all'); // 'all' | 'liked'
    const [query, setQuery] = useState('');
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [uploadOpen, setUploadOpen] = useState(false);
    const [notesTrack, setNotesTrack] = useState(null);

    const loadTracks = useCallback(async () => {
        setLoading(true);
        setError('');
        try {
            const data = await apiFetch('/posts?category=Music&sort=recent&limit=50');
            setTracks(Array.isArray(data) ? data.filter((t) => t.mediaUrl) : []);
        } catch (err) {
            setError(err.message || 'Could not load Music library');
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => { loadTracks(); }, [loadTracks]);

    const filtered = tracks
        .filter((t) => (tab === 'liked' ? t.isSaved : true))
        .filter((t) => {
            const q = query.trim().toLowerCase();
            if (!q) return true;
            return `${t.songTitle || ''} ${t.caption || ''} ${t.User?.username || ''}`.toLowerCase().includes(q);
        });

    const handlePlayAll = () => {
        if (!filtered.length) return;
        const activeInList = filtered.some((t) => t.id === music.currentTrack?.id);
        if (activeInList && music.isPlaying) {
            music.togglePlay();
            return;
        }
        if (activeInList && !music.isPlaying) {
            music.togglePlay();
            return;
        }
        music.playTrack(filtered[0], filtered);
    };

    const handleShufflePlay = () => {
        if (!filtered.length) return;
        const pick = filtered[Math.floor(Math.random() * filtered.length)];
        if (!music.shuffle) music.toggleShuffle();
        music.playTrack(pick, filtered);
    };

    const handleToggleLike = async (e, track) => {
        e.stopPropagation();
        try {
            const res = await apiFetch(`/posts/${track.id}/save`, { method: 'POST' });
            setTracks((prev) => prev.map((t) => (t.id === track.id ? { ...t, isSaved: res.saved } : t)));
            music.updateTrackMeta(track.id, { isSaved: res.saved });
            toast.success(res.saved ? 'Saved to Liked Songs' : 'Removed from Liked Songs');
        } catch (err) {
            toast.error(err.message);
        }
    };

    const handleStartParty = async (e, track) => {
        e.stopPropagation();
        try {
            const party = await apiFetch('/parties', {
                method: 'POST',
                body: { title: track.songTitle || 'Listening Session', postId: track.id }
            });
            navigate(`/parties/${party.code}`);
        } catch (err) {
            toast.error(err.message);
        }
    };

    const likedCount = tracks.filter((t) => t.isSaved).length;

    return (
        <div className="max-w-[1380px] mx-auto px-3 sm:px-6 pt-4 pb-24 space-y-8">
            {/* SPOTIFY-STYLE PLAYLIST HERO */}
            <section className="rounded-[32px] overflow-hidden bg-gradient-to-b from-[#1db954]/30 via-[#0f766e]/20 to-surface border-2 border-line card-shadow p-6 sm:p-8 space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-end gap-6">
                    {/* Big Playlist Cover */}
                    <div className="w-36 h-36 sm:w-48 sm:h-48 rounded-2xl bg-gradient-to-br from-[#1db954] via-[#0f766e] to-[#111017] shadow-2xl flex flex-col items-center justify-center shrink-0 ring-1 ring-white/15">
                        <FiHeadphones className="w-16 h-16 sm:w-20 sm:h-20 text-white drop-shadow" />
                    </div>

                    <div className="space-y-2.5 flex-1 min-w-0">
                        <span className="text-[11px] font-extrabold uppercase tracking-[0.2em] text-teal">
                            Samvaad Music
                        </span>
                        <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-tight text-ink leading-none">
                            {tab === 'liked' ? 'Liked Songs' : 'Soundwaves Radio'}
                        </h1>
                        <p className="text-sm text-muted max-w-xl">
                            Stream original tracks, lo-fi coding loops, and campus acoustic covers—with zero feed clutter.
                        </p>
                        <p className="text-xs font-bold text-ink/80">
                            {tracks.length} tracks · {likedCount} saved
                        </p>
                    </div>
                </div>

                {/* Iconic Spotify Transport Action Row */}
                <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
                    <div className="flex items-center gap-3">
                        <button
                            type="button"
                            onClick={handlePlayAll}
                            disabled={filtered.length === 0}
                            aria-label="Play all"
                            className="w-14 h-14 rounded-full bg-[#1db954] hover:bg-[#1ed760] hover:scale-105 active:scale-95 text-black flex items-center justify-center shadow-lg transition disabled:opacity-40"
                        >
                            {music.isPlaying && filtered.some((t) => t.id === music.currentTrack?.id) ? (
                                <FiPause className="w-6 h-6 fill-current" />
                            ) : (
                                <FiPlay className="w-6 h-6 fill-current ml-0.5" />
                            )}
                        </button>

                        <button
                            type="button"
                            onClick={handleShufflePlay}
                            aria-label="Shuffle play"
                            title="Shuffle play"
                            className={`w-11 h-11 rounded-full flex items-center justify-center border border-line bg-surface hover:bg-subtle transition ${
                                music.shuffle ? 'text-[#1db954]' : 'text-ink'
                            }`}
                        >
                            <FiShuffle className="w-5 h-5" />
                        </button>

                        <button
                            type="button"
                            onClick={() => setUploadOpen(true)}
                            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-surface border border-line text-ink hover:border-[#1db954] text-xs font-extrabold transition"
                        >
                            <FiPlus className="w-4 h-4" /> Upload Track
                        </button>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5">
                        <div className="inline-flex p-1 rounded-full bg-subtle border border-line">
                            <button
                                type="button"
                                onClick={() => setTab('all')}
                                className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition ${tab === 'all' ? 'bg-surface text-ink shadow-sm' : 'text-muted hover:text-ink'}`}
                            >
                                All Tracks
                            </button>
                            <button
                                type="button"
                                onClick={() => setTab('liked')}
                                className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition ${tab === 'liked' ? 'bg-surface text-ink shadow-sm' : 'text-muted hover:text-ink'}`}
                            >
                                Liked ({likedCount})
                            </button>
                        </div>

                        <div className="relative">
                            <FiSearch className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
                            <input
                                type="text"
                                value={query}
                                onChange={(e) => setQuery(e.target.value)}
                                placeholder="Search tracks or artists..."
                                className="pl-9 pr-4 py-2 rounded-full bg-surface border border-line focus:border-[#1db954] text-ink placeholder:text-muted text-xs font-semibold outline-none w-52 sm:w-64 transition"
                            />
                        </div>
                    </div>
                </div>
            </section>

            {error && (
                <div className="rounded-2xl bg-accent-soft border border-accent/30 px-4 py-3 text-sm text-accent font-semibold">
                    {error}
                </div>
            )}

            {loading ? (
                <Spinner label="Loading music library..." />
            ) : filtered.length === 0 ? (
                <EmptyState
                    icon={<FiMusic />}
                    title={tab === 'liked' ? 'No liked tracks yet' : 'No tracks match your search'}
                    description={tab === 'liked' ? 'Tap the heart on any track to build your personal playlist.' : 'Try another search or upload a new audio track.'}
                    actionLabel={tab === 'liked' ? 'Browse All Tracks' : 'Upload Track'}
                    onAction={() => (tab === 'liked' ? setTab('all') : setUploadOpen(true))}
                />
            ) : (
                <>
                    {/* SPOTIFY ALBUM CARDS ROW */}
                    <section className="space-y-4">
                        <h2 className="font-display text-xl font-bold text-ink">Featured Albums & Mixes</h2>
                        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
                            {filtered.slice(0, 6).map((track) => {
                                const isCurrent = music.currentTrack?.id === track.id;
                                const isThisPlaying = isCurrent && music.isPlaying;
                                return (
                                    <div
                                        key={track.id}
                                        onClick={() => music.playTrack(track, filtered)}
                                        role="button"
                                        tabIndex={0}
                                        onKeyDown={(e) => e.key === 'Enter' && music.playTrack(track, filtered)}
                                        className="group rounded-2xl bg-surface hover:bg-subtle border border-line p-3.5 transition card-shadow space-y-3"
                                    >
                                        <div className={`relative aspect-square rounded-xl bg-gradient-to-br ${getAlbumGradient(track.id)} flex items-center justify-center overflow-hidden shadow-md`}>
                                            <FiMusic className="w-10 h-10 text-white/85" />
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
                                            <p className={`text-sm font-bold truncate ${isCurrent ? 'text-[#1db954]' : 'text-ink'}`}>
                                                {track.songTitle || 'Untitled Track'}
                                            </p>
                                            <p className="text-xs text-muted truncate mt-0.5">@{track.User?.username}</p>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </section>

                    {/* CLASSIC SPOTIFY TRACKLIST TABLE */}
                    <section className="rounded-[28px] bg-surface border border-line overflow-hidden card-shadow">
                        <div className="grid grid-cols-12 gap-3 px-5 py-3 border-b border-line text-[11px] font-bold uppercase tracking-wider text-muted">
                            <div className="col-span-1 text-center">#</div>
                            <div className="col-span-6 sm:col-span-5">Title</div>
                            <div className="hidden sm:block sm:col-span-3">Description</div>
                            <div className="col-span-5 sm:col-span-3 text-right pr-2">Actions</div>
                        </div>

                        <div className="divide-y divide-line/60">
                            {filtered.map((track, idx) => {
                                const isCurrent = music.currentTrack?.id === track.id;
                                const isThisPlaying = isCurrent && music.isPlaying;
                                return (
                                    <div
                                        key={track.id}
                                        onClick={() => music.playTrack(track, filtered)}
                                        role="button"
                                        tabIndex={0}
                                        onKeyDown={(e) => e.key === 'Enter' && music.playTrack(track, filtered)}
                                        className={`group grid grid-cols-12 gap-3 items-center px-5 py-3 transition ${
                                            isCurrent ? 'bg-[#1db954]/10' : 'hover:bg-subtle/70'
                                        }`}
                                    >
                                        {/* Track # / Play indicator */}
                                        <div className="col-span-1 flex items-center justify-center text-xs font-bold text-muted">
                                            {isThisPlaying ? (
                                                <span className="inline-flex items-end gap-0.5 h-3.5">
                                                    <span className="w-1 h-2 bg-[#1db954] animate-pulse rounded-full" />
                                                    <span className="w-1 h-3.5 bg-[#1db954] animate-bounce rounded-full" />
                                                    <span className="w-1 h-2.5 bg-[#1db954] animate-pulse rounded-full" />
                                                </span>
                                            ) : (
                                                <>
                                                    <span className={`group-hover:hidden ${isCurrent ? 'text-[#1db954]' : ''}`}>{idx + 1}</span>
                                                    <FiPlay className="w-4 h-4 fill-current hidden group-hover:block text-ink" />
                                                </>
                                            )}
                                        </div>

                                        {/* Cover + Title + Artist */}
                                        <div className="col-span-6 sm:col-span-5 flex items-center gap-3 min-w-0">
                                            <div className={`w-10 h-10 rounded-lg bg-gradient-to-br ${getAlbumGradient(track.id)} flex items-center justify-center shrink-0`}>
                                                <FiMusic className="w-4 h-4 text-white" />
                                            </div>
                                            <div className="min-w-0">
                                                <p className={`text-sm font-bold truncate ${isCurrent ? 'text-[#1db954]' : 'text-ink'}`}>
                                                    {track.songTitle || 'Untitled Track'}
                                                </p>
                                                <p className="text-xs text-muted truncate">
                                                    @{track.User?.username} · {formatCount(track.viewsCount)} plays
                                                </p>
                                            </div>
                                        </div>

                                        {/* Mood / Caption */}
                                        <div className="hidden sm:block sm:col-span-3 min-w-0">
                                            <p className="text-xs text-muted truncate">{track.caption || 'Original audio'}</p>
                                        </div>

                                        {/* Actions */}
                                        <div className="col-span-5 sm:col-span-3 flex items-center justify-end gap-2">
                                            <button
                                                type="button"
                                                onClick={(e) => handleToggleLike(e, track)}
                                                aria-label="Like track"
                                                className={`p-2 rounded-full transition ${
                                                    track.isSaved ? 'text-[#1db954]' : 'text-muted hover:text-ink'
                                                }`}
                                            >
                                                <FiHeart className={`w-4 h-4 ${track.isSaved ? 'fill-[#1db954]' : ''}`} />
                                            </button>
                                            <button
                                                type="button"
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    setNotesTrack(track);
                                                }}
                                                title="Timestamped notes"
                                                aria-label="Timestamped notes"
                                                className="p-2 rounded-full text-muted hover:text-teal transition"
                                            >
                                                <FiMessageSquare className="w-4 h-4" />
                                            </button>
                                            <button
                                                type="button"
                                                onClick={(e) => handleStartParty(e, track)}
                                                title="Host Listening Party"
                                                aria-label="Host Listening Party"
                                                className="p-2 rounded-full text-muted hover:text-accent transition"
                                            >
                                                <FiRadio className="w-4 h-4" />
                                            </button>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </section>
                </>
            )}

            {uploadOpen && (
                <CreatePostModal
                    defaultCategory="music"
                    onClose={() => setUploadOpen(false)}
                    onCreated={() => {
                        setUploadOpen(false);
                        loadTracks();
                    }}
                />
            )}

            {notesTrack && (
                <DialogueDrawer
                    post={notesTrack}
                    currentMediaTime={music.currentTrack?.id === notesTrack.id ? music.currentTime : 0}
                    onSeekTimestamp={(sec) => {
                        if (music.currentTrack?.id !== notesTrack.id) {
                            music.playTrack(notesTrack, filtered);
                            setTimeout(() => music.seek(sec), 250);
                        } else {
                            music.seek(sec);
                        }
                    }}
                    onClose={() => setNotesTrack(null)}
                />
            )}
        </div>
    );
}

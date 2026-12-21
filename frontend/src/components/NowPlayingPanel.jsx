import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
    FiCheck,
    FiPlusCircle,
    FiX,
    FiPlay,
    FiPause,
    FiMessageSquare,
    FiUsers,
    FiMusic
} from 'react-icons/fi';
import { apiFetch, formatCount } from '../config/api';
import { useMusic } from '../context/MusicContext';
import AlbumCover from './AlbumCover';
import { getCoverTheme } from '../utils/musicThemes';
import Avatar from './ui/Avatar';

export default function NowPlayingPanel({
    onToggleLike,
    onOpenNotes,
    onSelectArtist,
    onClose
}) {
    const music = useMusic();
    const currentTrack = music?.currentTrack;
    const rightTab = music?.rightPanelTab || 'now';
    const queue = music?.queue || [];

    const [artistInfo, setArtistInfo] = useState(null);

    useEffect(() => {
        const artistId = currentTrack?.User?.id;
        if (!artistId) return;
        let active = true;
        apiFetch(`/users/${artistId}`)
            .then((data) => { if (active) setArtistInfo(data); })
            .catch(() => { if (active) setArtistInfo(null); });
        return () => { active = false; };
    }, [currentTrack?.User?.id]);

    const currentIdx = queue.findIndex((t) => t.id === currentTrack?.id);
    const upNext = currentIdx >= 0 ? queue.slice(currentIdx + 1) : queue.filter((t) => t.id !== currentTrack?.id);

    const previewLines = currentTrack?.caption
        ? currentTrack.caption.split(/[.!?]\s+|\n+/).filter(Boolean).slice(0, 4)
        : ['Tap Open Notes below to drop timestamped reactions or view Bittu AI thread summaries.'];

    const theme = getCoverTheme(currentTrack?.id || 0);

    return (
        <aside className="hidden xl:flex flex-col w-[320px] 2xl:w-[348px] shrink-0 h-full bg-surface dark:bg-[#121212] border border-line dark:border-white/5 rounded-xl overflow-hidden">
            {/* Top Context Header matching Spotify screenshot */}
            <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-line/60 dark:border-white/5 shrink-0">
                <div className="flex items-center gap-2 min-w-0">
                    <button
                        type="button"
                        onClick={() => music?.setRightPanelTab('now')}
                        className={`text-sm font-extrabold truncate transition ${
                            rightTab === 'now' ? 'text-ink' : 'text-muted hover:text-ink'
                        }`}
                    >
                        {music?.contextLabel || 'Now Playing'}
                    </button>
                    <span className="text-muted/50">·</span>
                    <button
                        type="button"
                        onClick={() => music?.setRightPanelTab('queue')}
                        className={`text-xs font-bold transition ${
                            rightTab === 'queue' ? 'text-[#15803d] dark:text-[#1db954]' : 'text-muted hover:text-ink'
                        }`}
                    >
                        Queue
                    </button>
                </div>
                <button
                    type="button"
                    onClick={onClose}
                    aria-label="Hide right panel"
                    className="p-1.5 rounded-full text-muted hover:text-ink hover:bg-subtle dark:hover:bg-[#232323] transition"
                >
                    <FiX className="w-4 h-4" />
                </button>
            </div>

            {!currentTrack ? (
                <div className="flex-1 flex flex-col items-center justify-center p-6 text-center space-y-3">
                    <div className="w-16 h-16 rounded-2xl bg-subtle dark:bg-[#1f1f1f] flex items-center justify-center text-[#1db954]">
                        <FiMusic className="w-7 h-7" />
                    </div>
                    <p className="font-display font-bold text-ink">Nothing playing yet</p>
                    <p className="text-xs text-muted">Pick any song, playlist, podcast, or audiobook to open the live track card &amp; lyrics preview.</p>
                </div>
            ) : rightTab === 'queue' ? (
                <div className="flex-1 overflow-y-auto no-scrollbar p-4 space-y-4">
                    <div>
                        <p className="text-xs font-bold uppercase tracking-wider text-muted mb-2">Now Playing</p>
                        <div className="flex items-center gap-3 p-2 rounded-lg bg-subtle/80 dark:bg-[#232323]">
                            <AlbumCover track={currentTrack} compact className="w-11 h-11 rounded-md" />
                            <div className="min-w-0 flex-1">
                                <p className="text-sm font-bold text-[#15803d] dark:text-[#1db954] truncate">
                                    {currentTrack.songTitle || 'Untitled'}
                                </p>
                                <p className="text-xs text-muted truncate">@{currentTrack.User?.username}</p>
                            </div>
                        </div>
                    </div>

                    <div>
                        <p className="text-xs font-bold uppercase tracking-wider text-muted mb-2">
                            Next up ({upNext.length})
                        </p>
                        {upNext.length === 0 ? (
                            <p className="text-xs text-muted py-4 text-center">End of queue — pick another playlist or turn on Repeat.</p>
                        ) : (
                            <div className="space-y-1">
                                {upNext.map((t) => (
                                    <button
                                        key={t.id}
                                        type="button"
                                        onClick={() => music?.playTrack(t, queue, music?.contextLabel)}
                                        className="w-full flex items-center gap-3 p-2 rounded-lg hover:bg-subtle dark:hover:bg-[#1f1f1f] text-left transition"
                                    >
                                        <AlbumCover track={t} compact className="w-10 h-10 rounded-md" />
                                        <div className="min-w-0 flex-1">
                                            <p className="text-sm font-semibold text-ink truncate">{t.songTitle || 'Untitled'}</p>
                                            <p className="text-xs text-muted truncate">@{t.User?.username}</p>
                                        </div>
                                    </button>
                                ))}
                            </div>
                        )}
                    </div>
                </div>
            ) : (
                <div className="flex-1 overflow-y-auto no-scrollbar p-4 space-y-4">
                    {/* Big Tall Now Playing Artwork */}
                    <div
                        onClick={() => music?.togglePlay()}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(e) => e.key === 'Enter' && music?.togglePlay()}
                        className="group relative aspect-square w-full rounded-xl overflow-hidden shadow-xl cursor-pointer"
                    >
                        <AlbumCover track={currentTrack} showLabel className="w-full h-full" />
                        <div className="absolute inset-0 bg-black/0 group-hover:bg-black/30 transition flex items-center justify-center">
                            <span className="w-12 h-12 rounded-full bg-[#1db954] text-black flex items-center justify-center opacity-0 group-hover:opacity-100 scale-90 group-hover:scale-100 transition shadow-xl">
                                {music?.isPlaying ? <FiPause className="w-5 h-5 fill-current" /> : <FiPlay className="w-5 h-5 fill-current ml-0.5" />}
                            </span>
                        </div>
                    </div>

                    {/* Title + Artist + Green Checkmark */}
                    <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                            <h2 className="font-display text-xl font-bold text-ink leading-tight truncate">
                                {currentTrack.songTitle || 'Untitled Track'}
                            </h2>
                            <button
                                type="button"
                                onClick={() => currentTrack.User?.id && onSelectArtist(currentTrack.User.id)}
                                className="text-sm text-muted hover:text-ink hover:underline truncate mt-0.5 block"
                            >
                                @{currentTrack.User?.username || 'artist'}
                            </button>
                        </div>
                        <button
                            type="button"
                            onClick={() => onToggleLike(currentTrack)}
                            aria-label="Save to Liked Songs"
                            className={`mt-1 shrink-0 transition ${
                                currentTrack.isSaved
                                    ? 'w-6 h-6 rounded-full bg-[#1db954] text-black flex items-center justify-center hover:scale-105'
                                    : 'text-muted hover:text-ink'
                            }`}
                        >
                            {currentTrack.isSaved ? <FiCheck className="w-3.5 h-3.5 stroke-[3]" /> : <FiPlusCircle className="w-5 h-5" />}
                        </button>
                    </div>

                    {/* Tinted Lyrics / Notes Preview Card (matching screenshot's crimson Lyrics preview!) */}
                    <div className={`rounded-2xl bg-gradient-to-br ${theme.bg} p-4 text-white space-y-3 shadow-lg`}>
                        <div className="flex items-center justify-between">
                            <span className="text-xs font-extrabold uppercase tracking-wider text-white/90">Lyrics preview</span>
                            <button
                                type="button"
                                onClick={() => onOpenNotes(currentTrack)}
                                className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-black/25 hover:bg-black/40 transition"
                            >
                                Notes &amp; AI
                            </button>
                        </div>
                        <div className="space-y-1.5">
                            {previewLines.map((line, i) => (
                                <p
                                    key={i}
                                    className={`font-display text-base font-bold leading-snug ${i === 0 ? 'text-white' : 'text-white/75'}`}
                                >
                                    {line}
                                </p>
                            ))}
                        </div>
                        <button
                            type="button"
                            onClick={() => onOpenNotes(currentTrack)}
                            className="inline-flex items-center gap-1.5 text-xs font-bold text-white/90 hover:text-white pt-1"
                        >
                            <FiMessageSquare className="w-3.5 h-3.5" /> Drop timestamped reaction
                        </button>
                    </div>

                    {/* About the Artist Card (matching screenshot) */}
                    {currentTrack.User && (
                        <div className="rounded-2xl bg-subtle/80 dark:bg-[#1f1f1f] overflow-hidden border border-line/60 dark:border-white/5">
                            <div className="relative h-28 bg-gradient-to-r from-[#0f766e] via-[#1e1b4b] to-[#581c87] p-3.5 flex flex-col justify-between">
                                <span className="text-[11px] font-extrabold text-white drop-shadow">About the artist</span>
                                <div className="flex items-center gap-2.5">
                                    <Avatar src={currentTrack.User.profilePic} name={currentTrack.User.fullname || currentTrack.User.username} size="md" className="ring-2 ring-white/40" />
                                    <div className="min-w-0">
                                        <p className="text-sm font-extrabold text-white truncate">
                                            {artistInfo?.fullname || currentTrack.User.fullname || currentTrack.User.username}
                                        </p>
                                        <p className="text-[11px] text-white/80">
                                            {formatCount(artistInfo?.followersCount ?? 0)} followers · @{currentTrack.User.username}
                                        </p>
                                    </div>
                                </div>
                            </div>
                            <div className="p-3.5 space-y-2.5">
                                <p className="text-xs text-muted leading-relaxed line-clamp-3">
                                    {artistInfo?.bio || 'Creator publishing music, visuals, cinema, and ideas inside Samvaad.'}
                                </p>
                                <div className="flex items-center gap-2">
                                    <button
                                        type="button"
                                        onClick={() => onSelectArtist(currentTrack.User.id)}
                                        className="px-3 py-1 rounded-full border border-line dark:border-white/20 text-xs font-bold text-ink hover:border-[#1db954] transition"
                                    >
                                        All Tracks
                                    </button>
                                    <Link
                                        to={`/profile/${currentTrack.User.id}`}
                                        className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold text-muted hover:text-ink transition"
                                    >
                                        <FiUsers className="w-3 h-3" /> Open Studio
                                    </Link>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* Next in Queue Teaser */}
                    {upNext.length > 0 && (
                        <div className="rounded-2xl bg-subtle/80 dark:bg-[#1f1f1f] p-3.5 border border-line/60 dark:border-white/5 space-y-2.5">
                            <div className="flex items-center justify-between">
                                <span className="text-xs font-extrabold text-ink">Next in queue</span>
                                <button
                                    type="button"
                                    onClick={() => music?.setRightPanelTab('queue')}
                                    className="text-xs font-bold text-muted hover:text-ink"
                                >
                                    Open queue
                                </button>
                            </div>
                            <button
                                type="button"
                                onClick={() => music?.playTrack(upNext[0], queue, music?.contextLabel)}
                                className="w-full flex items-center gap-3 text-left group"
                            >
                                <AlbumCover track={upNext[0]} compact className="w-10 h-10 rounded-md" />
                                <div className="min-w-0 flex-1">
                                    <p className="text-sm font-semibold text-ink group-hover:text-[#1db954] truncate">
                                        {upNext[0].songTitle || 'Untitled'}
                                    </p>
                                    <p className="text-xs text-muted truncate">@{upNext[0].User?.username}</p>
                                </div>
                            </button>
                        </div>
                    )}
                </div>
            )}
        </aside>
    );
}

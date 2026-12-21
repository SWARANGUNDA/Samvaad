import { useNavigate } from 'react-router-dom';
import {
    FiPlay,
    FiPause,
    FiSkipBack,
    FiSkipForward,
    FiShuffle,
    FiRepeat,
    FiVolume2,
    FiVolumeX,
    FiHeart,
    FiRadio,
    FiX,
    FiMusic
} from 'react-icons/fi';
import { apiFetch } from '../config/api';
import { useAuth } from '../context/AuthContext';
import { useMusic, getAlbumGradient } from '../context/MusicContext';
import { useToast } from '../context/ToastContext';

function fmtTime(sec) {
    if (!Number.isFinite(sec) || sec < 0) return '0:00';
    const total = Math.floor(sec);
    const m = Math.floor(total / 60);
    const s = total % 60;
    return `${m}:${String(s).padStart(2, '0')}`;
}

export default function SpotifyPlayerBar() {
    const { isAuthenticated } = useAuth();
    const music = useMusic();
    const toast = useToast();
    const navigate = useNavigate();

    if (!isAuthenticated || !music?.currentTrack) return null;

    const {
        currentTrack,
        isPlaying,
        currentTime,
        duration,
        volume,
        muted,
        shuffle,
        repeat,
        togglePlay,
        playNext,
        playPrev,
        seek,
        setVolume,
        toggleMute,
        toggleShuffle,
        cycleRepeat,
        updateTrackMeta,
        closePlayer
    } = music;

    const pct = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

    const handleToggleLike = async () => {
        try {
            const res = await apiFetch(`/posts/${currentTrack.id}/save`, { method: 'POST' });
            updateTrackMeta(currentTrack.id, { isSaved: res.saved });
            toast.success(res.saved ? 'Added to Liked Songs' : 'Removed from Liked Songs');
        } catch (err) {
            toast.error(err.message);
        }
    };

    const handleHostListenParty = async () => {
        try {
            const party = await apiFetch('/parties', {
                method: 'POST',
                body: {
                    title: currentTrack.songTitle || 'Listening Session',
                    postId: currentTrack.id
                }
            });
            toast.success('Listening Party is live!');
            navigate(`/parties/${party.code}`);
        } catch (err) {
            toast.error(err.message || 'Could not start listening party');
        }
    };

    return (
        <div className="fixed bottom-[82px] md:bottom-0 inset-x-0 z-50 px-2 md:px-4 md:pb-3 pointer-events-none">
            <div className="pointer-events-auto max-w-[1400px] mx-auto rounded-2xl md:rounded-[22px] bg-[#121212] text-white border border-white/10 shadow-[0_12px_40px_rgba(0,0,0,0.55)] px-3.5 sm:px-5 py-2.5 flex items-center gap-3 sm:gap-5">
                {/* Left: Track Art & Title */}
                <button
                    type="button"
                    onClick={() => navigate('/music')}
                    className="flex items-center gap-3 min-w-0 w-auto sm:w-64 text-left shrink-0 group"
                >
                    <div className={`w-12 h-12 rounded-xl bg-gradient-to-br ${getAlbumGradient(currentTrack.id)} flex items-center justify-center shrink-0 ring-1 ring-white/15`}>
                        <FiMusic className={`w-5 h-5 text-white ${isPlaying ? 'animate-pulse' : ''}`} />
                    </div>
                    <div className="min-w-0 flex-1 hidden sm:block">
                        <p className="text-sm font-bold text-white truncate group-hover:underline">
                            {currentTrack.songTitle || 'Untitled Track'}
                        </p>
                        <p className="text-xs text-white/60 truncate">@{currentTrack.User?.username || 'artist'}</p>
                    </div>
                </button>

                <button
                    type="button"
                    onClick={handleToggleLike}
                    aria-label="Save track"
                    className={`hidden sm:flex p-2 rounded-full transition ${
                        currentTrack.isSaved ? 'text-[#1db954]' : 'text-white/60 hover:text-white'
                    }`}
                >
                    <FiHeart className={`w-4 h-4 ${currentTrack.isSaved ? 'fill-[#1db954]' : ''}`} />
                </button>

                {/* Center: Spotify Playback Controls & Scrubber */}
                <div className="flex-1 flex flex-col items-center gap-1 min-w-0">
                    <div className="flex items-center gap-3 sm:gap-4">
                        <button
                            type="button"
                            onClick={toggleShuffle}
                            aria-label="Toggle shuffle"
                            className={`hidden sm:flex transition ${shuffle ? 'text-[#1db954]' : 'text-white/60 hover:text-white'}`}
                        >
                            <FiShuffle className="w-4 h-4" />
                        </button>
                        <button type="button" onClick={playPrev} aria-label="Previous track" className="text-white/80 hover:text-white transition">
                            <FiSkipBack className="w-4 h-4 sm:w-5 sm:h-5 fill-current" />
                        </button>
                        <button
                            type="button"
                            onClick={togglePlay}
                            aria-label={isPlaying ? 'Pause' : 'Play'}
                            className="w-9 h-9 rounded-full bg-white text-[#121212] flex items-center justify-center hover:scale-105 active:scale-95 transition shadow-md"
                        >
                            {isPlaying ? <FiPause className="w-4 h-4 fill-current" /> : <FiPlay className="w-4 h-4 fill-current ml-0.5" />}
                        </button>
                        <button type="button" onClick={playNext} aria-label="Next track" className="text-white/80 hover:text-white transition">
                            <FiSkipForward className="w-4 h-4 sm:w-5 sm:h-5 fill-current" />
                        </button>
                        <button
                            type="button"
                            onClick={cycleRepeat}
                            aria-label="Cycle repeat"
                            className={`hidden sm:flex relative transition ${repeat !== 'off' ? 'text-[#1db954]' : 'text-white/60 hover:text-white'}`}
                        >
                            <FiRepeat className="w-4 h-4" />
                            {repeat === 'one' && <span className="absolute -top-1.5 -right-1.5 text-[8px] font-black">1</span>}
                        </button>
                    </div>

                    {/* Scrubber */}
                    <div className="w-full max-w-xl flex items-center gap-2 text-[11px] text-white/55 font-mono">
                        <span className="w-9 text-right shrink-0">{fmtTime(currentTime)}</span>
                        <input
                            type="range"
                            min={0}
                            max={duration || 100}
                            step={0.5}
                            value={currentTime}
                            onChange={(e) => seek(Number(e.target.value))}
                            aria-label="Seek track"
                            style={{
                                background: `linear-gradient(to right, #1db954 ${pct}%, rgba(255,255,255,0.22) ${pct}%)`
                            }}
                            className="flex-1 h-1 rounded-full appearance-none cursor-pointer accent-[#1db954]"
                        />
                        <span className="w-9 shrink-0">{fmtTime(duration)}</span>
                    </div>
                </div>

                {/* Right: Listen Party + Volume + Close */}
                <div className="hidden md:flex items-center gap-3 w-52 justify-end shrink-0">
                    <button
                        type="button"
                        onClick={handleHostListenParty}
                        title="Listen together in a Party"
                        className="p-2 rounded-full text-white/65 hover:text-[#1db954] hover:bg-white/10 transition"
                    >
                        <FiRadio className="w-4 h-4" />
                    </button>

                    <button type="button" onClick={toggleMute} aria-label="Toggle mute" className="text-white/70 hover:text-white">
                        {muted || volume === 0 ? <FiVolumeX className="w-4 h-4" /> : <FiVolume2 className="w-4 h-4" />}
                    </button>
                    <input
                        type="range"
                        min={0}
                        max={1}
                        step={0.02}
                        value={muted ? 0 : volume}
                        onChange={(e) => setVolume(Number(e.target.value))}
                        aria-label="Volume"
                        className="w-20 h-1 rounded-full appearance-none cursor-pointer bg-white/25 accent-[#1db954]"
                    />
                    <button type="button" onClick={closePlayer} aria-label="Close player" className="text-white/50 hover:text-white">
                        <FiX className="w-4 h-4" />
                    </button>
                </div>

                {/* Compact close button for mobile */}
                <button
                    type="button"
                    onClick={closePlayer}
                    aria-label="Close player"
                    className="md:hidden p-1.5 rounded-full text-white/60 hover:text-white shrink-0"
                >
                    <FiX className="w-4 h-4" />
                </button>
            </div>
        </div>
    );
}

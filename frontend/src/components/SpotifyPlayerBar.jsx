import { useNavigate, useLocation } from 'react-router-dom';
import {
    FiPlay,
    FiPause,
    FiSkipBack,
    FiSkipForward,
    FiShuffle,
    FiRepeat,
    FiVolume2,
    FiVolumeX,
    FiCheck,
    FiPlusCircle,
    FiRadio,
    FiX,
    FiMic,
    FiList,
    FiSidebar,
    FiMaximize2
} from 'react-icons/fi';
import { apiFetch } from '../config/api';
import { useAuth } from '../context/AuthContext';
import { useMusic } from '../context/MusicContext';
import { useToast } from '../context/ToastContext';
import AlbumCover from './AlbumCover';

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
    const location = useLocation();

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
        rightPanelOpen,
        rightPanelTab,
        setRightPanelOpen,
        setRightPanelTab,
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
    const isOnMusicPage = location.pathname === '/music';

    const handleToggleLike = async () => {
        try {
            const res = await apiFetch(`/posts/${currentTrack.id}/save`, { method: 'POST' });
            updateTrackMeta(currentTrack.id, { isSaved: res.saved });
            window.dispatchEvent(new CustomEvent('samvaad:track-saved', {
                detail: { postId: currentTrack.id, saved: res.saved }
            }));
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

    const handleToggleRightPanel = (tab) => {
        if (!isOnMusicPage) {
            setRightPanelTab(tab);
            setRightPanelOpen(true);
            navigate('/music');
            return;
        }
        if (rightPanelOpen && rightPanelTab === tab) {
            setRightPanelOpen(false);
        } else {
            setRightPanelTab(tab);
            setRightPanelOpen(true);
        }
    };

    return (
        <div className="fixed bottom-[82px] md:bottom-0 inset-x-0 z-50 px-2 md:px-2 md:pb-2 pointer-events-none">
            <div className="pointer-events-auto w-full mx-auto rounded-xl md:rounded-lg bg-[#000000] text-white border border-white/10 shadow-[0_12px_40px_rgba(0,0,0,0.65)] px-3 sm:px-4 h-[74px] flex items-center justify-between gap-3 sm:gap-4">
                {/* Left: Track Art + Title + Saved Checkmark */}
                <div className="flex items-center gap-3 min-w-0 sm:w-[28%] lg:w-[30%]">
                    <button
                        type="button"
                        onClick={() => navigate('/music')}
                        className="flex items-center gap-3 min-w-0 text-left group"
                    >
                        <AlbumCover track={currentTrack} className="w-12 h-12 rounded-md ring-1 ring-white/10 shrink-0" />
                        <div className="min-w-0 hidden sm:block">
                            <p className="text-sm font-semibold text-white truncate group-hover:underline">
                                {currentTrack.songTitle || 'Untitled Track'}
                            </p>
                            <p className="text-xs text-[#b3b3b3] truncate">
                                @{currentTrack.User?.username || 'artist'}
                            </p>
                        </div>
                    </button>

                    <button
                        type="button"
                        onClick={handleToggleLike}
                        title={currentTrack.isSaved ? 'Remove from Liked Songs' : 'Save to Liked Songs'}
                        aria-label="Save track"
                        className={`hidden sm:flex shrink-0 transition ${
                            currentTrack.isSaved
                                ? 'w-5 h-5 rounded-full bg-[#1db954] text-black items-center justify-center hover:scale-105'
                                : 'text-[#b3b3b3] hover:text-white'
                        }`}
                    >
                        {currentTrack.isSaved ? <FiCheck className="w-3.5 h-3.5 stroke-[3]" /> : <FiPlusCircle className="w-4 h-4" />}
                    </button>
                </div>

                {/* Center: Spotify Controls & Scrubber */}
                <div className="flex-1 max-w-[600px] flex flex-col items-center gap-1 min-w-0">
                    <div className="flex items-center gap-3 sm:gap-5">
                        <button
                            type="button"
                            onClick={toggleShuffle}
                            aria-label="Toggle shuffle"
                            className={`hidden sm:flex relative transition ${shuffle ? 'text-[#1db954]' : 'text-[#b3b3b3] hover:text-white'}`}
                        >
                            <FiShuffle className="w-4 h-4" />
                            {shuffle && <span className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full bg-[#1db954]" />}
                        </button>
                        <button type="button" onClick={playPrev} aria-label="Previous track" className="text-[#b3b3b3] hover:text-white transition">
                            <FiSkipBack className="w-4 h-4 fill-current" />
                        </button>
                        <button
                            type="button"
                            onClick={togglePlay}
                            aria-label={isPlaying ? 'Pause' : 'Play'}
                            className="w-8 h-8 rounded-full bg-white text-black flex items-center justify-center hover:scale-105 active:scale-95 transition"
                        >
                            {isPlaying ? <FiPause className="w-4 h-4 fill-current" /> : <FiPlay className="w-4 h-4 fill-current ml-0.5" />}
                        </button>
                        <button type="button" onClick={playNext} aria-label="Next track" className="text-[#b3b3b3] hover:text-white transition">
                            <FiSkipForward className="w-4 h-4 fill-current" />
                        </button>
                        <button
                            type="button"
                            onClick={cycleRepeat}
                            aria-label="Cycle repeat"
                            className={`hidden sm:flex relative transition ${repeat !== 'off' ? 'text-[#1db954]' : 'text-[#b3b3b3] hover:text-white'}`}
                        >
                            <FiRepeat className="w-4 h-4" />
                            {repeat === 'one' && <span className="absolute -top-1.5 -right-1.5 text-[8px] font-black">1</span>}
                            {repeat !== 'off' && <span className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full bg-[#1db954]" />}
                        </button>
                    </div>

                    <div className="w-full flex items-center gap-2 text-[11px] text-[#b3b3b3] font-mono tabular-nums">
                        <span className="w-8 text-right shrink-0">{fmtTime(currentTime)}</span>
                        <input
                            type="range"
                            min={0}
                            max={duration || 100}
                            step={0.5}
                            value={currentTime}
                            onChange={(e) => seek(Number(e.target.value))}
                            aria-label="Seek track"
                            style={{
                                background: `linear-gradient(to right, #ffffff ${pct}%, rgba(255,255,255,0.28) ${pct}%)`
                            }}
                            className="flex-1 h-1 rounded-full appearance-none cursor-pointer accent-[#1db954]"
                        />
                        <span className="w-8 shrink-0">{fmtTime(duration)}</span>
                    </div>
                </div>

                {/* Right: Lyrics, Queue, Now Playing Sidebar, Listen Party, Volume, Close */}
                <div className="hidden md:flex items-center justify-end gap-2.5 lg:gap-3 sm:w-[28%] lg:w-[30%]">
                    <button
                        type="button"
                        onClick={() => {
                            if (!isOnMusicPage) navigate('/music');
                            setTimeout(() => window.dispatchEvent(new CustomEvent('samvaad:open-lyrics')), 60);
                        }}
                        title="Lyrics & timestamped notes"
                        aria-label="Lyrics and notes"
                        className="text-[#b3b3b3] hover:text-white transition"
                    >
                        <FiMic className="w-4 h-4" />
                    </button>

                    <button
                        type="button"
                        onClick={() => handleToggleRightPanel('queue')}
                        title="Queue"
                        aria-label="Toggle queue"
                        className={`transition ${isOnMusicPage && rightPanelOpen && rightPanelTab === 'queue' ? 'text-[#1db954]' : 'text-[#b3b3b3] hover:text-white'}`}
                    >
                        <FiList className="w-4 h-4" />
                    </button>

                    <button
                        type="button"
                        onClick={() => handleToggleRightPanel('now')}
                        title="Now Playing panel"
                        aria-label="Toggle now playing panel"
                        className={`transition ${isOnMusicPage && rightPanelOpen && rightPanelTab === 'now' ? 'text-[#1db954]' : 'text-[#b3b3b3] hover:text-white'}`}
                    >
                        <FiSidebar className="w-4 h-4 rotate-180" />
                    </button>

                    <button
                        type="button"
                        onClick={handleHostListenParty}
                        title="Listen together in a Party"
                        aria-label="Host listening party"
                        className="text-[#b3b3b3] hover:text-[#1db954] transition"
                    >
                        <FiRadio className="w-4 h-4" />
                    </button>

                    <div className="flex items-center gap-1.5">
                        <button type="button" onClick={toggleMute} aria-label="Toggle mute" className="text-[#b3b3b3] hover:text-white">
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
                            style={{
                                background: `linear-gradient(to right, #ffffff ${(muted ? 0 : volume) * 100}%, rgba(255,255,255,0.28) ${(muted ? 0 : volume) * 100}%)`
                            }}
                            className="w-20 h-1 rounded-full appearance-none cursor-pointer accent-[#1db954]"
                        />
                    </div>

                    {!isOnMusicPage && (
                        <button
                            type="button"
                            onClick={() => navigate('/music')}
                            title="Open Music workspace"
                            aria-label="Open Music workspace"
                            className="text-[#b3b3b3] hover:text-white transition"
                        >
                            <FiMaximize2 className="w-3.5 h-3.5" />
                        </button>
                    )}

                    <button type="button" onClick={closePlayer} aria-label="Close player" className="text-[#b3b3b3]/70 hover:text-white ml-0.5">
                        <FiX className="w-4 h-4" />
                    </button>
                </div>

                {/* Compact close button for mobile */}
                <button
                    type="button"
                    onClick={closePlayer}
                    aria-label="Close player"
                    className="md:hidden p-1.5 rounded-full text-white/70 hover:text-white shrink-0"
                >
                    <FiX className="w-4 h-4" />
                </button>
            </div>
        </div>
    );
}

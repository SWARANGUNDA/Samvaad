import { createContext, useContext, useState, useRef, useEffect, useCallback } from 'react';
import { apiFetch, getMediaUrl } from '../config/api';

const MusicContext = createContext(null);

const ALBUM_GRADIENTS = [
    'from-[#1db954] via-[#0f766e] to-[#111017]',
    'from-[#ff5530] via-[#d93e1b] to-[#6d28d9]',
    'from-[#7c3aed] via-[#5b21b6] to-[#0f172a]',
    'from-[#f59e0b] via-[#ea580c] to-[#1e1829]',
    'from-[#00726f] via-[#0284c7] to-[#1e1b4b]',
    'from-[#e11d48] via-[#be123c] to-[#312e81]'
];

// eslint-disable-next-line react-refresh/only-export-components
export function getAlbumGradient(id = 0) {
    return ALBUM_GRADIENTS[Math.abs(Number(id) || 0) % ALBUM_GRADIENTS.length];
}

export const MusicProvider = ({ children }) => {
    const audioRef = useRef(null);
    const [queue, setQueue] = useState([]);
    const [currentTrack, setCurrentTrack] = useState(null);
    const [contextLabel, setContextLabel] = useState('Soundwaves Radio');
    const [isPlaying, setIsPlaying] = useState(false);
    const [currentTime, setCurrentTime] = useState(0);
    const [duration, setDuration] = useState(0);
    const [volume, setVolumeState] = useState(0.8);
    const [muted, setMuted] = useState(false);
    const [shuffle, setShuffle] = useState(false);
    const [repeat, setRepeat] = useState('off'); // 'off' | 'all' | 'one'
    const [rightPanelTab, setRightPanelTab] = useState('now'); // 'now' | 'queue'
    const [rightPanelOpen, setRightPanelOpen] = useState(true);

    const loadAndPlay = useCallback((track, list = null, nextContextLabel = null) => {
        if (!track) return;
        const url = getMediaUrl(track.mediaUrl);
        if (!url) return;

        if (nextContextLabel) {
            setContextLabel(nextContextLabel);
        }

        if (Array.isArray(list) && list.length > 0) {
            setQueue(list);
        } else {
            setQueue((prev) => (prev.some((t) => t.id === track.id) ? prev : [...prev, track]));
        }

        const el = audioRef.current;
        if (currentTrack?.id === track.id && el) {
            if (el.paused) el.play().catch(() => {});
            else el.pause();
            return;
        }

        setCurrentTrack(track);
        setCurrentTime(0);
        setDuration(0);
        if (el) {
            el.src = url;
            el.load();
            el.play().catch(() => {});
        }
        apiFetch(`/posts/${track.id}/view`, { method: 'POST', skipAuthRedirect: true }).catch(() => {});
    }, [currentTrack?.id]);

    const togglePlay = useCallback(() => {
        const el = audioRef.current;
        if (!el || !currentTrack) return;
        if (el.paused) el.play().catch(() => {});
        else el.pause();
    }, [currentTrack]);

    const seek = useCallback((sec) => {
        const el = audioRef.current;
        if (!el || !Number.isFinite(sec)) return;
        el.currentTime = Math.max(0, Math.min(duration || sec, sec));
        setCurrentTime(el.currentTime);
    }, [duration]);

    const playNext = useCallback(() => {
        if (!queue.length || !currentTrack) return;
        if (shuffle && queue.length > 1) {
            const others = queue.filter((t) => t.id !== currentTrack.id);
            const pick = others[Math.floor(Math.random() * others.length)];
            loadAndPlay(pick, queue);
            return;
        }
        const idx = queue.findIndex((t) => t.id === currentTrack.id);
        if (idx === -1) {
            loadAndPlay(queue[0], queue);
            return;
        }
        const nextIdx = idx + 1;
        if (nextIdx < queue.length) {
            loadAndPlay(queue[nextIdx], queue);
        } else if (repeat === 'all') {
            loadAndPlay(queue[0], queue);
        } else {
            setIsPlaying(false);
        }
    }, [queue, currentTrack, shuffle, repeat, loadAndPlay]);

    const playPrev = useCallback(() => {
        const el = audioRef.current;
        if (el && el.currentTime > 3) {
            el.currentTime = 0;
            return;
        }
        if (!queue.length || !currentTrack) return;
        const idx = queue.findIndex((t) => t.id === currentTrack.id);
        const prevIdx = idx <= 0 ? queue.length - 1 : idx - 1;
        loadAndPlay(queue[prevIdx], queue);
    }, [queue, currentTrack, loadAndPlay]);

    const setVolume = useCallback((val) => {
        const clamped = Math.max(0, Math.min(1, Number(val)));
        setVolumeState(clamped);
        if (clamped > 0) setMuted(false);
        if (audioRef.current) {
            audioRef.current.volume = clamped;
            audioRef.current.muted = clamped === 0;
        }
    }, []);

    const toggleMute = useCallback(() => {
        setMuted((prev) => {
            const next = !prev;
            if (audioRef.current) audioRef.current.muted = next;
            return next;
        });
    }, []);

    const cycleRepeat = useCallback(() => {
        setRepeat((r) => (r === 'off' ? 'all' : r === 'all' ? 'one' : 'off'));
    }, []);

    const updateTrackMeta = useCallback((trackId, partial) => {
        setQueue((prev) => prev.map((t) => (t.id === trackId ? { ...t, ...partial } : t)));
        setCurrentTrack((prev) => (prev && prev.id === trackId ? { ...prev, ...partial } : prev));
    }, []);

    const closePlayer = useCallback(() => {
        const el = audioRef.current;
        if (el) {
            el.pause();
            el.removeAttribute('src');
            el.load();
        }
        setCurrentTrack(null);
        setIsPlaying(false);
        setCurrentTime(0);
        setDuration(0);
    }, []);

    useEffect(() => {
        if (audioRef.current) {
            audioRef.current.volume = muted ? 0 : volume;
        }
    }, [volume, muted]);

    useEffect(() => {
        const stop = () => closePlayer();
        window.addEventListener('samvaad:logout', stop);
        window.addEventListener('samvaad:auth-expired', stop);
        return () => {
            window.removeEventListener('samvaad:logout', stop);
            window.removeEventListener('samvaad:auth-expired', stop);
        };
    }, [closePlayer]);

    const handleEnded = () => {
        if (repeat === 'one' && audioRef.current) {
            audioRef.current.currentTime = 0;
            audioRef.current.play().catch(() => {});
            return;
        }
        playNext();
    };

    return (
        <MusicContext.Provider value={{
            queue,
            currentTrack,
            contextLabel,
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
            playTrack: loadAndPlay,
            togglePlay,
            playNext,
            playPrev,
            seek,
            setVolume,
            toggleMute,
            toggleShuffle: () => setShuffle((s) => !s),
            cycleRepeat,
            updateTrackMeta,
            closePlayer
        }}>
            {children}
            <audio
                ref={audioRef}
                preload="metadata"
                onPlay={() => setIsPlaying(true)}
                onPause={() => setIsPlaying(false)}
                onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
                onLoadedMetadata={(e) => setDuration(e.currentTarget.duration || 0)}
                onEnded={handleEnded}
                className="hidden"
            />
        </MusicContext.Provider>
    );
};

// eslint-disable-next-line react-refresh/only-export-components
export const useMusic = () => useContext(MusicContext);

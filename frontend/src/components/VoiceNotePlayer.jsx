import { useState, useRef, useEffect } from 'react';
import { FiPlay, FiPause, FiMic } from 'react-icons/fi';

const BARS = [28, 52, 76, 40, 88, 62, 34, 72, 95, 58, 44, 82, 66, 36, 70, 90, 50, 32, 64, 46, 78, 54, 38, 60];

function fmtTime(sec) {
    if (!Number.isFinite(sec) || sec < 0) return '0:00';
    const total = Math.floor(sec);
    return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

export default function VoiceNotePlayer({ src, durationHint = 0, isMine = false }) {
    const audioRef = useRef(null);
    const [playing, setPlaying] = useState(false);
    const [currentTime, setCurrentTime] = useState(0);
    const [duration, setDuration] = useState(durationHint || 0);
    const [rate, setRate] = useState(1);

    useEffect(() => {
        if (audioRef.current) audioRef.current.playbackRate = rate;
    }, [rate]);

    const toggle = (e) => {
        e.stopPropagation();
        const el = audioRef.current;
        if (!el) return;
        if (el.paused) {
            el.play().catch(() => {});
        } else {
            el.pause();
        }
    };

    const effectiveDur = duration || durationHint || 0;
    const progress = effectiveDur > 0 ? Math.min(1, currentTime / effectiveDur) : 0;

    const handleSeek = (ratio) => {
        const el = audioRef.current;
        if (!el || !effectiveDur) return;
        const next = Math.max(0, Math.min(effectiveDur, ratio * effectiveDur));
        el.currentTime = next;
        setCurrentTime(next);
    };

    const cycleRate = (e) => {
        e.stopPropagation();
        setRate((r) => (r === 1 ? 1.5 : r === 1.5 ? 2 : 1));
    };

    return (
        <div
            className={`flex items-center gap-3 px-3.5 py-2.5 rounded-2xl min-w-[235px] max-w-[300px] ${
                isMine
                    ? 'bg-gradient-to-br from-[#d93e1b] to-[#ea580c] text-white rounded-br-sm sticker-shadow'
                    : 'bg-surface border-2 border-line text-ink rounded-bl-sm'
            }`}
        >
            <button
                type="button"
                onClick={toggle}
                aria-label={playing ? 'Pause voice note' : 'Play voice note'}
                className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 transition active:scale-95 ${
                    isMine
                        ? 'bg-white text-[#d93e1b]'
                        : 'bg-accent-fill text-white'
                }`}
            >
                {playing ? <FiPause className="w-4 h-4 fill-current" /> : <FiPlay className="w-4 h-4 fill-current ml-0.5" />}
            </button>

            <div className="flex-1 min-w-0 space-y-1.5">
                {/* Interactive Waveform Bars */}
                <div className="flex items-center gap-[2px] h-7" role="slider" aria-label="Voice note progress" aria-valuenow={Math.round(progress * 100)} aria-valuemin={0} aria-valuemax={100} tabIndex={0}>
                    {BARS.map((height, idx) => {
                        const barRatio = (idx + 1) / BARS.length;
                        const active = barRatio <= progress;
                        return (
                            <button
                                key={idx}
                                type="button"
                                onClick={(e) => {
                                    e.stopPropagation();
                                    handleSeek(idx / BARS.length);
                                }}
                                aria-label={`Seek to ${Math.round((idx / BARS.length) * 100)}%`}
                                style={{ height: `${height}%` }}
                                className={`flex-1 rounded-full transition-colors ${
                                    isMine
                                        ? (active ? 'bg-white' : 'bg-white/35 hover:bg-white/60')
                                        : (active ? 'bg-accent-fill' : 'bg-line hover:bg-muted/50')
                                }`}
                            />
                        );
                    })}
                </div>

                <div className={`flex items-center justify-between text-[10px] font-bold font-mono tabular-nums ${isMine ? 'text-white/85' : 'text-muted'}`}>
                    <span className="inline-flex items-center gap-1">
                        <FiMic className="w-3 h-3" />
                        {fmtTime(playing || currentTime > 0 ? currentTime : effectiveDur)}
                    </span>
                    <button
                        type="button"
                        onClick={cycleRate}
                        className={`px-1.5 py-0.5 rounded-full text-[9px] font-extrabold transition ${
                            isMine ? 'bg-white/20 hover:bg-white/30 text-white' : 'bg-subtle hover:bg-line text-ink'
                        }`}
                    >
                        {rate}x
                    </button>
                </div>
            </div>

            <audio
                ref={audioRef}
                src={src}
                preload="metadata"
                onPlay={() => setPlaying(true)}
                onPause={() => setPlaying(false)}
                onEnded={() => {
                    setPlaying(false);
                    setCurrentTime(0);
                }}
                onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
                onLoadedMetadata={(e) => {
                    if (Number.isFinite(e.currentTarget.duration) && e.currentTarget.duration > 0) {
                        setDuration(e.currentTarget.duration);
                    }
                }}
                className="hidden"
            />
        </div>
    );
}

import { useState, useEffect, useRef } from 'react';
import { FiTrash2, FiSend } from 'react-icons/fi';

function pickSupportedMime() {
    if (typeof window === 'undefined' || !window.MediaRecorder) return '';
    const candidates = [
        'audio/webm;codecs=opus',
        'audio/webm',
        'audio/mp4',
        'audio/ogg;codecs=opus',
        'audio/ogg'
    ];
    return candidates.find((m) => MediaRecorder.isTypeSupported?.(m)) || '';
}

function fmtElapsed(sec) {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${String(s).padStart(2, '0')}`;
}

export default function VoiceRecorderBar({ onSend, onCancel, onError }) {
    const [elapsed, setElapsed] = useState(0);
    const [stopping, setStopping] = useState(false);

    const recorderRef = useRef(null);
    const streamRef = useRef(null);
    const chunksRef = useRef([]);
    const actionRef = useRef('cancel'); // 'cancel' | 'send'
    const elapsedRef = useRef(0);
    const startedRef = useRef(false);

    useEffect(() => {
        if (startedRef.current) return;
        startedRef.current = true;

        let timer = null;
        let active = true;

        const stopTracks = () => {
            if (streamRef.current) {
                streamRef.current.getTracks().forEach((t) => t.stop());
                streamRef.current = null;
            }
        };

        const init = async () => {
            if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
                onError?.('Voice recording is not supported in this browser.');
                onCancel?.();
                return;
            }
            try {
                const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
                if (!active) {
                    stream.getTracks().forEach((t) => t.stop());
                    return;
                }
                streamRef.current = stream;
                const mimeType = pickSupportedMime();
                const recorder = mimeType
                    ? new MediaRecorder(stream, { mimeType })
                    : new MediaRecorder(stream);
                recorderRef.current = recorder;
                chunksRef.current = [];

                recorder.ondataavailable = (e) => {
                    if (e.data && e.data.size > 0) chunksRef.current.push(e.data);
                };

                recorder.onstop = () => {
                    stopTracks();
                    if (timer) clearInterval(timer);
                    if (actionRef.current === 'send' && chunksRef.current.length > 0) {
                        const type = recorder.mimeType || mimeType || 'audio/webm';
                        const ext = type.includes('mp4') ? 'm4a' : type.includes('ogg') ? 'ogg' : 'webm';
                        const blob = new Blob(chunksRef.current, { type });
                        const file = new File([blob], `voice-${Date.now()}.${ext}`, { type: type.split(';')[0] });
                        onSend?.(file, Math.max(1, elapsedRef.current));
                    } else {
                        onCancel?.();
                    }
                };

                recorder.start(200);
                timer = setInterval(() => {
                    elapsedRef.current += 1;
                    setElapsed(elapsedRef.current);
                    if (elapsedRef.current >= 180) {
                        actionRef.current = 'send';
                        if (recorder.state !== 'inactive') recorder.stop();
                    }
                }, 1000);
            } catch {
                stopTracks();
                onError?.('Microphone permission denied or unavailable.');
                onCancel?.();
            }
        };

        init();

        return () => {
            active = false;
            if (timer) clearInterval(timer);
            const rec = recorderRef.current;
            if (rec && rec.state !== 'inactive') {
                actionRef.current = 'cancel';
                rec.stop();
            } else {
                stopTracks();
            }
        };
    }, [onCancel, onError, onSend]);

    const handleCancel = () => {
        actionRef.current = 'cancel';
        if (recorderRef.current && recorderRef.current.state !== 'inactive') {
            setStopping(true);
            recorderRef.current.stop();
        } else {
            onCancel?.();
        }
    };

    const handleFinishAndSend = () => {
        actionRef.current = 'send';
        if (recorderRef.current && recorderRef.current.state !== 'inactive') {
            setStopping(true);
            recorderRef.current.stop();
        }
    };

    return (
        <div className="flex-1 flex items-center gap-3 px-3.5 py-2 rounded-2xl bg-rose-soft/60 border-2 border-danger/30 min-w-0">
            <button
                type="button"
                onClick={handleCancel}
                disabled={stopping}
                aria-label="Discard voice note"
                title="Discard recording"
                className="w-8 h-8 rounded-full bg-surface text-danger hover:bg-danger hover:text-white flex items-center justify-center shrink-0 transition"
            >
                <FiTrash2 className="w-4 h-4" />
            </button>

            <div className="flex items-center gap-2 min-w-0 flex-1">
                <span className="w-2.5 h-2.5 rounded-full bg-danger animate-pulse shrink-0" />
                <span className="text-xs font-extrabold font-mono tabular-nums text-danger">
                    {fmtElapsed(elapsed)}
                </span>
                <div className="flex items-center gap-0.5 h-4 overflow-hidden">
                    {[40, 75, 55, 95, 65, 45, 85, 60, 35, 90, 50, 70].map((h, i) => (
                        <span
                            key={i}
                            style={{ height: `${h}%`, animationDelay: `${i * 75}ms` }}
                            className="w-[3px] rounded-full bg-danger/70 animate-pulse"
                        />
                    ))}
                </div>
                <span className="hidden sm:inline text-xs font-semibold text-ink/75 truncate">
                    {stopping ? 'Sending...' : 'Recording'}
                </span>
            </div>

            <button
                type="button"
                onClick={handleFinishAndSend}
                disabled={stopping || elapsed < 0}
                aria-label="Send voice note"
                className="w-9 h-9 rounded-full bg-accent-fill hover:bg-accent-fill-hover text-white flex items-center justify-center shrink-0 active:scale-95 transition disabled:opacity-50"
            >
                <FiSend className="w-4 h-4" />
            </button>
        </div>
    );
}

import { createContext, useContext, useState, useRef, useEffect, useCallback } from 'react';
import { useSocket, useSocketEvent } from './SocketContext';
import { useMusic } from './MusicContext';
import { useToast } from './ToastContext';

const CallContext = createContext(null);

function getIceServers() {
    const servers = [
        { urls: 'stun:stun.l.google.com:19302' },
        { urls: 'stun:stun1.l.google.com:19302' }
    ];
    if (import.meta.env.VITE_TURN_URL) {
        servers.push({
            urls: import.meta.env.VITE_TURN_URL,
            username: import.meta.env.VITE_TURN_USERNAME || '',
            credential: import.meta.env.VITE_TURN_CREDENTIAL || ''
        });
    }
    return servers;
}

// Gentle synthesized ringtone via Web Audio API (no external MP3 required)
function startRingtone(kind = 'incoming') {
    let stopped = false;
    let ctx = null;
    let timer = null;

    const pulse = () => {
        if (stopped) return;
        try {
            if (!ctx) {
                const AudioCtx = window.AudioContext || window.webkitAudioContext;
                if (!AudioCtx) return;
                ctx = new AudioCtx();
            }
            const now = ctx.currentTime;
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(kind === 'incoming' ? 587.33 : 440, now);
            if (kind === 'incoming') {
                osc.frequency.setValueAtTime(783.99, now + 0.16);
            }
            gain.gain.setValueAtTime(0.0001, now);
            gain.gain.exponentialRampToValueAtTime(0.08, now + 0.04);
            gain.gain.exponentialRampToValueAtTime(0.0001, now + (kind === 'incoming' ? 0.55 : 0.45));
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start(now);
            osc.stop(now + 0.6);
        } catch {
            // Browser autoplay policy may silence before interaction
        }
    };

    pulse();
    timer = setInterval(pulse, kind === 'incoming' ? 2000 : 2800);

    return () => {
        stopped = true;
        if (timer) clearInterval(timer);
        if (ctx) {
            ctx.close().catch(() => {});
            ctx = null;
        }
    };
}

export const CallProvider = ({ children }) => {
    const { socket } = useSocket() || {};
    const music = useMusic();
    const toast = useToast();

    const [callState, setCallState] = useState('idle'); // idle | calling | incoming | connected
    const [callType, setCallType] = useState('audio'); // audio | video
    const [peer, setPeer] = useState(null);
    const [callId, setCallId] = useState(null);
    const [durationSec, setDurationSec] = useState(0);
    const [muted, setMuted] = useState(false);
    const [cameraOff, setCameraOff] = useState(false);
    const [remoteCameraOff, setRemoteCameraOff] = useState(false);
    const [minimized, setMinimized] = useState(false);
    const [localStream, setLocalStream] = useState(null);
    const [remoteStream, setRemoteStream] = useState(null);
    const [facingMode, setFacingMode] = useState('user');

    const pcRef = useRef(null);
    const localStreamRef = useRef(null);
    const callIdRef = useRef(null);
    const pendingOfferRef = useRef(null);
    const pendingCandidatesRef = useRef([]);
    const pendingLocalCandidatesRef = useRef([]);
    const ringStopRef = useRef(null);
    const timerRef = useRef(null);
    const autoMissTimerRef = useRef(null);

    const stopRing = useCallback(() => {
        if (ringStopRef.current) {
            ringStopRef.current();
            ringStopRef.current = null;
        }
    }, []);

    const cleanupCall = useCallback(() => {
        stopRing();
        if (timerRef.current) {
            clearInterval(timerRef.current);
            timerRef.current = null;
        }
        if (autoMissTimerRef.current) {
            clearTimeout(autoMissTimerRef.current);
            autoMissTimerRef.current = null;
        }
        if (pcRef.current) {
            try { pcRef.current.close(); } catch { /* ignore */ }
            pcRef.current = null;
        }
        if (localStreamRef.current) {
            localStreamRef.current.getTracks().forEach((t) => t.stop());
            localStreamRef.current = null;
        }
        pendingOfferRef.current = null;
        pendingCandidatesRef.current = [];
        pendingLocalCandidatesRef.current = [];
        callIdRef.current = null;
        setCallId(null);
        setCallState('idle');
        setPeer(null);
        setLocalStream(null);
        setRemoteStream(null);
        setDurationSec(0);
        setMuted(false);
        setCameraOff(false);
        setRemoteCameraOff(false);
        setMinimized(false);
    }, [stopRing]);

    const startTimer = useCallback(() => {
        if (timerRef.current) clearInterval(timerRef.current);
        setDurationSec(0);
        timerRef.current = setInterval(() => {
            setDurationSec((s) => s + 1);
        }, 1000);
    }, []);

    const createPeerConnection = useCallback((activeCallId, stream) => {
        const pc = new RTCPeerConnection({ iceServers: getIceServers() });
        const remote = new MediaStream();
        setRemoteStream(remote);

        if (stream) {
            stream.getTracks().forEach((track) => pc.addTrack(track, stream));
        }

        pc.ontrack = (event) => {
            event.streams[0]?.getTracks().forEach((t) => remote.addTrack(t));
        };

        pc.onicecandidate = (event) => {
            if (!event.candidate || !socket) return;
            const cid = activeCallId || callIdRef.current;
            if (cid) {
                socket.emit('call:ice-candidate', {
                    callId: cid,
                    candidate: event.candidate
                });
            } else {
                pendingLocalCandidatesRef.current.push(event.candidate);
            }
        };

        pc.onconnectionstatechange = () => {
            if (pc.connectionState === 'connected') {
                stopRing();
                setCallState('connected');
                startTimer();
            } else if (pc.connectionState === 'failed') {
                toast.error('Call connection lost');
                cleanupCall();
            }
        };

        pcRef.current = pc;
        return pc;
    }, [socket, stopRing, startTimer, toast, cleanupCall]);

    const flushCandidates = useCallback(async (pc) => {
        const queued = pendingCandidatesRef.current.splice(0);
        for (const cand of queued) {
            try {
                await pc.addIceCandidate(new RTCIceCandidate(cand));
            } catch {
                // Ignore stale ICE candidates
            }
        }
    }, []);

    const pauseMusicIfPlaying = useCallback(() => {
        if (music?.isPlaying) music.togglePlay();
    }, [music]);

    const startCall = useCallback(async ({ targetUser, type = 'audio', conversationId = null }) => {
        if (!socket?.connected) {
            toast.error('Real-time connection unavailable. Please retry in a moment.');
            return;
        }
        if (!targetUser?.id) return;
        if (callState !== 'idle') {
            toast.info('You are already in a call');
            return;
        }

        pauseMusicIfPlaying();
        let stream;
        try {
            stream = await navigator.mediaDevices.getUserMedia({
                audio: true,
                video: type === 'video' ? { facingMode: 'user' } : false
            });
        } catch {
            toast.error(type === 'video'
                ? 'Camera or microphone permission denied.'
                : 'Microphone permission denied.');
            return;
        }

        localStreamRef.current = stream;
        setLocalStream(stream);
        setCallType(type);
        setPeer(targetUser);
        setMuted(false);
        setCameraOff(type !== 'video');
        setRemoteCameraOff(false);
        setCallState('calling');

        try {
            const pc = createPeerConnection(null, stream);
            const offer = await pc.createOffer();
            await pc.setLocalDescription(offer);

            socket.emit('call:offer', {
                targetUserId: targetUser.id,
                callType: type,
                conversationId,
                offer
            }, (ack) => {
                if (ack?.error) {
                    toast.error(ack.error);
                    cleanupCall();
                    return;
                }
                callIdRef.current = ack.callId;
                setCallId(ack.callId);

                // Flush any ICE candidates gathered while waiting for callId ack
                const early = pendingLocalCandidatesRef.current.splice(0);
                for (const cand of early) {
                    socket.emit('call:ice-candidate', { callId: ack.callId, candidate: cand });
                }

                ringStopRef.current = startRingtone('outgoing');
                // Auto-mark missed after 35s unanswered
                autoMissTimerRef.current = setTimeout(() => {
                    if (callIdRef.current) {
                        socket.emit('call:reject', { callId: callIdRef.current, reason: 'missed' });
                        cleanupCall();
                        toast.info('No answer');
                    }
                }, 35000);
            });
        } catch {
            toast.error('Could not start call');
            cleanupCall();
        }
    }, [socket, callState, pauseMusicIfPlaying, createPeerConnection, toast, cleanupCall]);

    const acceptCall = useCallback(async () => {
        if (!socket || !pendingOfferRef.current || !callIdRef.current) return;
        stopRing();
        pauseMusicIfPlaying();

        let stream;
        try {
            stream = await navigator.mediaDevices.getUserMedia({
                audio: true,
                video: callType === 'video' ? { facingMode: 'user' } : false
            });
        } catch {
            toast.error(callType === 'video'
                ? 'Camera or microphone permission denied.'
                : 'Microphone permission denied.');
            socket.emit('call:reject', { callId: callIdRef.current, reason: 'declined' });
            cleanupCall();
            return;
        }

        localStreamRef.current = stream;
        setLocalStream(stream);
        setMuted(false);
        setCameraOff(callType !== 'video');

        try {
            const pc = createPeerConnection(callIdRef.current, stream);
            await pc.setRemoteDescription(new RTCSessionDescription(pendingOfferRef.current));
            await flushCandidates(pc);

            const answer = await pc.createAnswer();
            await pc.setLocalDescription(answer);

            socket.emit('call:answer', { callId: callIdRef.current, answer });
            setCallState('connected');
            startTimer();
        } catch {
            toast.error('Failed to connect call');
            cleanupCall();
        }
    }, [socket, callType, stopRing, pauseMusicIfPlaying, createPeerConnection, flushCandidates, startTimer, toast, cleanupCall]);

    const declineCall = useCallback(() => {
        if (socket && callIdRef.current) {
            socket.emit('call:reject', { callId: callIdRef.current, reason: 'declined' });
        }
        cleanupCall();
    }, [socket, cleanupCall]);

    const endCall = useCallback(() => {
        if (socket && callIdRef.current) {
            socket.emit('call:hangup', { callId: callIdRef.current });
        }
        cleanupCall();
    }, [socket, cleanupCall]);

    const toggleMute = useCallback(() => {
        const stream = localStreamRef.current;
        if (!stream) return;
        const next = !muted;
        stream.getAudioTracks().forEach((t) => { t.enabled = !next; });
        setMuted(next);
        if (socket && callIdRef.current) {
            socket.emit('call:media-state', { callId: callIdRef.current, muted: next, cameraOff });
        }
    }, [muted, cameraOff, socket]);

    const toggleCamera = useCallback(() => {
        const stream = localStreamRef.current;
        if (!stream || callType !== 'video') return;
        const next = !cameraOff;
        stream.getVideoTracks().forEach((t) => { t.enabled = !next; });
        setCameraOff(next);
        if (socket && callIdRef.current) {
            socket.emit('call:media-state', { callId: callIdRef.current, muted, cameraOff: next });
        }
    }, [cameraOff, callType, muted, socket]);

    const switchCamera = useCallback(async () => {
        if (callType !== 'video' || !localStreamRef.current || !pcRef.current) return;
        const nextMode = facingMode === 'user' ? 'environment' : 'user';
        try {
            const nextStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: nextMode } });
            const nextTrack = nextStream.getVideoTracks()[0];
            if (!nextTrack) return;
            const sender = pcRef.current.getSenders().find((s) => s.track?.kind === 'video');
            if (sender) await sender.replaceTrack(nextTrack);
            const oldTrack = localStreamRef.current.getVideoTracks()[0];
            if (oldTrack) {
                localStreamRef.current.removeTrack(oldTrack);
                oldTrack.stop();
            }
            localStreamRef.current.addTrack(nextTrack);
            setFacingMode(nextMode);
            setLocalStream(new MediaStream(localStreamRef.current.getTracks()));
        } catch {
            toast.error('Could not switch camera');
        }
    }, [callType, facingMode, toast]);

    // Incoming WebRTC socket listeners
    useSocketEvent('call:incoming', (payload) => {
        if (!payload?.callId || !payload?.offer) return;
        if (callState !== 'idle') {
            socket?.emit('call:reject', { callId: payload.callId, reason: 'busy' });
            return;
        }
        callIdRef.current = payload.callId;
        pendingOfferRef.current = payload.offer;
        pendingCandidatesRef.current = [];
        setCallId(payload.callId);
        setCallType(payload.callType === 'video' ? 'video' : 'audio');
        setPeer(payload.caller);
        setCallState('incoming');
        setMinimized(false);
        ringStopRef.current = startRingtone('incoming');
    });

    useSocketEvent('call:answered', async (payload) => {
        if (!pcRef.current || !payload?.answer) return;
        if (autoMissTimerRef.current) {
            clearTimeout(autoMissTimerRef.current);
            autoMissTimerRef.current = null;
        }
        stopRing();
        try {
            await pcRef.current.setRemoteDescription(new RTCSessionDescription(payload.answer));
            await flushCandidates(pcRef.current);
            setCallState('connected');
            startTimer();
        } catch {
            toast.error('Call handshake failed');
            cleanupCall();
        }
    });

    useSocketEvent('call:ice-candidate', async (payload) => {
        if (!payload?.candidate) return;
        if (pcRef.current && pcRef.current.remoteDescription) {
            try {
                await pcRef.current.addIceCandidate(new RTCIceCandidate(payload.candidate));
            } catch {
                // Ignore stale ICE
            }
        } else {
            pendingCandidatesRef.current.push(payload.candidate);
        }
    });

    useSocketEvent('call:media-state', (payload) => {
        if (payload?.callId && payload.callId === callIdRef.current) {
            setRemoteCameraOff(Boolean(payload.cameraOff));
        }
    });

    useSocketEvent('call:ended', (payload) => {
        if (payload?.callId && payload.callId !== callIdRef.current) return;
        const msg = payload?.reason === 'declined'
            ? 'Call declined'
            : payload?.reason === 'missed'
                ? 'Missed call'
                : payload?.reason === 'disconnected'
                    ? 'Peer disconnected'
                    : 'Call ended';
        if (callState !== 'idle') toast.info(msg);
        cleanupCall();
    });

    // Clean up on logout or session expiry
    useEffect(() => {
        const stop = () => cleanupCall();
        window.addEventListener('samvaad:logout', stop);
        window.addEventListener('samvaad:auth-expired', stop);
        return () => {
            window.removeEventListener('samvaad:logout', stop);
            window.removeEventListener('samvaad:auth-expired', stop);
            cleanupCall();
        };
    }, [cleanupCall]);

    return (
        <CallContext.Provider value={{
            callState,
            callType,
            peer,
            callId,
            durationSec,
            muted,
            cameraOff,
            remoteCameraOff,
            minimized,
            setMinimized,
            localStream,
            remoteStream,
            startCall,
            acceptCall,
            declineCall,
            endCall,
            toggleMute,
            toggleCamera,
            switchCamera
        }}>
            {children}
        </CallContext.Provider>
    );
};

// eslint-disable-next-line react-refresh/only-export-components
export const useCall = () => useContext(CallContext);

import { useEffect, useRef } from 'react';
import {
    FiPhone,
    FiPhoneOff,
    FiMic,
    FiMicOff,
    FiVideo,
    FiVideoOff,
    FiRefreshCw,
    FiMinimize2,
    FiMaximize2
} from 'react-icons/fi';
import { useCall } from '../context/CallContext';
import Avatar from './ui/Avatar';

function fmtDur(sec) {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export default function CallOverlay() {
    const call = useCall();
    const localVideoRef = useRef(null);
    const remoteVideoRef = useRef(null);
    const remoteAudioRef = useRef(null);

    useEffect(() => {
        if (localVideoRef.current && call?.localStream) {
            localVideoRef.current.srcObject = call.localStream;
        }
    }, [call?.localStream, call?.minimized, call?.callState]);

    useEffect(() => {
        if (remoteVideoRef.current && call?.remoteStream) {
            remoteVideoRef.current.srcObject = call.remoteStream;
        }
        if (remoteAudioRef.current && call?.remoteStream) {
            remoteAudioRef.current.srcObject = call.remoteStream;
        }
    }, [call?.remoteStream, call?.minimized, call?.callState]);

    if (!call || call.callState === 'idle') return null;

    const {
        callState,
        callType,
        peer,
        durationSec,
        muted,
        cameraOff,
        remoteCameraOff,
        minimized,
        setMinimized,
        acceptCall,
        declineCall,
        endCall,
        toggleMute,
        toggleCamera,
        switchCamera
    } = call;

    const peerName = peer?.fullname || peer?.username || 'Samvaad User';

    // 1. Incoming Call Floating Banner / Modal
    if (callState === 'incoming') {
        return (
            <div className="fixed inset-0 z-[100] bg-black/65 backdrop-blur-md flex items-center justify-center p-4">
                <div className="w-full max-w-sm rounded-[32px] bg-[#161520] border border-white/15 text-white p-8 text-center shadow-2xl space-y-6 animate-modal-in">
                    <div className="relative mx-auto w-28 h-28 flex items-center justify-center">
                        <span className="absolute inset-0 rounded-full bg-[#1db954]/25 animate-ping" />
                        <span className="absolute inset-2 rounded-full bg-[#1db954]/20 animate-pulse" />
                        <Avatar src={peer?.profilePic} name={peerName} size="2xl" className="relative z-10 ring-4 ring-[#1db954]/60 rounded-full" />
                    </div>

                    <div className="space-y-1">
                        <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-[#1db954]">
                            Incoming {callType === 'video' ? 'Video' : 'Audio'} Call
                        </p>
                        <h2 className="font-display text-2xl font-black truncate">{peerName}</h2>
                        {peer?.username && <p className="text-sm text-white/60">@{peer.username}</p>}
                    </div>

                    <div className="flex items-center justify-center gap-6 pt-2">
                        <button
                            type="button"
                            onClick={declineCall}
                            aria-label="Decline call"
                            className="flex flex-col items-center gap-2 group"
                        >
                            <span className="w-16 h-16 rounded-full bg-[#ef4444] hover:bg-[#dc2626] flex items-center justify-center shadow-lg transition group-hover:scale-105">
                                <FiPhoneOff className="w-7 h-7" />
                            </span>
                            <span className="text-xs font-bold text-white/75">Decline</span>
                        </button>

                        <button
                            type="button"
                            onClick={acceptCall}
                            aria-label="Accept call"
                            className="flex flex-col items-center gap-2 group"
                        >
                            <span className="w-16 h-16 rounded-full bg-[#1db954] hover:bg-[#1ed760] text-black flex items-center justify-center shadow-lg transition group-hover:scale-105 animate-pulse">
                                {callType === 'video' ? <FiVideo className="w-7 h-7" /> : <FiPhone className="w-7 h-7" />}
                            </span>
                            <span className="text-xs font-bold text-white/75">Accept</span>
                        </button>
                    </div>
                </div>
            </div>
        );
    }

    // 2. Minimized Floating Pill (allows browsing chats while on a call!)
    if (minimized) {
        return (
            <div className="fixed top-20 right-4 z-[95] flex items-center gap-3 px-4 py-2.5 rounded-full bg-[#161520]/95 backdrop-blur-md border border-white/15 text-white shadow-2xl">
                <span className="w-2.5 h-2.5 rounded-full bg-[#1db954] animate-pulse" />
                <div className="text-xs">
                    <p className="font-bold leading-tight max-w-[120px] truncate">{peerName}</p>
                    <p className="font-mono text-[10px] text-white/70">
                        {callState === 'calling' ? 'Calling...' : fmtDur(durationSec)}
                    </p>
                </div>
                <button
                    type="button"
                    onClick={toggleMute}
                    aria-label="Toggle mute"
                    className={`w-8 h-8 rounded-full flex items-center justify-center ${muted ? 'bg-[#ef4444]' : 'bg-white/15 hover:bg-white/25'}`}
                >
                    {muted ? <FiMicOff className="w-3.5 h-3.5" /> : <FiMic className="w-3.5 h-3.5" />}
                </button>
                <button
                    type="button"
                    onClick={() => setMinimized(false)}
                    aria-label="Expand call"
                    className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center"
                >
                    <FiMaximize2 className="w-3.5 h-3.5" />
                </button>
                <button
                    type="button"
                    onClick={endCall}
                    aria-label="End call"
                    className="w-8 h-8 rounded-full bg-[#ef4444] hover:bg-[#dc2626] flex items-center justify-center"
                >
                    <FiPhoneOff className="w-3.5 h-3.5" />
                </button>
                <audio ref={remoteAudioRef} autoPlay playsInline className="hidden" />
            </div>
        );
    }

    // 3. Full Active / Calling Stage
    return (
        <div className="fixed inset-0 z-[100] bg-[#0b0a10] text-white flex flex-col">
            {/* Hidden audio output for audio calls */}
            <audio ref={remoteAudioRef} autoPlay playsInline className="hidden" />

            {/* Top Bar */}
            <div className="absolute top-0 inset-x-0 z-20 flex items-center justify-between px-5 py-4 bg-gradient-to-b from-black/70 to-transparent">
                <div>
                    <p className="font-display font-bold text-lg leading-tight">{peerName}</p>
                    <p className="text-xs font-mono text-white/75">
                        {callState === 'calling' ? 'Ringing...' : fmtDur(durationSec)}
                    </p>
                </div>
                <button
                    type="button"
                    onClick={() => setMinimized(true)}
                    aria-label="Minimize call"
                    title="Minimize to keep browsing"
                    className="w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 backdrop-blur-md flex items-center justify-center transition"
                >
                    <FiMinimize2 className="w-4 h-4" />
                </button>
            </div>

            {/* Main Media Stage */}
            <div className="relative flex-1 flex items-center justify-center overflow-hidden">
                {callType === 'video' && !remoteCameraOff && callState === 'connected' ? (
                    <video
                        ref={remoteVideoRef}
                        autoPlay
                        playsInline
                        className="w-full h-full object-cover"
                    />
                ) : (
                    <div className="flex flex-col items-center gap-5 p-6 text-center">
                        <div className="relative w-36 h-36 flex items-center justify-center">
                            {callState === 'calling' && (
                                <span className="absolute inset-0 rounded-full bg-accent-fill/25 animate-ping" />
                            )}
                            <span className="absolute inset-2 rounded-full bg-teal-fill/20 animate-pulse" />
                            <Avatar src={peer?.profilePic} name={peerName} size="2xl" className="relative z-10 w-28 h-28 rounded-full ring-4 ring-white/25 shadow-2xl" />
                        </div>
                        <div>
                            <h2 className="font-display text-3xl font-black">{peerName}</h2>
                            <p className="text-sm text-white/70 mt-1">
                                {callState === 'calling'
                                    ? `Calling via ${callType}...`
                                    : remoteCameraOff && callType === 'video'
                                        ? 'Camera turned off'
                                        : 'Connected · Encrypted peer-to-peer'}
                            </p>
                        </div>
                    </div>
                )}

                {/* Self PiP Preview (Video Calls) */}
                {callType === 'video' && (
                    <div className="absolute bottom-28 right-4 sm:right-6 w-28 h-40 sm:w-36 sm:h-48 rounded-2xl overflow-hidden bg-[#1e1b29] border-2 border-white/25 shadow-2xl">
                        {cameraOff ? (
                            <div className="w-full h-full flex flex-col items-center justify-center text-white/60 gap-1">
                                <FiVideoOff className="w-6 h-6" />
                                <span className="text-[10px] font-bold">Camera off</span>
                            </div>
                        ) : (
                            <video
                                ref={localVideoRef}
                                autoPlay
                                muted
                                playsInline
                                className="w-full h-full object-cover -scale-x-100"
                            />
                        )}
                    </div>
                )}
            </div>

            {/* Bottom Control Dock */}
            <div className="relative z-20 pb-8 pt-4 flex items-center justify-center gap-4 bg-gradient-to-t from-black/80 to-transparent">
                <button
                    type="button"
                    onClick={toggleMute}
                    aria-label={muted ? 'Unmute microphone' : 'Mute microphone'}
                    className={`w-14 h-14 rounded-full flex items-center justify-center backdrop-blur-md transition active:scale-95 ${
                        muted ? 'bg-white text-black' : 'bg-white/15 hover:bg-white/25 text-white'
                    }`}
                >
                    {muted ? <FiMicOff className="w-6 h-6" /> : <FiMic className="w-6 h-6" />}
                </button>

                {callType === 'video' && (
                    <>
                        <button
                            type="button"
                            onClick={toggleCamera}
                            aria-label={cameraOff ? 'Turn camera on' : 'Turn camera off'}
                            className={`w-14 h-14 rounded-full flex items-center justify-center backdrop-blur-md transition active:scale-95 ${
                                cameraOff ? 'bg-white text-black' : 'bg-white/15 hover:bg-white/25 text-white'
                            }`}
                        >
                            {cameraOff ? <FiVideoOff className="w-6 h-6" /> : <FiVideo className="w-6 h-6" />}
                        </button>

                        <button
                            type="button"
                            onClick={switchCamera}
                            aria-label="Switch camera"
                            title="Switch camera"
                            className="w-12 h-12 rounded-full bg-white/15 hover:bg-white/25 backdrop-blur-md flex items-center justify-center text-white transition active:scale-95"
                        >
                            <FiRefreshCw className="w-5 h-5" />
                        </button>
                    </>
                )}

                <button
                    type="button"
                    onClick={endCall}
                    aria-label="End call"
                    className="w-16 h-14 rounded-full bg-[#ef4444] hover:bg-[#dc2626] flex items-center justify-center text-white shadow-xl transition active:scale-95"
                >
                    <FiPhoneOff className="w-6 h-6" />
                </button>
            </div>
        </div>
    );
}

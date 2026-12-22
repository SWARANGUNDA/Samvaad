import { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
    FiArrowLeft,
    FiUsers,
    FiSend,
    FiCopy,
    FiMusic,
    FiTrash2,
    FiRadio
} from 'react-icons/fi';
import { apiFetch, getMediaUrl } from '../config/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useSocket, useSocketEvent } from '../context/SocketContext';
import Avatar from '../components/ui/Avatar';
import AlbumCover from '../components/AlbumCover';
import Button from '../components/ui/Button';
import { Spinner, EmptyState } from '../components/ui/Feedback';

const REACTIONS = ['🔥', '⚡', '❤️', '😂', '👏', '🎵', '🤯'];

export default function PartyRoom() {
    const { code } = useParams();
    const roomCode = (code || '').toUpperCase();
    const navigate = useNavigate();
    const { user } = useAuth();
    const toast = useToast();
    const { socket } = useSocket() || {};

    const mediaRef = useRef(null);
    const ignoreSyncRef = useRef(false);
    const chatEndRef = useRef(null);

    const [room, setRoom] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [participants, setParticipants] = useState([]);
    const [messages, setMessages] = useState([]);
    const [chatText, setChatText] = useState('');
    const [floating, setFloating] = useState([]);
    const [isPlaying, setIsPlaying] = useState(false);

    useEffect(() => {
        let active = true;
        apiFetch(`/parties/${roomCode}`)
            .then((data) => {
                if (!active) return;
                setRoom(data);
                if (data.liveState) {
                    setParticipants(data.liveState.participants || []);
                    setMessages(data.liveState.messages || []);
                    setIsPlaying(Boolean(data.liveState.isPlaying));
                }
            })
            .catch((err) => { if (active) setError(err.message || 'Room not found'); })
            .finally(() => { if (active) setLoading(false); });
        return () => { active = false; };
    }, [roomCode]);

    useEffect(() => {
        if (!socket || !room) return;
        socket.emit('party:join', roomCode);
        return () => socket.emit('party:leave', roomCode);
    }, [socket, room, roomCode]);

    useEffect(() => {
        chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [messages.length]);

    const applyRemoteSync = (sync) => {
        const el = mediaRef.current;
        if (!el) return;
        ignoreSyncRef.current = true;
        if (typeof sync.currentTime === 'number' && Math.abs(el.currentTime - sync.currentTime) > 1.5) {
            el.currentTime = sync.currentTime;
        }
        if (sync.isPlaying) {
            el.play().catch(() => {});
            setIsPlaying(true);
        } else {
            el.pause();
            setIsPlaying(false);
        }
        setTimeout(() => { ignoreSyncRef.current = false; }, 350);
    };

    useSocketEvent('party:state', (state) => {
        if (!state) return;
        setParticipants(state.participants || []);
        if (Array.isArray(state.messages) && messages.length === 0) {
            setMessages(state.messages);
        }
        applyRemoteSync(state);
    });

    useSocketEvent('party:sync', (sync) => {
        applyRemoteSync(sync);
        if (sync.by && sync.by !== user?.username) {
            toast.info(`${sync.by} ${sync.isPlaying ? 'played' : 'paused'}`);
        }
    });

    useSocketEvent('party:chat', (msg) => {
        setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
    });

    useSocketEvent('party:react', (r) => {
        const id = r.id || `${Date.now()}-${Math.random()}`;
        setFloating((prev) => [...prev.slice(-14), { ...r, id, left: 15 + Math.random() * 70 }]);
        setTimeout(() => setFloating((prev) => prev.filter((item) => item.id !== id)), 2400);
    });

    useSocketEvent('party:ended', () => {
        toast.info('The host ended this party.');
        navigate('/parties');
    });

    const broadcastSync = (nextPlaying) => {
        if (ignoreSyncRef.current || !socket || !mediaRef.current) return;
        setIsPlaying(nextPlaying);
        socket.emit('party:sync', {
            code: roomCode,
            isPlaying: nextPlaying,
            currentTime: mediaRef.current.currentTime
        });
    };

    const sendChat = (e) => {
        e.preventDefault();
        if (!chatText.trim() || !socket) return;
        socket.emit('party:chat', { code: roomCode, text: chatText.trim() });
        setChatText('');
    };

    const sendReaction = (emoji) => {
        if (!socket) return;
        socket.emit('party:react', { code: roomCode, emoji });
    };

    const copyInvite = async () => {
        try {
            await navigator.clipboard.writeText(window.location.href);
            toast.success(`Copied invite link for #${roomCode}`);
        } catch {
            toast.error('Could not copy link');
        }
    };

    const handleEndParty = async () => {
        const ok = await toast.confirm({
            title: 'End party for everyone?',
            message: 'This room will close for all connected listeners/viewers.',
            confirmLabel: 'End party',
            danger: true
        });
        if (!ok) return;
        try {
            await apiFetch(`/parties/${roomCode}`, { method: 'DELETE' });
            navigate('/parties');
        } catch (err) {
            toast.error(err.message);
        }
    };

    if (loading) return <div className="py-20"><Spinner size="lg" label="Tuning into room..." /></div>;
    if (error || !room) {
        return (
            <div className="max-w-md mx-auto px-4 py-16">
                <EmptyState icon={<FiRadio />} title="Room not found" description={error || 'This party code may have ended.'} actionLabel="Browse Parties" onAction={() => navigate('/parties')} />
            </div>
        );
    }

    const mediaUrl = getMediaUrl(room.mediaUrl);
    const isAudio = room.mediaType === 'audio';
    const isHost = room.hostId === user?.id;

    return (
        <div className="max-w-[1400px] mx-auto px-3 sm:px-6 pt-4 pb-8 space-y-4">
            {/* Header */}
            <div className="rounded-[26px] bg-surface border-2 border-line px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-3 card-shadow">
                <div className="flex items-center gap-3 min-w-0">
                    <button type="button" onClick={() => navigate('/parties')} aria-label="All parties" className="w-9 h-9 rounded-xl bg-subtle hover:bg-line/70 flex items-center justify-center">
                        <FiArrowLeft className="w-4 h-4" />
                    </button>
                    <div className="min-w-0">
                        <div className="flex items-center gap-2">
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-accent-fill text-white text-[10px] font-extrabold uppercase">
                                <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" /> Synced Live
                            </span>
                            <span className="text-xs font-mono font-bold text-muted">#{roomCode}</span>
                        </div>
                        <h1 className="font-display font-bold text-lg text-ink truncate">{room.title}</h1>
                    </div>
                </div>

                <div className="flex items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-teal-soft text-teal text-xs font-extrabold">
                        <FiUsers className="w-3.5 h-3.5" /> {participants.length || 1} here
                    </span>
                    <Button variant="outline" size="sm" onClick={copyInvite}>
                        <FiCopy className="w-3.5 h-3.5" /> Invite
                    </Button>
                    {isHost && (
                        <Button variant="danger" size="sm" onClick={handleEndParty}>
                            <FiTrash2 className="w-3.5 h-3.5" /> End
                        </Button>
                    )}
                </div>
            </div>

            {/* Stage + Side Chat */}
            <div className="grid lg:grid-cols-12 gap-5 items-stretch">
                {/* Media Stage */}
                <div className="lg:col-span-8 space-y-4">
                    <div className={`relative rounded-[30px] overflow-hidden border-2 border-line pop-shadow flex items-center justify-center ${
                        isAudio ? 'bg-vinyl text-[#faf5eb] p-8 sm:p-12 min-h-[340px]' : 'bg-black aspect-[16/9]'
                    }`}>
                        {isAudio ? (
                            <div className="w-full max-w-md flex flex-col items-center gap-6 text-center z-10">
                                <div className={`w-40 h-40 rounded-3xl overflow-hidden ring-4 ring-white/15 shadow-2xl transition-transform duration-500 ${isPlaying ? 'scale-105' : 'scale-100'}`}>
                                    <AlbumCover track={room.Post || { id: room.id, songTitle: room.title }} showLabel className="w-full h-full" />
                                </div>
                                <div>
                                    <p className="inline-flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-[0.2em] text-[#1db954] mb-1">
                                        <FiMusic className="w-3 h-3" /> {isPlaying ? 'Playing in sync' : 'Paused'}
                                    </p>
                                    <p className="font-display font-bold text-2xl text-white">{room.title}</p>
                                    <p className="text-xs text-white/65 mt-1">Play, pause, or scrub—everyone stays in sync!</p>
                                </div>
                                <audio
                                    ref={mediaRef}
                                    controls
                                    src={mediaUrl}
                                    onPlay={() => broadcastSync(true)}
                                    onPause={() => broadcastSync(false)}
                                    onSeeked={() => broadcastSync(!mediaRef.current?.paused)}
                                    className="w-full"
                                />
                            </div>
                        ) : (
                            <video
                                ref={mediaRef}
                                controls
                                src={mediaUrl}
                                onPlay={() => broadcastSync(true)}
                                onPause={() => broadcastSync(false)}
                                onSeeked={() => broadcastSync(!mediaRef.current?.paused)}
                                className="w-full h-full object-contain"
                            />
                        )}

                        {/* Smooth Rising Floating Live Reactions */}
                        <div className="pointer-events-none absolute inset-0 overflow-hidden">
                            {floating.map((item) => (
                                <div
                                    key={item.id}
                                    style={{ left: `${item.left}%` }}
                                    className="absolute bottom-4 flex flex-col items-center animate-reaction-rise"
                                >
                                    <span className="text-3xl drop-shadow-lg">{item.emoji}</span>
                                    {item.username && (
                                        <span className="px-2 py-0.5 rounded-full bg-black/60 text-white text-[9px] font-bold">
                                            @{item.username}
                                        </span>
                                    )}
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* Reaction Bar + People Inside */}
                    <div className="rounded-[26px] bg-surface border-2 border-line p-4 flex flex-wrap items-center justify-between gap-4 card-shadow">
                        <div className="flex items-center gap-1.5 flex-wrap">
                            {REACTIONS.map((emoji) => (
                                <button
                                    key={emoji}
                                    type="button"
                                    onClick={() => sendReaction(emoji)}
                                    className="w-10 h-10 rounded-xl bg-subtle hover:bg-amber-soft text-lg flex items-center justify-center transition active:scale-90"
                                >
                                    {emoji}
                                </button>
                            ))}
                        </div>
                        <div className="flex items-center -space-x-2">
                            {participants.slice(0, 6).map((p) => (
                                <Avatar key={p.id} src={p.profilePic} name={p.fullname || p.username} size="sm" />
                            ))}
                        </div>
                    </div>
                </div>

                {/* Live Party Chat */}
                <aside className="lg:col-span-4 rounded-[30px] bg-surface border-2 border-line flex flex-col h-[500px] lg:h-auto lg:max-h-[calc(100vh-12rem)] overflow-hidden card-shadow">
                    <div className="px-5 py-3.5 border-b border-line font-display font-bold text-sm text-ink shrink-0">
                        Live Party Chat
                    </div>
                    <div className="flex-1 overflow-y-auto p-4 space-y-3">
                        {messages.length === 0 ? (
                            <p className="text-xs text-muted text-center py-8">Say hi to the room or fire a live reaction!</p>
                        ) : (
                            messages.map((m) => (
                                <div key={m.id} className="flex items-start gap-2.5">
                                    <Avatar src={m.profilePic} name={m.username} size="xs" />
                                    <div className="min-w-0 flex-1 bg-subtle rounded-2xl rounded-tl-sm px-3 py-2">
                                        <span className="text-[11px] font-bold text-accent">@{m.username}</span>
                                        <p className="text-sm text-ink break-words leading-snug">{m.text}</p>
                                    </div>
                                </div>
                            ))
                        )}
                        <div ref={chatEndRef} />
                    </div>
                    <form onSubmit={sendChat} className="p-3 border-t border-line flex items-center gap-2 shrink-0">
                        <input
                            type="text"
                            value={chatText}
                            onChange={(e) => setChatText(e.target.value)}
                            placeholder="React in live chat..."
                            maxLength={400}
                            className="flex-1 px-3.5 py-2 rounded-xl bg-subtle text-ink placeholder:text-muted text-sm outline-none focus:ring-2 focus:ring-accent"
                        />
                        <Button type="submit" size="sm" disabled={!chatText.trim()} aria-label="Send">
                            <FiSend className="w-4 h-4" />
                        </Button>
                    </form>
                </aside>
            </div>
        </div>
    );
}

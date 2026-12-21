import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { FiRadio, FiUsers, FiPlay, FiMusic, FiPlus, FiArrowRight } from 'react-icons/fi';
import { apiFetch } from '../config/api';
import { useToast } from '../context/ToastContext';
import { useSocketEvent } from '../context/SocketContext';
import Modal from '../components/ui/Modal';
import Avatar from '../components/ui/Avatar';
import Button from '../components/ui/Button';
import { Spinner, EmptyState } from '../components/ui/Feedback';

function CreatePartyModal({ onClose, onCreated }) {
    const toast = useToast();
    const [title, setTitle] = useState('');
    const [mode, setMode] = useState('post'); // 'post' | 'url'
    const [mediaPosts, setMediaPosts] = useState([]);
    const [selectedPostId, setSelectedPostId] = useState(null);
    const [mediaUrl, setMediaUrl] = useState('');
    const [mediaType, setMediaType] = useState('video');
    const [loadingPosts, setLoadingPosts] = useState(true);
    const [creating, setCreating] = useState(false);

    useEffect(() => {
        Promise.all([
            apiFetch('/posts?category=Videos&limit=15'),
            apiFetch('/posts?category=Music&limit=15')
        ])
            .then(([vids, music]) => {
                const combined = [...(Array.isArray(vids) ? vids : []), ...(Array.isArray(music) ? music : [])]
                    .filter((p) => p.mediaUrl);
                setMediaPosts(combined);
                if (combined[0]) setSelectedPostId(combined[0].id);
            })
            .catch(() => {})
            .finally(() => setLoadingPosts(false));
    }, []);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setCreating(true);
        try {
            const payload = mode === 'post'
                ? { title: title.trim(), postId: selectedPostId }
                : { title: title.trim(), mediaUrl: mediaUrl.trim(), mediaType };
            const room = await apiFetch('/parties', { method: 'POST', body: payload });
            toast.success('Party room is live!');
            onCreated?.(room);
        } catch (err) {
            toast.error(err.message || 'Could not create party');
        } finally {
            setCreating(false);
        }
    };

    return (
        <Modal open onClose={onClose} title="Host a Watch or Listen Party" subtitle="Synced playback + live chat + floating reactions" maxWidth="max-w-lg">
            <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                    <label htmlFor="party-title" className="block text-xs font-extrabold uppercase tracking-wider text-muted mb-1.5">
                        Room Title
                    </label>
                    <input
                        id="party-title"
                        type="text"
                        required
                        maxLength={120}
                        value={title}
                        onChange={(e) => setTitle(e.target.value)}
                        placeholder="e.g. Friday Study Beats, Demo Night Screening"
                        className="w-full px-4 py-2.5 rounded-xl bg-subtle text-ink text-sm outline-none focus:ring-2 focus:ring-accent"
                    />
                </div>

                <div className="inline-flex p-1 rounded-xl bg-subtle border border-line">
                    <button type="button" onClick={() => setMode('post')} className={`px-3 py-1.5 rounded-lg text-xs font-bold ${mode === 'post' ? 'bg-surface text-ink shadow-sm' : 'text-muted'}`}>
                        From Samvaad
                    </button>
                    <button type="button" onClick={() => setMode('url')} className={`px-3 py-1.5 rounded-lg text-xs font-bold ${mode === 'url' ? 'bg-surface text-ink shadow-sm' : 'text-muted'}`}>
                        Direct MP4 / MP3 URL
                    </button>
                </div>

                {mode === 'post' ? (
                    loadingPosts ? (
                        <Spinner size="sm" />
                    ) : mediaPosts.length === 0 ? (
                        <p className="text-xs text-muted py-4">No video or audio posts yet—switch to Direct URL tab.</p>
                    ) : (
                        <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
                            {mediaPosts.map((p) => {
                                const isAudio = p.mediaType === 'audio' || p.category === 'music';
                                const active = selectedPostId === p.id;
                                return (
                                    <button
                                        key={p.id}
                                        type="button"
                                        onClick={() => setSelectedPostId(p.id)}
                                        className={`w-full flex items-center gap-3 p-3 rounded-2xl border-2 text-left transition ${
                                            active ? 'bg-accent-soft border-accent' : 'bg-subtle/60 border-transparent hover:border-line'
                                        }`}
                                    >
                                        <span className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${isAudio ? 'bg-vinyl text-[#fbbf24]' : 'bg-accent-fill text-white'}`}>
                                            {isAudio ? <FiMusic className="w-4 h-4" /> : <FiPlay className="w-4 h-4 fill-white" />}
                                        </span>
                                        <div className="min-w-0 flex-1">
                                            <p className="text-sm font-bold text-ink truncate">
                                                {isAudio ? (p.songTitle || p.caption) : (p.caption || 'Video clip')}
                                            </p>
                                            <p className="text-xs text-muted">@{p.User?.username} · {isAudio ? 'Audio' : 'Video'}</p>
                                        </div>
                                    </button>
                                );
                            })}
                        </div>
                    )
                ) : (
                    <div className="space-y-3">
                        <input
                            type="url"
                            required
                            value={mediaUrl}
                            onChange={(e) => setMediaUrl(e.target.value)}
                            placeholder="https://example.com/video.mp4"
                            className="w-full px-4 py-2.5 rounded-xl bg-subtle text-ink text-sm outline-none focus:ring-2 focus:ring-accent"
                        />
                        <div className="flex gap-2">
                            {[['video', 'Video'], ['audio', 'Audio']].map(([k, label]) => (
                                <button
                                    key={k}
                                    type="button"
                                    onClick={() => setMediaType(k)}
                                    className={`px-3 py-1.5 rounded-xl text-xs font-bold border ${mediaType === k ? 'bg-teal-fill text-white border-teal-fill' : 'border-line text-muted'}`}
                                >
                                    {label}
                                </button>
                            ))}
                        </div>
                    </div>
                )}

                <div className="flex justify-end gap-2 pt-2 border-t border-line">
                    <Button variant="ghost" onClick={onClose}>Cancel</Button>
                    <Button type="submit" loading={creating} disabled={!title.trim() || (mode === 'post' && !selectedPostId)}>
                        <FiRadio className="w-4 h-4" /> Go Live
                    </Button>
                </div>
            </form>
        </Modal>
    );
}

export default function Parties() {
    const navigate = useNavigate();
    const [rooms, setRooms] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [joinCode, setJoinCode] = useState('');
    const [showCreate, setShowCreate] = useState(false);

    const load = useCallback(async () => {
        setLoading(true);
        setError('');
        try {
            const data = await apiFetch('/parties');
            setRooms(Array.isArray(data) ? data : []);
        } catch (err) {
            setError(err.message || 'Could not load party rooms');
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => { load(); }, [load]);
    useSocketEvent('party:created', () => load());

    const handleJoinByCode = (e) => {
        e.preventDefault();
        const code = joinCode.trim().toUpperCase();
        if (code) navigate(`/parties/${code}`);
    };

    return (
        <div className="max-w-[1380px] mx-auto px-3 sm:px-6 pt-5 pb-12 space-y-7">
            {/* Hero Banner */}
            <section className="rounded-[32px] bg-gradient-to-r from-[#d93e1b] via-[#c2410c] to-[#6d28d9] text-white p-6 sm:p-8 sticker-shadow flex flex-col lg:flex-row lg:items-center justify-between gap-6">
                <div className="space-y-2 max-w-xl">
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-black/20 text-[11px] font-extrabold uppercase tracking-wider">
                        <span className="w-2 h-2 rounded-full bg-[#fde68a] animate-pulse" />
                        Synced Over Socket.IO
                    </span>
                    <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight">
                        Watch & Listen Parties
                    </h1>
                    <p className="text-sm sm:text-base text-white/90 leading-relaxed">
                        Press play once and everyone stays perfectly synced—react with floating sparks, chat side-by-side, and share a single room code.
                    </p>
                </div>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                    <form onSubmit={handleJoinByCode} className="flex gap-2">
                        <input
                            type="text"
                            value={joinCode}
                            onChange={(e) => setJoinCode(e.target.value)}
                            placeholder="Room code..."
                            maxLength={16}
                            className="w-36 px-3.5 py-2.5 rounded-2xl bg-white/15 placeholder:text-white/75 text-white text-sm font-bold uppercase outline-none border border-white/25 focus:border-white"
                        />
                        <button type="submit" className="px-4 py-2.5 rounded-2xl bg-amber-fill text-[#1b1714] text-sm font-extrabold hover:opacity-92 transition">
                            Join
                        </button>
                    </form>
                    <button
                        type="button"
                        onClick={() => setShowCreate(true)}
                        className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-2xl bg-white text-[#1b1714] text-sm font-extrabold shadow-md hover:opacity-95 transition"
                    >
                        <FiPlus className="w-4 h-4 stroke-[2.5]" /> Host Party
                    </button>
                </div>
            </section>

            {error && (
                <div className="rounded-2xl bg-accent-soft border border-accent/30 px-4 py-3 text-sm text-accent font-semibold">
                    {error}
                </div>
            )}

            {loading ? (
                <Spinner label="Finding live parties..." />
            ) : rooms.length === 0 ? (
                <EmptyState
                    icon={<FiRadio />}
                    title="No live rooms yet"
                    description="Host the first Watch or Listen Party and invite friends with the room code."
                    actionLabel="Host a Party"
                    onAction={() => setShowCreate(true)}
                />
            ) : (
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
                    {rooms.map((room) => {
                        const isAudio = room.mediaType === 'audio';
                        return (
                            <button
                                key={room.id}
                                type="button"
                                onClick={() => navigate(`/parties/${room.code}`)}
                                className={`group rounded-[28px] p-5 text-left border-2 transition hover:-translate-y-1 card-shadow flex flex-col justify-between gap-5 ${
                                    isAudio ? 'bg-vinyl text-[#faf5eb] border-vinyl-border' : 'bg-surface text-ink border-line'
                                }`}
                            >
                                <div className="flex items-start justify-between gap-3">
                                    <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-extrabold uppercase tracking-wider ${
                                        isAudio ? 'bg-amber-fill text-[#1b1714]' : 'bg-accent-fill text-white'
                                    }`}>
                                        {isAudio ? <><FiMusic className="w-3 h-3" /> Listening Party</> : <><FiPlay className="w-3 h-3 fill-white" /> Watch Party</>}
                                    </span>
                                    <span className={`px-2.5 py-1 rounded-lg text-[10px] font-extrabold font-mono ${
                                        isAudio ? 'bg-white/10 text-white/85' : 'bg-subtle text-muted'
                                    }`}>
                                        #{room.code}
                                    </span>
                                </div>

                                <div>
                                    <h2 className="font-display font-bold text-xl leading-snug">{room.title}</h2>
                                    <div className="mt-3 flex items-center gap-2.5">
                                        <Avatar src={room.Host?.profilePic} name={room.Host?.username} size="xs" />
                                        <span className={`text-xs font-semibold ${isAudio ? 'text-white/75' : 'text-muted'}`}>
                                            Hosted by @{room.Host?.username}
                                        </span>
                                    </div>
                                </div>

                                <div className={`flex items-center justify-between pt-3 border-t text-xs font-extrabold ${
                                    isAudio ? 'border-white/15' : 'border-line'
                                }`}>
                                    <span className="inline-flex items-center gap-1.5">
                                        <FiUsers className="w-3.5 h-3.5" /> {room.liveCount || 0} tuning in
                                    </span>
                                    <span className="inline-flex items-center gap-1 text-accent group-hover:translate-x-0.5 transition-transform">
                                        Enter <FiArrowRight className="w-3.5 h-3.5" />
                                    </span>
                                </div>
                            </button>
                        );
                    })}
                </div>
            )}

            {showCreate && (
                <CreatePartyModal
                    onClose={() => setShowCreate(false)}
                    onCreated={(room) => {
                        setShowCreate(false);
                        navigate(`/parties/${room.code}`);
                    }}
                />
            )}
        </div>
    );
}

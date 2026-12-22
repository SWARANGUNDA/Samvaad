import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    FiRadio,
    FiUsers,
    FiPlay,
    FiMusic,
    FiPlus,
    FiArrowRight,
    FiCopy,
    FiSearch,
    FiMic,
    FiFilm,
    FiZap,
    FiX
} from 'react-icons/fi';
import { apiFetch, getMediaUrl } from '../config/api';
import { useToast } from '../context/ToastContext';
import { useSocketEvent } from '../context/SocketContext';
import AlbumCover from '../components/AlbumCover';
import Modal from '../components/ui/Modal';
import Avatar from '../components/ui/Avatar';
import Button from '../components/ui/Button';
import { Spinner, EmptyState } from '../components/ui/Feedback';

const ROOM_PRESETS = [
    {
        title: 'Midnight Lo-Fi Study Session',
        desc: 'Synced focus beats + quiet chat',
        keyword: 'lo-fi',
        fallbackType: 'audio',
        icon: FiMusic,
        gradient: 'from-[#1db954] via-[#0f766e] to-[#0b1f1a]'
    },
    {
        title: 'Cinema Screening Night',
        desc: 'Co-watch reels & short clips live',
        keyword: 'reel',
        fallbackType: 'video',
        icon: FiFilm,
        gradient: 'from-[#ff5530] via-[#d93e1b] to-[#581c87]'
    },
    {
        title: 'Campus Synth & Gym Mix',
        desc: 'Turn up high-energy tracks together',
        keyword: 'sprint',
        fallbackType: 'audio',
        icon: FiZap,
        gradient: 'from-[#f59e0b] via-[#c2410c] to-[#1e1829]'
    },
    {
        title: 'Builder Podcast Listening Circle',
        desc: 'Listen & react to tech talks live',
        keyword: 'podcast',
        fallbackType: 'audio',
        icon: FiMic,
        gradient: 'from-[#0284c7] via-[#4c1d95] to-[#09090b]'
    }
];

function VideoHoverThumb({ url }) {
    const ref = useRef(null);
    return (
        <video
            ref={ref}
            src={url}
            muted
            loop
            playsInline
            preload="metadata"
            onMouseEnter={() => ref.current?.play().catch(() => {})}
            onMouseLeave={() => {
                if (ref.current) {
                    ref.current.pause();
                    ref.current.currentTime = 0;
                }
            }}
            className="w-full h-full object-cover"
        />
    );
}

function CreatePartyModal({ preset = null, onClose, onCreated }) {
    const toast = useToast();
    const [title, setTitle] = useState(preset?.title || '');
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
                if (preset) {
                    const kw = (preset.keyword || '').toLowerCase();
                    const match = combined.find((p) =>
                        `${p.songTitle || ''} ${p.caption || ''}`.toLowerCase().includes(kw)
                    ) || combined.find((p) =>
                        preset.fallbackType === 'audio' ? p.mediaType === 'audio' : p.mediaType === 'video'
                    );
                    if (match) setSelectedPostId(match.id);
                    else if (combined[0]) setSelectedPostId(combined[0].id);
                } else if (combined[0]) {
                    setSelectedPostId(combined[0].id);
                }
            })
            .catch(() => {})
            .finally(() => setLoadingPosts(false));
    }, [preset]);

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
        <Modal open onClose={onClose} title="Go Live — Host a Party" subtitle="Synced playback + live chat + rising emoji reactions" maxWidth="max-w-lg">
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
                        <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                            {mediaPosts.map((p) => {
                                const isAudio = p.mediaType === 'audio' || p.category === 'music';
                                const active = selectedPostId === p.id;
                                return (
                                    <button
                                        key={p.id}
                                        type="button"
                                        onClick={() => setSelectedPostId(p.id)}
                                        className={`w-full flex items-center gap-3 p-2.5 rounded-2xl border-2 text-left transition ${
                                            active ? 'bg-accent-soft border-accent' : 'bg-subtle/60 border-transparent hover:border-line'
                                        }`}
                                    >
                                        {isAudio ? (
                                            <AlbumCover track={p} compact className="w-10 h-10 rounded-xl shrink-0" />
                                        ) : (
                                            <span className="w-10 h-10 rounded-xl bg-accent-fill text-white flex items-center justify-center shrink-0">
                                                <FiPlay className="w-4 h-4 fill-white" />
                                            </span>
                                        )}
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
    const toast = useToast();

    const [rooms, setRooms] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [filter, setFilter] = useState('all'); // 'all' | 'video' | 'audio'
    const [search, setSearch] = useState('');
    const [joinCode, setJoinCode] = useState('');
    const [createPreset, setCreatePreset] = useState(null); // null | false | presetObj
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

    const totalTuningIn = useMemo(
        () => rooms.reduce((sum, r) => sum + (Number(r.liveCount) || 0), 0),
        [rooms]
    );

    const featuredRoom = useMemo(
        () => [...rooms].sort((a, b) => (b.liveCount || 0) - (a.liveCount || 0))[0] || null,
        [rooms]
    );

    const filteredRooms = useMemo(() => {
        const q = search.trim().toLowerCase();
        return rooms.filter((r) => {
            if (filter !== 'all' && r.mediaType !== filter) return false;
            if (!q) return true;
            return `${r.title} ${r.code} ${r.Host?.username || ''}`.toLowerCase().includes(q);
        });
    }, [rooms, filter, search]);

    const handleJoinByCode = (e) => {
        e.preventDefault();
        const code = joinCode.trim().toUpperCase();
        if (code) navigate(`/parties/${code}`);
    };

    const copyCode = async (e, code) => {
        e.stopPropagation();
        try {
            await navigator.clipboard.writeText(`${window.location.origin}/parties/${code}`);
            toast.success(`Copied invite link for #${code}`);
        } catch {
            toast.error('Could not copy link');
        }
    };

    return (
        <div className="max-w-[1380px] mx-auto px-3 sm:px-6 pt-5 pb-14 space-y-8">
            {/* LIVE BROADCAST STAGE HERO */}
            <section className="rounded-[34px] overflow-hidden border-2 border-line bg-[#111017] text-white card-shadow grid lg:grid-cols-12">
                <div className="lg:col-span-7 p-6 sm:p-9 flex flex-col justify-between gap-6 relative overflow-hidden">
                    <div className="pointer-events-none absolute -top-24 -left-24 w-72 h-72 rounded-full bg-[#ff5530]/25 blur-3xl" />
                    <div className="pointer-events-none absolute -bottom-24 right-0 w-72 h-72 rounded-full bg-[#7c3aed]/25 blur-3xl" />

                    <div className="relative z-10 space-y-3">
                        <div className="flex flex-wrap items-center gap-2">
                            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#ef4444] text-white text-[10px] font-extrabold uppercase tracking-[0.18em]">
                                <span className="w-2 h-2 rounded-full bg-white animate-pulse" />
                                On Air · {rooms.length} Live
                            </span>
                            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 text-white/85 text-[11px] font-bold">
                                <FiUsers className="w-3.5 h-3.5" /> {totalTuningIn} tuning in
                            </span>
                        </div>

                        <h1 className="font-display text-3xl sm:text-5xl font-black tracking-tight leading-[1.06]">
                            Watch &amp; Listen<br />Together, Synced.
                        </h1>
                        <p className="text-sm sm:text-base text-white/75 max-w-lg leading-relaxed">
                            Drop into live cinema screenings or music rooms—one press of play keeps everyone in lockstep with live chat and rising reactions.
                        </p>
                    </div>

                    <div className="relative z-10 flex flex-wrap items-center gap-3">
                        <button
                            type="button"
                            onClick={() => { setCreatePreset(null); setShowCreate(true); }}
                            className="inline-flex items-center gap-2 px-5 py-3 rounded-full bg-[#1db954] hover:bg-[#1ed760] text-black text-sm font-extrabold shadow-lg transition hover:scale-[1.02]"
                        >
                            <FiPlus className="w-4 h-4 stroke-[2.8]" /> Go Live
                        </button>

                        <form onSubmit={handleJoinByCode} className="flex items-center bg-white/10 border border-white/20 rounded-full p-1 pl-4">
                            <input
                                type="text"
                                value={joinCode}
                                onChange={(e) => setJoinCode(e.target.value)}
                                placeholder="Enter code..."
                                maxLength={16}
                                className="w-28 sm:w-32 bg-transparent text-white placeholder:text-white/60 text-xs font-extrabold uppercase outline-none"
                            />
                            <button type="submit" className="px-4 py-2 rounded-full bg-white text-[#111017] text-xs font-extrabold hover:opacity-90 transition">
                                Join
                            </button>
                        </form>
                    </div>
                </div>

                {/* Featured Live Room Preview */}
                <div className="lg:col-span-5 relative min-h-[240px] bg-black overflow-hidden border-t lg:border-t-0 lg:border-l border-white/10">
                    {featuredRoom ? (
                        <button
                            type="button"
                            onClick={() => navigate(`/parties/${featuredRoom.code}`)}
                            className="group w-full h-full relative text-left block"
                        >
                            {featuredRoom.mediaType === 'audio' ? (
                                <AlbumCover track={featuredRoom.Post || { id: featuredRoom.id, songTitle: featuredRoom.title }} showLabel className="w-full h-full min-h-[240px]" />
                            ) : getMediaUrl(featuredRoom.mediaUrl) ? (
                                <VideoHoverThumb url={getMediaUrl(featuredRoom.mediaUrl)} />
                            ) : (
                                <div className="w-full h-full bg-gradient-to-br from-[#d93e1b] to-[#6d28d9]" />
                            )}
                            <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/35 to-black/15" />

                            <span className="absolute top-4 left-4 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-black/60 backdrop-blur-sm text-white text-[10px] font-extrabold uppercase">
                                Featured Stage · #{featuredRoom.code}
                            </span>

                            <div className="absolute inset-x-0 bottom-0 p-5 flex items-end justify-between gap-3">
                                <div className="min-w-0">
                                    <p className="font-display font-black text-xl text-white truncate">{featuredRoom.title}</p>
                                    <p className="text-xs text-white/75 mt-0.5">
                                        Hosted by @{featuredRoom.Host?.username} · {featuredRoom.liveCount || 0} inside
                                    </p>
                                </div>
                                <span className="w-12 h-12 rounded-full bg-white text-black flex items-center justify-center shrink-0 shadow-xl group-hover:scale-110 transition">
                                    <FiPlay className="w-5 h-5 fill-current ml-0.5" />
                                </span>
                            </div>
                        </button>
                    ) : (
                        <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center bg-gradient-to-br from-[#1e1829] to-[#0f172a]">
                            <FiRadio className="w-12 h-12 text-[#1db954] mb-3" />
                            <p className="font-display font-bold text-lg">Your stage is waiting</p>
                            <p className="text-xs text-white/65 mt-1">Start a Watch or Listen Party to pin it right here.</p>
                        </div>
                    )}
                </div>
            </section>

            {/* FILTER & SEARCH BAR */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
                    {[
                        ['all', `All Live (${rooms.length})`],
                        ['video', 'Watch Parties'],
                        ['audio', 'Listen Parties']
                    ].map(([key, label]) => (
                        <button
                            key={key}
                            type="button"
                            onClick={() => setFilter(key)}
                            className={`px-4 py-2 rounded-full text-xs font-extrabold border-2 shrink-0 transition ${
                                filter === key
                                    ? 'bg-ink text-canvas border-ink sticker-shadow'
                                    : 'bg-surface border-line text-muted hover:text-ink'
                            }`}
                        >
                            {label}
                        </button>
                    ))}
                </div>

                <div className="relative sm:w-64">
                    <FiSearch className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                        type="text"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder="Search rooms or #code..."
                        className="w-full h-10 pl-10 pr-8 rounded-full bg-surface border-2 border-line focus:border-accent text-ink placeholder:text-muted text-xs font-semibold outline-none transition"
                    />
                    {search && (
                        <button type="button" onClick={() => setSearch('')} aria-label="Clear search" className="absolute right-3 top-1/2 -translate-y-1/2 text-muted hover:text-ink">
                            <FiX className="w-4 h-4" />
                        </button>
                    )}
                </div>
            </div>

            {error && (
                <div className="rounded-2xl bg-accent-soft border border-accent/30 px-4 py-3 text-sm text-accent font-semibold">
                    {error}
                </div>
            )}

            {/* RICH VISUAL LIVE ROOMS GRID */}
            {loading ? (
                <Spinner label="Tuning live channels..." />
            ) : filteredRooms.length === 0 ? (
                <EmptyState
                    icon={<FiRadio />}
                    title={search || filter !== 'all' ? 'No matching live rooms' : 'No live rooms yet'}
                    description="Launch a Watch or Listen Party below using one of the instant room presets."
                    actionLabel="Host a Party"
                    onAction={() => { setCreatePreset(null); setShowCreate(true); }}
                />
            ) : (
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
                    {filteredRooms.map((room) => {
                        const isAudio = room.mediaType === 'audio';
                        const mediaUrl = getMediaUrl(room.mediaUrl);
                        return (
                            <article
                                key={room.id}
                                onClick={() => navigate(`/parties/${room.code}`)}
                                role="button"
                                tabIndex={0}
                                onKeyDown={(e) => e.key === 'Enter' && navigate(`/parties/${room.code}`)}
                                className="group rounded-[28px] overflow-hidden bg-surface border-2 border-line hover:border-accent/60 card-shadow transition-all hover:-translate-y-1 flex flex-col cursor-pointer"
                            >
                                {/* Live Preview Media Header */}
                                <div className="relative h-44 bg-black overflow-hidden">
                                    {isAudio ? (
                                        <AlbumCover track={room.Post || { id: room.id, songTitle: room.title }} showLabel className="w-full h-full" />
                                    ) : mediaUrl ? (
                                        <VideoHoverThumb url={mediaUrl} />
                                    ) : (
                                        <div className="w-full h-full bg-gradient-to-br from-[#d93e1b] to-[#6d28d9]" />
                                    )}
                                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/15 to-transparent" />

                                    <div className="absolute top-3 inset-x-3 flex items-center justify-between gap-2">
                                        <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-extrabold uppercase tracking-wider ${
                                            isAudio ? 'bg-[#1db954] text-black' : 'bg-accent-fill text-white'
                                        }`}>
                                            {room.isPlaying && (
                                                <span className="inline-flex items-end gap-[2px] h-2.5">
                                                    <span className="w-[2px] h-2 bg-current animate-pulse rounded-full" />
                                                    <span className="w-[2px] h-2.5 bg-current animate-bounce rounded-full" />
                                                </span>
                                            )}
                                            {isAudio ? 'Listen Party' : 'Watch Party'}
                                        </span>
                                        <button
                                            type="button"
                                            onClick={(e) => copyCode(e, room.code)}
                                            title="Copy invite link"
                                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-black/60 backdrop-blur-sm text-white text-[10px] font-mono font-bold hover:bg-black/80"
                                        >
                                            #{room.code} <FiCopy className="w-3 h-3" />
                                        </button>
                                    </div>

                                    <div className="absolute bottom-3 left-3 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-black/60 backdrop-blur-sm text-white text-[11px] font-bold">
                                        <FiUsers className="w-3 h-3 text-[#1db954]" /> {room.liveCount || 0} tuning in
                                    </div>
                                </div>

                                <div className="p-4 flex-1 flex flex-col justify-between gap-4">
                                    <div>
                                        <h2 className="font-display font-bold text-lg text-ink leading-snug line-clamp-1">
                                            {room.title}
                                        </h2>
                                        <div className="mt-2 flex items-center gap-2">
                                            <Avatar src={room.Host?.profilePic} name={room.Host?.username} size="xs" />
                                            <span className="text-xs font-semibold text-muted truncate">
                                                Hosted by @{room.Host?.username}
                                            </span>
                                        </div>
                                    </div>

                                    <div className="flex items-center justify-between pt-3 border-t border-line/70 text-xs font-extrabold">
                                        <span className={room.isPlaying ? 'text-[#15803d] dark:text-[#1db954]' : 'text-muted'}>
                                            {room.isPlaying ? 'Now playing synced' : 'Waiting for play'}
                                        </span>
                                        <span className="inline-flex items-center gap-1 text-accent group-hover:translate-x-0.5 transition-transform">
                                            {isAudio ? 'Tune in' : 'Enter room'} <FiArrowRight className="w-3.5 h-3.5" />
                                        </span>
                                    </div>
                                </div>
                            </article>
                        );
                    })}
                </div>
            )}

            {/* INSTANT ROOM PRESETS SHELF */}
            <section className="space-y-4 pt-2">
                <div>
                    <p className="text-xs font-extrabold uppercase tracking-[0.18em] text-teal">One-Tap Launch</p>
                    <h2 className="font-display text-2xl font-black text-ink">Instant room templates</h2>
                </div>
                <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    {ROOM_PRESETS.map((preset) => {
                        const Icon = preset.icon;
                        return (
                            <button
                                key={preset.title}
                                type="button"
                                onClick={() => { setCreatePreset(preset); setShowCreate(true); }}
                                className={`group rounded-[24px] p-5 text-left text-white bg-gradient-to-br ${preset.gradient} border border-white/10 card-shadow hover:-translate-y-1 transition flex flex-col justify-between gap-4`}
                            >
                                <span className="w-10 h-10 rounded-xl bg-black/25 backdrop-blur-sm flex items-center justify-center">
                                    <Icon className="w-5 h-5" />
                                </span>
                                <div>
                                    <p className="font-display font-bold text-base leading-snug">{preset.title}</p>
                                    <p className="text-xs text-white/80 mt-1">{preset.desc}</p>
                                </div>
                            </button>
                        );
                    })}
                </div>
            </section>

            {showCreate && (
                <CreatePartyModal
                    preset={createPreset}
                    onClose={() => { setShowCreate(false); setCreatePreset(null); }}
                    onCreated={(room) => {
                        setShowCreate(false);
                        setCreatePreset(null);
                        navigate(`/parties/${room.code}`);
                    }}
                />
            )}
        </div>
    );
}

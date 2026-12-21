import { useState } from 'react';
import { FiCheck, FiPlus, FiLock, FiGlobe, FiTrash2 } from 'react-icons/fi';
import { apiFetch } from '../config/api';
import { useToast } from '../context/ToastContext';
import Modal from './ui/Modal';
import Button from './ui/Button';
import AlbumCover from './AlbumCover';
import { getCoverTheme, THEME_KEYS } from '../utils/musicThemes';

const THEMES = THEME_KEYS;

export function PlaylistFormModal({ initial = null, onClose, onSaved }) {
    const toast = useToast();
    const isEdit = Boolean(initial?.id);
    const [title, setTitle] = useState(initial?.title || '');
    const [description, setDescription] = useState(initial?.description || '');
    const [category, setCategory] = useState(initial?.category || 'playlist');
    const [coverTheme, setCoverTheme] = useState(initial?.coverTheme || 'emerald');
    const [isPublic, setIsPublic] = useState(initial?.isPublic ?? true);
    const [saving, setSaving] = useState(false);

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!title.trim()) {
            toast.error('Please enter a playlist name');
            return;
        }
        setSaving(true);
        try {
            const payload = { title: title.trim(), description: description.trim(), category, coverTheme, isPublic };
            const res = isEdit
                ? await apiFetch(`/playlists/${initial.id}`, { method: 'PATCH', body: payload })
                : await apiFetch('/playlists', { method: 'POST', body: payload });
            toast.success(isEdit ? 'Playlist updated' : `Created "${res.title}"`);
            onSaved(res);
        } catch (err) {
            toast.error(err.message || 'Could not save playlist');
        } finally {
            setSaving(false);
        }
    };

    return (
        <Modal
            open
            onClose={onClose}
            title={isEdit ? 'Edit playlist details' : 'Create new playlist'}
            subtitle="Build your own Spotify-style library collection on Samvaad"
            maxWidth="max-w-md"
        >
            <form onSubmit={handleSubmit} className="space-y-4">
                <div className="flex items-center gap-4">
                    <AlbumCover
                        variant="playlist"
                        playlist={{ id: initial?.id || 0, title: title || 'New Playlist', coverTheme, category, tracks: initial?.tracks || [] }}
                        className="w-24 h-24 rounded-xl shadow-lg"
                    />
                    <div className="flex-1 space-y-2">
                        <label className="block text-xs font-bold uppercase tracking-wider text-muted">Name</label>
                        <input
                            type="text"
                            value={title}
                            onChange={(e) => setTitle(e.target.value)}
                            maxLength={120}
                            placeholder="e.g. Gym, Coding Mix, Road Trip"
                            autoFocus
                            className="w-full px-3.5 py-2.5 rounded-xl bg-subtle border border-line focus:border-[#1db954] text-ink placeholder:text-muted text-sm font-semibold outline-none"
                        />
                    </div>
                </div>

                <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-muted mb-1.5">Description</label>
                    <textarea
                        rows={2}
                        value={description}
                        onChange={(e) => setDescription(e.target.value)}
                        maxLength={500}
                        placeholder="Add an optional description..."
                        className="w-full px-3.5 py-2 rounded-xl bg-subtle border border-line focus:border-[#1db954] text-ink placeholder:text-muted text-sm outline-none resize-none"
                    />
                </div>

                <div className="grid grid-cols-2 gap-3">
                    <div>
                        <label className="block text-xs font-bold uppercase tracking-wider text-muted mb-1.5">Type</label>
                        <select
                            value={category}
                            onChange={(e) => setCategory(e.target.value)}
                            className="w-full px-3 py-2 rounded-xl bg-subtle border border-line text-ink text-sm font-semibold outline-none"
                        >
                            <option value="playlist">Playlist</option>
                            <option value="podcast">Podcast</option>
                            <option value="audiobook">Audiobook</option>
                        </select>
                    </div>
                    <div>
                        <label className="block text-xs font-bold uppercase tracking-wider text-muted mb-1.5">Visibility</label>
                        <button
                            type="button"
                            onClick={() => setIsPublic((v) => !v)}
                            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-subtle border border-line text-ink text-sm font-semibold hover:border-[#1db954] transition"
                        >
                            {isPublic ? <FiGlobe className="w-4 h-4 text-[#1db954]" /> : <FiLock className="w-4 h-4 text-muted" />}
                            {isPublic ? 'Public' : 'Private'}
                        </button>
                    </div>
                </div>

                <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-muted mb-2">Cover theme</label>
                    <div className="flex flex-wrap gap-2">
                        {THEMES.map((t) => {
                            const style = getCoverTheme(0, t);
                            const active = coverTheme === t;
                            return (
                                <button
                                    key={t}
                                    type="button"
                                    onClick={() => setCoverTheme(t)}
                                    title={t}
                                    className={`w-8 h-8 rounded-full bg-gradient-to-br ${style.bg} flex items-center justify-center transition ${
                                        active ? 'ring-2 ring-white scale-110 shadow-md' : 'opacity-80 hover:opacity-100'
                                    }`}
                                >
                                    {active && <FiCheck className="w-3.5 h-3.5 text-white stroke-[3]" />}
                                </button>
                            );
                        })}
                    </div>
                </div>

                <div className="flex items-center justify-end gap-2 pt-2">
                    <Button type="button" variant="ghost" size="sm" onClick={onClose}>Cancel</Button>
                    <button
                        type="submit"
                        disabled={saving}
                        className="px-5 py-2.5 rounded-full bg-[#1db954] hover:bg-[#1ed760] text-black text-sm font-extrabold transition disabled:opacity-50"
                    >
                        {saving ? 'Saving...' : isEdit ? 'Save changes' : 'Create'}
                    </button>
                </div>
            </form>
        </Modal>
    );
}

export function AddToPlaylistModal({ track, playlists, onClose, onUpdated, onCreateNew }) {
    const toast = useToast();
    const [busyId, setBusyId] = useState(null);
    const ownPlaylists = playlists.filter((p) => p.isOwner);

    const handleToggle = async (playlist) => {
        const exists = (playlist.tracks || []).some((t) => t.id === track.id);
        setBusyId(playlist.id);
        try {
            if (exists) {
                const res = await apiFetch(`/playlists/${playlist.id}/tracks/${track.id}`, { method: 'DELETE' });
                toast.success(`Removed from "${playlist.title}"`);
                onUpdated(res.playlist);
            } else {
                const res = await apiFetch(`/playlists/${playlist.id}/tracks`, {
                    method: 'POST',
                    body: { postId: track.id }
                });
                if (res.playlist) {
                    toast.success(`Added to "${playlist.title}"`);
                    onUpdated(res.playlist);
                }
            }
        } catch (err) {
            toast.error(err.message || 'Could not update playlist');
        } finally {
            setBusyId(null);
        }
    };

    return (
        <Modal
            open
            onClose={onClose}
            title="Add to playlist"
            subtitle={track?.songTitle || 'Selected track'}
            maxWidth="max-w-sm"
        >
            <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                <button
                    type="button"
                    onClick={onCreateNew}
                    className="w-full flex items-center gap-3 p-2.5 rounded-xl bg-subtle hover:bg-line/70 transition text-left"
                >
                    <div className="w-11 h-11 rounded-lg bg-[#1db954]/20 text-[#1db954] flex items-center justify-center shrink-0">
                        <FiPlus className="w-5 h-5" />
                    </div>
                    <div>
                        <p className="text-sm font-bold text-ink">New playlist</p>
                        <p className="text-xs text-muted">Create a collection for this track</p>
                    </div>
                </button>

                {ownPlaylists.length === 0 ? (
                    <p className="text-xs text-muted text-center py-5">You haven&apos;t created a playlist yet.</p>
                ) : (
                    ownPlaylists.map((pl) => {
                        const included = (pl.tracks || []).some((t) => t.id === track.id);
                        return (
                            <button
                                key={pl.id}
                                type="button"
                                disabled={busyId === pl.id}
                                onClick={() => handleToggle(pl)}
                                className="w-full flex items-center gap-3 p-2 rounded-xl hover:bg-subtle transition text-left disabled:opacity-60"
                            >
                                <AlbumCover variant="playlist" playlist={pl} compact className="w-11 h-11 rounded-lg" />
                                <div className="min-w-0 flex-1">
                                    <p className="text-sm font-bold text-ink truncate">{pl.title}</p>
                                    <p className="text-xs text-muted">{pl.trackCount} track{pl.trackCount === 1 ? '' : 's'}</p>
                                </div>
                                <span className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 ${
                                    included ? 'bg-[#1db954] text-black' : 'border border-line text-muted'
                                }`}>
                                    {included ? <FiCheck className="w-3.5 h-3.5 stroke-[3]" /> : <FiPlus className="w-3.5 h-3.5" />}
                                </span>
                            </button>
                        );
                    })
                )}
            </div>
        </Modal>
    );
}

export function AddTracksPickerModal({ playlist, allTracks, onClose, onUpdated }) {
    const toast = useToast();
    const [search, setSearch] = useState('');
    const [busyId, setBusyId] = useState(null);
    const existingSet = new Set((playlist?.tracks || []).map((t) => t.id));

    const filtered = allTracks.filter((t) => {
        const q = search.trim().toLowerCase();
        if (!q) return true;
        return `${t.songTitle || ''} ${t.User?.username || ''} ${t.caption || ''}`.toLowerCase().includes(q);
    });

    const handleToggle = async (track) => {
        const included = existingSet.has(track.id);
        setBusyId(track.id);
        try {
            const res = included
                ? await apiFetch(`/playlists/${playlist.id}/tracks/${track.id}`, { method: 'DELETE' })
                : await apiFetch(`/playlists/${playlist.id}/tracks`, { method: 'POST', body: { postId: track.id } });
            if (res.playlist) {
                onUpdated(res.playlist);
                toast.success(included ? 'Track removed' : 'Track added');
            }
        } catch (err) {
            toast.error(err.message);
        } finally {
            setBusyId(null);
        }
    };

    return (
        <Modal
            open
            onClose={onClose}
            title={`Add tracks to ${playlist?.title}`}
            subtitle="Pick songs, podcasts, or audiobooks from Samvaad"
            maxWidth="max-w-lg"
        >
            <div className="space-y-3">
                <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search tracks or creators..."
                    className="w-full px-4 py-2.5 rounded-full bg-subtle border border-line focus:border-[#1db954] text-ink placeholder:text-muted text-sm outline-none"
                />
                <div className="max-h-80 overflow-y-auto divide-y divide-line/60 pr-1">
                    {filtered.map((track) => {
                        const included = existingSet.has(track.id);
                        return (
                            <div key={track.id} className="flex items-center gap-3 py-2.5">
                                <AlbumCover track={track} compact className="w-10 h-10 rounded-md" />
                                <div className="min-w-0 flex-1">
                                    <p className="text-sm font-bold text-ink truncate">{track.songTitle || 'Untitled'}</p>
                                    <p className="text-xs text-muted truncate">@{track.User?.username}</p>
                                </div>
                                <button
                                    type="button"
                                    disabled={busyId === track.id}
                                    onClick={() => handleToggle(track)}
                                    className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-bold transition disabled:opacity-50 ${
                                        included
                                            ? 'bg-subtle text-ink hover:text-danger border border-line'
                                            : 'bg-[#1db954] text-black hover:bg-[#1ed760]'
                                    }`}
                                >
                                    {included ? <><FiTrash2 className="w-3 h-3" /> Remove</> : <><FiPlus className="w-3.5 h-3.5" /> Add</>}
                                </button>
                            </div>
                        );
                    })}
                </div>
            </div>
        </Modal>
    );
}

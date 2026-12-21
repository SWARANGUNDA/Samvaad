import { useState, useEffect } from 'react';
import { FiSearch, FiCheck } from 'react-icons/fi';
import { apiFetch } from '../config/api';
import { useToast } from '../context/ToastContext';
import Modal from './ui/Modal';
import Avatar from './ui/Avatar';
import Button from './ui/Button';
import { Spinner } from './ui/Feedback';

export default function AddMemberModal({ conversationId, existingMemberIds = [], onClose, onAdded }) {
    const toast = useToast();
    const [query, setQuery] = useState('');
    const [users, setUsers] = useState([]);
    const [selectedIds, setSelectedIds] = useState([]);
    const [loading, setLoading] = useState(true);
    const [adding, setAdding] = useState(false);

    useEffect(() => {
        let active = true;
        const load = async () => {
            setLoading(true);
            try {
                const endpoint = query.trim()
                    ? `/users/search?q=${encodeURIComponent(query.trim())}`
                    : '/users/followers-following';
                const data = await apiFetch(endpoint);
                const list = Array.isArray(data) ? data : [];
                if (active) setUsers(list.filter((u) => !existingMemberIds.includes(u.id)));
            } catch {
                if (active) setUsers([]);
            } finally {
                if (active) setLoading(false);
            }
        };
        const timer = setTimeout(load, query.trim() ? 250 : 0);
        return () => {
            active = false;
            clearTimeout(timer);
        };
    }, [query, existingMemberIds]);

    const toggle = (id) => {
        setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
    };

    const handleAdd = async () => {
        if (selectedIds.length === 0) return;
        setAdding(true);
        try {
            await apiFetch(`/groups/${conversationId}/members`, {
                method: 'POST',
                body: { memberIds: selectedIds }
            });
            toast.success('Members added to group');
            onAdded?.();
            onClose?.();
        } catch (err) {
            toast.error(err.message || 'Could not add members');
        } finally {
            setAdding(false);
        }
    };

    return (
        <Modal open onClose={onClose} title="Add members" maxWidth="max-w-sm">
            <div className="relative mb-3">
                <FiSearch className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Search people to add..."
                    className="w-full pl-10 pr-4 py-2 rounded-xl bg-subtle text-ink placeholder:text-muted text-sm outline-none focus:ring-2 focus:ring-accent"
                />
            </div>

            <div className="max-h-60 overflow-y-auto space-y-1 pr-1 mb-4">
                {loading ? (
                    <Spinner size="sm" />
                ) : users.length === 0 ? (
                    <p className="text-sm text-muted text-center py-6">No eligible users found.</p>
                ) : (
                    users.map((u) => {
                        const selected = selectedIds.includes(u.id);
                        return (
                            <button
                                key={u.id}
                                type="button"
                                onClick={() => toggle(u.id)}
                                className={`w-full flex items-center gap-3 p-2.5 rounded-2xl text-left transition ${
                                    selected ? 'bg-accent-soft border border-accent/30' : 'hover:bg-subtle border border-transparent'
                                }`}
                            >
                                <Avatar src={u.profilePic} name={u.fullname || u.username} size="sm" />
                                <div className="min-w-0 flex-1">
                                    <p className="text-sm font-semibold text-ink truncate">@{u.username}</p>
                                    {u.fullname && <p className="text-xs text-muted truncate">{u.fullname}</p>}
                                </div>
                                <span
                                    className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 ${
                                        selected ? 'bg-accent-fill border-accent-fill text-white' : 'border-line'
                                    }`}
                                >
                                    {selected && <FiCheck className="w-3 h-3" />}
                                </span>
                            </button>
                        );
                    })
                )}
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-line">
                <Button variant="ghost" onClick={onClose}>Cancel</Button>
                <Button loading={adding} disabled={selectedIds.length === 0} onClick={handleAdd}>
                    Add ({selectedIds.length})
                </Button>
            </div>
        </Modal>
    );
}

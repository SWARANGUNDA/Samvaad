import { useState, useEffect } from 'react';
import { FiSearch, FiCheck } from 'react-icons/fi';
import { apiFetch } from '../config/api';
import { useToast } from '../context/ToastContext';
import Modal from './ui/Modal';
import Avatar from './ui/Avatar';
import Button from './ui/Button';
import { Spinner } from './ui/Feedback';

export default function CreateGroupModal({ onClose, onGroupCreated }) {
    const toast = useToast();
    const [groupName, setGroupName] = useState('');
    const [query, setQuery] = useState('');
    const [users, setUsers] = useState([]);
    const [selectedIds, setSelectedIds] = useState([]);
    const [loading, setLoading] = useState(true);
    const [creating, setCreating] = useState(false);

    useEffect(() => {
        let active = true;
        const load = async () => {
            setLoading(true);
            try {
                const endpoint = query.trim()
                    ? `/users/search?q=${encodeURIComponent(query.trim())}`
                    : '/users/followers-following';
                const data = await apiFetch(endpoint);
                if (active) setUsers(Array.isArray(data) ? data : []);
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
    }, [query]);

    const toggleMember = (id) => {
        setSelectedIds((prev) =>
            prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
        );
    };

    const handleCreate = async (e) => {
        e.preventDefault();
        if (!groupName.trim()) {
            toast.error('Please enter a group name.');
            return;
        }
        if (selectedIds.length === 0) {
            toast.error('Please select at least one member.');
            return;
        }
        setCreating(true);
        try {
            const res = await apiFetch('/groups', {
                method: 'POST',
                body: { groupName: groupName.trim(), memberIds: selectedIds }
            });
            toast.success(`Group "${groupName.trim()}" created!`);
            onGroupCreated?.(res.conversation);
            onClose?.();
        } catch (err) {
            toast.error(err.message || 'Could not create group');
        } finally {
            setCreating(false);
        }
    };

    return (
        <Modal open onClose={onClose} title="New group chat" subtitle="Connect with multiple friends in real time" maxWidth="max-w-md">
            <form onSubmit={handleCreate} className="space-y-4">
                <div>
                    <label htmlFor="grp-name" className="block text-xs font-semibold text-muted uppercase tracking-wider mb-1.5">
                        Group Name
                    </label>
                    <input
                        id="grp-name"
                        type="text"
                        required
                        maxLength={100}
                        value={groupName}
                        onChange={(e) => setGroupName(e.target.value)}
                        placeholder="e.g. Project Squad, Hostel Crew"
                        className="w-full px-4 py-2.5 rounded-xl bg-subtle text-ink placeholder:text-muted text-sm outline-none focus:ring-2 focus:ring-accent"
                    />
                </div>

                <div>
                    <div className="flex items-center justify-between mb-1.5">
                        <label htmlFor="grp-search" className="text-xs font-semibold text-muted uppercase tracking-wider">
                            Add Members
                        </label>
                        {selectedIds.length > 0 && (
                            <span className="text-xs font-semibold text-accent">{selectedIds.length} selected</span>
                        )}
                    </div>
                    <div className="relative">
                        <FiSearch className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                            id="grp-search"
                            type="text"
                            value={query}
                            onChange={(e) => setQuery(e.target.value)}
                            placeholder="Search users..."
                            className="w-full pl-10 pr-4 py-2 rounded-xl bg-subtle text-ink placeholder:text-muted text-sm outline-none focus:ring-2 focus:ring-accent"
                        />
                    </div>
                </div>

                <div className="max-h-56 overflow-y-auto space-y-1 pr-1">
                    {loading ? (
                        <Spinner size="sm" />
                    ) : users.length === 0 ? (
                        <p className="text-sm text-muted text-center py-6">No users found.</p>
                    ) : (
                        users.map((u) => {
                            const selected = selectedIds.includes(u.id);
                            return (
                                <button
                                    key={u.id}
                                    type="button"
                                    onClick={() => toggleMember(u.id)}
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
                                        className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 transition ${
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

                <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-line">
                    <Button variant="ghost" onClick={onClose}>Cancel</Button>
                    <Button type="submit" loading={creating} disabled={!groupName.trim() || selectedIds.length === 0}>
                        Create Group
                    </Button>
                </div>
            </form>
        </Modal>
    );
}

import { useState, useEffect } from 'react';
import { FiSearch, FiSend, FiCopy, FiCheck } from 'react-icons/fi';
import { apiFetch } from '../config/api';
import { useToast } from '../context/ToastContext';
import Modal from './ui/Modal';
import Avatar from './ui/Avatar';
import Button from './ui/Button';
import { Spinner } from './ui/Feedback';

export default function ShareModal({ post, onClose, onShared }) {
    const toast = useToast();
    const [users, setUsers] = useState([]);
    const [query, setQuery] = useState('');
    const [loading, setLoading] = useState(true);
    const [sendingTo, setSendingTo] = useState(null);
    const [copied, setCopied] = useState(false);

    useEffect(() => {
        let active = true;
        apiFetch('/users/followers-following')
            .then((data) => { if (active) setUsers(Array.isArray(data) ? data : []); })
            .catch(() => { if (active) setUsers([]); })
            .finally(() => { if (active) setLoading(false); });
        return () => { active = false; };
    }, []);

    const filtered = users.filter((u) =>
        `${u.username} ${u.fullname || ''}`.toLowerCase().includes(query.trim().toLowerCase())
    );

    const handleCopyLink = async () => {
        const link = `${window.location.origin}/post/${post.id}`;
        try {
            await navigator.clipboard.writeText(link);
            setCopied(true);
            toast.success('Post link copied');
            setTimeout(() => setCopied(false), 2000);
        } catch {
            toast.error('Could not copy link');
        }
    };

    const handleSendToUser = async (targetUser) => {
        if (sendingTo) return;
        setSendingTo(targetUser.id);
        try {
            const conv = await apiFetch('/messages/conversations', {
                method: 'POST',
                body: { targetUserId: targetUser.id }
            });
            await apiFetch(`/messages/conversations/${conv.conversationId}/messages`, {
                method: 'POST',
                body: { sharedPostId: post.id }
            });
            const shareRes = await apiFetch(`/posts/${post.id}/share`, { method: 'POST' });
            onShared?.(shareRes?.sharesCount);
            toast.success(`Shared with @${targetUser.username}`);
            onClose?.();
        } catch (err) {
            toast.error(err.message || 'Could not share post');
        } finally {
            setSendingTo(null);
        }
    };

    return (
        <Modal open onClose={onClose} title="Share post" subtitle="Send directly to a connection or copy link" maxWidth="max-w-md">
            <button
                type="button"
                onClick={handleCopyLink}
                className="w-full mb-4 flex items-center justify-between px-4 py-3 rounded-2xl bg-subtle hover:bg-line/70 transition text-sm font-semibold text-ink"
            >
                <span className="truncate">{window.location.origin}/post/{post.id}</span>
                {copied ? <FiCheck className="w-4 h-4 text-success shrink-0" /> : <FiCopy className="w-4 h-4 text-muted shrink-0" />}
            </button>

            <div className="relative mb-3">
                <FiSearch className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Filter followers & following..."
                    className="w-full pl-10 pr-4 py-2 rounded-xl bg-subtle text-ink placeholder:text-muted text-sm outline-none focus:ring-2 focus:ring-accent"
                />
            </div>

            {loading ? (
                <Spinner size="sm" />
            ) : filtered.length === 0 ? (
                <p className="text-sm text-muted text-center py-6">
                    {users.length === 0 ? 'Follow people to share posts directly.' : 'No matching contacts.'}
                </p>
            ) : (
                <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                    {filtered.map((u) => (
                        <div key={u.id} className="flex items-center gap-3 p-2 rounded-2xl hover:bg-subtle transition">
                            <Avatar src={u.profilePic} name={u.fullname || u.username} size="sm" />
                            <div className="min-w-0 flex-1">
                                <p className="text-sm font-semibold text-ink truncate">@{u.username}</p>
                                {u.fullname && <p className="text-xs text-muted truncate">{u.fullname}</p>}
                            </div>
                            <Button
                                size="sm"
                                loading={sendingTo === u.id}
                                disabled={Boolean(sendingTo && sendingTo !== u.id)}
                                onClick={() => handleSendToUser(u)}
                            >
                                <FiSend className="w-3.5 h-3.5" /> Send
                            </Button>
                        </div>
                    ))}
                </div>
            )}
        </Modal>
    );
}

import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    FiBell,
    FiHeart,
    FiMessageCircle,
    FiUserPlus,
    FiCheck,
    FiX,
    FiTrash2,
    FiCheckCircle
} from 'react-icons/fi';
import { apiFetch, formatRelativeTime } from '../config/api';
import { useSocket, useSocketEvent } from '../context/SocketContext';
import { useToast } from '../context/ToastContext';
import Avatar from '../components/ui/Avatar';
import Button from '../components/ui/Button';
import { Spinner, EmptyState } from '../components/ui/Feedback';

function describeNotification(n) {
    switch (n.type) {
        case 'like': return 'liked your post';
        case 'comment': return `commented: "${n.payload?.text || ''}"`;
        case 'follow': return n.payload?.accepted ? 'accepted your follow request' : 'started following you';
        case 'follow_request': return 'requested to follow you';
        case 'message': return `sent a message: "${n.payload?.text || ''}"`;
        default: return 'interacted with you';
    }
}

function TypeBadge({ type }) {
    const map = {
        like: { icon: FiHeart, cls: 'bg-accent-fill text-white' },
        comment: { icon: FiMessageCircle, cls: 'bg-plum-fill text-white' },
        follow: { icon: FiUserPlus, cls: 'bg-teal-fill text-white' },
        follow_request: { icon: FiUserPlus, cls: 'bg-amber-fill text-[#1b1714]' }
    };
    const cfg = map[type] || { icon: FiBell, cls: 'bg-subtle text-ink' };
    const Icon = cfg.icon;
    return (
        <span className={`absolute -bottom-0.5 -right-0.5 w-5 h-5 rounded-full flex items-center justify-center ring-2 ring-surface ${cfg.cls}`}>
            <Icon className="w-2.5 h-2.5" />
        </span>
    );
}

export default function Notifications() {
    const navigate = useNavigate();
    const toast = useToast();
    const { setUnreadNotifications } = useSocket() || {};

    const [notifications, setNotifications] = useState([]);
    const [requests, setRequests] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    const loadAll = useCallback(async () => {
        setLoading(true);
        setError('');
        try {
            const [notifsData, reqData] = await Promise.all([
                apiFetch('/notifications/activity?limit=40'),
                apiFetch('/users/follow-requests')
            ]);
            setNotifications(Array.isArray(notifsData) ? notifsData : []);
            setRequests(Array.isArray(reqData) ? reqData : []);
        } catch (err) {
            setError(err.message || 'Could not load notifications');
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        loadAll();
    }, [loadAll]);

    useSocketEvent('notification:new', (notif) => {
        if (!notif || notif.type === 'message') return;
        setNotifications((prev) => [notif, ...prev.filter((n) => n.id !== notif.id)]);
        if (notif.type === 'follow_request') {
            apiFetch('/users/follow-requests')
                .then((data) => setRequests(Array.isArray(data) ? data : []))
                .catch(() => {});
        }
    });

    const handleMarkAllRead = async () => {
        try {
            await apiFetch('/notifications/read-all', { method: 'PUT' });
            setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
            setUnreadNotifications?.(0);
            toast.success('All notifications marked as read');
        } catch (err) {
            toast.error(err.message);
        }
    };

    const handleOpen = async (notif) => {
        if (!notif.isRead) {
            apiFetch(`/notifications/${notif.id}/read`, { method: 'PUT' }).catch(() => {});
            setNotifications((prev) => prev.map((n) => (n.id === notif.id ? { ...n, isRead: true } : n)));
        }
        if (notif.type === 'like' || notif.type === 'comment') {
            const pid = notif.payload?.postId || notif.referenceId;
            if (pid) navigate(`/post/${pid}`);
        } else if (notif.type === 'follow' || notif.type === 'follow_request') {
            const uid = notif.Actor?.id || notif.actor?.id || notif.payload?.userId;
            if (uid) navigate(`/profile/${uid}`);
        }
    };

    const handleDelete = async (e, id) => {
        e.stopPropagation();
        try {
            await apiFetch(`/notifications/${id}`, { method: 'DELETE' });
            setNotifications((prev) => prev.filter((n) => n.id !== id));
        } catch (err) {
            toast.error(err.message);
        }
    };

    const handleFollowRequest = async (reqId, action) => {
        try {
            await apiFetch(`/users/follow-requests/${reqId}/respond`, {
                method: 'POST',
                body: { action }
            });
            setRequests((prev) => prev.filter((r) => r.id !== reqId));
            toast.success(action === 'accept' ? 'Follow request accepted' : 'Follow request declined');
            loadAll();
        } catch (err) {
            toast.error(err.message);
        }
    };

    const hasUnread = notifications.some((n) => !n.isRead);

    return (
        <div className="max-w-2xl mx-auto px-4 sm:px-6 pt-6 pb-12 space-y-6">
            <div className="flex items-center justify-between gap-4">
                <div>
                    <h1 className="font-display text-2xl font-bold tracking-tight">Notifications</h1>
                    <p className="text-sm text-muted">Activity, mentions, and follow requests</p>
                </div>
                {hasUnread && (
                    <Button variant="outline" size="sm" onClick={handleMarkAllRead}>
                        <FiCheckCircle className="w-4 h-4" /> Mark all read
                    </Button>
                )}
            </div>

            {error && (
                <div className="rounded-2xl bg-rose-soft border border-rose/25 px-4 py-3 text-sm text-rose flex items-center justify-between">
                    <span>{error}</span>
                    <Button size="sm" variant="outline" onClick={loadAll}>Retry</Button>
                </div>
            )}

            {/* Pending Private Follow Requests */}
            {requests.length > 0 && (
                <section className="rounded-3xl bg-surface border border-line p-4 space-y-3 card-shadow">
                    <h2 className="text-xs font-bold uppercase tracking-wider text-muted px-1">
                        Follow Requests ({requests.length})
                    </h2>
                    {requests.map((req) => (
                        <div key={req.id} className="flex items-center gap-3 p-2 rounded-2xl bg-subtle/50">
                            <Avatar src={req.Requester?.profilePic} name={req.Requester?.fullname || req.Requester?.username} size="md" />
                            <div className="min-w-0 flex-1">
                                <p className="text-sm font-bold text-ink truncate">@{req.Requester?.username}</p>
                                <p className="text-xs text-muted truncate">{req.Requester?.fullname || 'Wants to follow you'}</p>
                            </div>
                            <div className="flex items-center gap-2">
                                <Button size="sm" onClick={() => handleFollowRequest(req.id, 'accept')}>
                                    <FiCheck className="w-3.5 h-3.5" /> Accept
                                </Button>
                                <Button size="sm" variant="secondary" onClick={() => handleFollowRequest(req.id, 'decline')}>
                                    <FiX className="w-3.5 h-3.5" />
                                </Button>
                            </div>
                        </div>
                    ))}
                </section>
            )}

            {loading ? (
                <Spinner label="Loading activity..." />
            ) : notifications.length === 0 ? (
                <EmptyState
                    icon={<FiBell />}
                    title="You're all caught up"
                    description="Likes, comments, new followers, and follow requests will appear here in real time."
                />
            ) : (
                <div className="rounded-3xl bg-surface border border-line overflow-hidden divide-y divide-line card-shadow">
                    {notifications.map((n) => {
                        const actor = n.Actor || n.actor;
                        return (
                            <div
                                key={n.id}
                                role="button"
                                tabIndex={0}
                                onClick={() => handleOpen(n)}
                                onKeyDown={(e) => e.key === 'Enter' && handleOpen(n)}
                                className={`flex items-center gap-3.5 px-4 py-3.5 transition hover:bg-subtle ${
                                    n.isRead ? '' : 'bg-accent-soft/45'
                                }`}
                            >
                                <div className="relative shrink-0">
                                    <Avatar src={actor?.profilePic} name={actor?.fullname || actor?.username} size="md" />
                                    <TypeBadge type={n.type} />
                                </div>
                                <div className="min-w-0 flex-1">
                                    <p className="text-sm text-ink leading-snug">
                                        <span className="font-bold mr-1">@{actor?.username || 'Someone'}</span>
                                        {describeNotification(n)}
                                    </p>
                                    <p className="text-xs text-muted mt-0.5">{formatRelativeTime(n.createdAt)}</p>
                                </div>
                                {!n.isRead && <span className="w-2.5 h-2.5 rounded-full bg-accent shrink-0" />}
                                <button
                                    type="button"
                                    onClick={(e) => handleDelete(e, n.id)}
                                    aria-label="Delete notification"
                                    className="p-1.5 rounded-lg text-muted hover:text-danger hover:bg-surface transition shrink-0"
                                >
                                    <FiTrash2 className="w-4 h-4" />
                                </button>
                            </div>
                        );
                    })}
                </div>
            )}
        </div>
    );
}

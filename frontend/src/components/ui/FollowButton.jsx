import { useState, useEffect } from 'react';
import { apiFetch } from '../../config/api';
import { useToast } from '../../context/ToastContext';
import Button from './Button';

export default function FollowButton({
    userId,
    initialFollowing = false,
    initialPending = false,
    onChange,
    size = 'sm',
    className = ''
}) {
    const [following, setFollowing] = useState(Boolean(initialFollowing));
    const [pending, setPending] = useState(Boolean(initialPending));
    const [busy, setBusy] = useState(false);
    const toast = useToast();

    useEffect(() => {
        setFollowing(Boolean(initialFollowing));
        setPending(Boolean(initialPending));
    }, [initialFollowing, initialPending, userId]);

    const handleToggle = async (e) => {
        e.stopPropagation();
        if (busy) return;
        const prev = { following, pending };
        setBusy(true);
        try {
            const res = await apiFetch(`/users/${userId}/follow`, { method: 'POST' });
            setFollowing(Boolean(res.isFollowing));
            setPending(Boolean(res.followRequestPending));
            onChange?.(res);
        } catch (err) {
            setFollowing(prev.following);
            setPending(prev.pending);
            toast.error(err.message || 'Could not update follow status');
        } finally {
            setBusy(false);
        }
    };

    const label = following ? 'Following' : pending ? 'Requested' : 'Follow';
    const variant = following || pending ? 'secondary' : 'primary';

    return (
        <Button
            variant={variant}
            size={size}
            loading={busy}
            onClick={handleToggle}
            className={className}
        >
            {label}
        </Button>
    );
}

import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { apiFetch } from '../config/api';
import Modal from './ui/Modal';
import Avatar from './ui/Avatar';
import FollowButton from './ui/FollowButton';
import { Spinner } from './ui/Feedback';

export default function LikesModal({ postId, onClose }) {
    const [users, setUsers] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    useEffect(() => {
        let active = true;
        apiFetch(`/posts/${postId}/likes`)
            .then((data) => { if (active) setUsers(Array.isArray(data) ? data : []); })
            .catch((err) => { if (active) setError(err.message || 'Could not load likes'); })
            .finally(() => { if (active) setLoading(false); });
        return () => { active = false; };
    }, [postId]);

    return (
        <Modal open onClose={onClose} title="Likes" maxWidth="max-w-sm">
            {loading ? (
                <Spinner size="sm" />
            ) : error ? (
                <p className="text-sm text-danger text-center py-6">{error}</p>
            ) : users.length === 0 ? (
                <p className="text-sm text-muted text-center py-6">No likes yet.</p>
            ) : (
                <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
                    {users.map((u) => (
                        <div key={u.id} className="flex items-center gap-3">
                            <Link to={`/profile/${u.id}`} onClick={onClose} className="flex items-center gap-2.5 min-w-0 flex-1">
                                <Avatar src={u.profilePic} name={u.fullname || u.username} size="sm" />
                                <div className="min-w-0">
                                    <p className="text-sm font-semibold text-ink truncate">@{u.username}</p>
                                    {u.fullname && <p className="text-xs text-muted truncate">{u.fullname}</p>}
                                </div>
                            </Link>
                            {!u.isCurrentUser && (
                                <FollowButton
                                    userId={u.id}
                                    initialFollowing={u.isFollowing}
                                    initialPending={u.followRequestPending}
                                />
                            )}
                        </div>
                    ))}
                </div>
            )}
        </Modal>
    );
}

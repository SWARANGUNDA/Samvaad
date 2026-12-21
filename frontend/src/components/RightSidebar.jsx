import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { apiFetch } from '../config/api';
import { useAuth } from '../context/AuthContext';
import Avatar from './ui/Avatar';
import FollowButton from './ui/FollowButton';

export default function RightSidebar() {
    const { user } = useAuth();
    const [suggested, setSuggested] = useState([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        let active = true;
        apiFetch('/users/suggested')
            .then((data) => {
                if (active) setSuggested(Array.isArray(data) ? data.slice(0, 5) : []);
            })
            .catch(() => {
                if (active) setSuggested([]);
            })
            .finally(() => {
                if (active) setLoading(false);
            });
        return () => { active = false; };
    }, []);

    return (
        <aside className="hidden xl:block w-80 shrink-0 space-y-5">
            {/* Current User Card */}
            <div className="rounded-3xl bg-surface border border-line p-4 card-shadow">
                <Link to="/profile" className="flex items-center gap-3 group">
                    <Avatar src={user?.profilePic} name={user?.fullname || user?.username} size="md" />
                    <div className="min-w-0 flex-1">
                        <p className="text-sm font-bold text-ink truncate group-hover:text-accent transition">
                            {user?.fullname || user?.username}
                        </p>
                        <p className="text-xs text-muted truncate">@{user?.username}</p>
                    </div>
                    <span className="text-xs font-semibold text-accent">View</span>
                </Link>
            </div>

            {/* Suggested Creators */}
            <div className="rounded-3xl bg-surface border border-line p-4 card-shadow">
                <div className="flex items-center justify-between mb-3.5">
                    <h3 className="text-sm font-bold text-ink">People to follow</h3>
                    <Link to="/explore" className="text-xs font-semibold text-accent hover:underline">
                        See all
                    </Link>
                </div>

                {loading ? (
                    <div className="space-y-3 animate-pulse">
                        {[1, 2, 3].map((i) => (
                            <div key={i} className="flex items-center gap-3">
                                <div className="w-10 h-10 rounded-full bg-subtle" />
                                <div className="flex-1 space-y-1.5">
                                    <div className="h-3 w-24 rounded bg-subtle" />
                                    <div className="h-2.5 w-16 rounded bg-subtle" />
                                </div>
                            </div>
                        ))}
                    </div>
                ) : suggested.length === 0 ? (
                    <p className="text-xs text-muted py-2">No suggestions right now.</p>
                ) : (
                    <div className="space-y-3">
                        {suggested.map((person) => (
                            <div key={person.id} className="flex items-center gap-3">
                                <Link to={`/profile/${person.id}`} className="flex items-center gap-2.5 min-w-0 flex-1 group">
                                    <Avatar src={person.profilePic} name={person.fullname || person.username} size="sm" />
                                    <div className="min-w-0">
                                        <p className="text-sm font-semibold text-ink truncate group-hover:text-accent transition">
                                            {person.username}
                                        </p>
                                        <p className="text-xs text-muted truncate">
                                            {person.fullname || 'Samvaad member'}
                                        </p>
                                    </div>
                                </Link>
                                <FollowButton
                                    userId={person.id}
                                    initialFollowing={person.isFollowing}
                                    initialPending={person.followRequestPending}
                                />
                            </div>
                        ))}
                    </div>
                )}
            </div>

            <div className="px-2 text-xs text-muted/80 leading-relaxed">
                <p>Samvaad · B.Tech Web Development Showcase</p>
                <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1">
                    <Link to="/ai" className="hover:text-ink transition">AI Studio</Link>
                    <Link to="/analytics" className="hover:text-ink transition">Analytics</Link>
                    <Link to="/history" className="hover:text-ink transition">History</Link>
                </div>
            </div>
        </aside>
    );
}

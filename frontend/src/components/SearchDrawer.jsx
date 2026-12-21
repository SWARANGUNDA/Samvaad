import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { FiSearch, FiX, FiClock } from 'react-icons/fi';
import { apiFetch } from '../config/api';
import Modal from './ui/Modal';
import Avatar from './ui/Avatar';
import FollowButton from './ui/FollowButton';
import { Spinner } from './ui/Feedback';

function readHistory() {
    try {
        const raw = localStorage.getItem('searchHistory');
        return raw ? JSON.parse(raw) : [];
    } catch {
        return [];
    }
}

export default function SearchDrawer({ onClose }) {
    const navigate = useNavigate();
    const [query, setQuery] = useState('');
    const [results, setResults] = useState([]);
    const [loading, setLoading] = useState(false);
    const [recent, setRecent] = useState(readHistory);

    useEffect(() => {
        const trimmed = query.trim();
        if (!trimmed) {
            setResults([]);
            setLoading(false);
            return;
        }
        const timer = setTimeout(async () => {
            setLoading(true);
            try {
                const data = await apiFetch(`/users/search?q=${encodeURIComponent(trimmed)}`);
                setResults(Array.isArray(data) ? data : []);
            } catch {
                setResults([]);
            } finally {
                setLoading(false);
            }
        }, 280);
        return () => clearTimeout(timer);
    }, [query]);

    const openProfile = (person) => {
        const next = [person, ...recent.filter((r) => r.id !== person.id)].slice(0, 8);
        setRecent(next);
        localStorage.setItem('searchHistory', JSON.stringify(next));
        onClose?.();
        navigate(`/profile/${person.id}`);
    };

    const removeRecent = (e, id) => {
        e.stopPropagation();
        const next = recent.filter((r) => r.id !== id);
        setRecent(next);
        localStorage.setItem('searchHistory', JSON.stringify(next));
    };

    const clearAll = () => {
        setRecent([]);
        localStorage.removeItem('searchHistory');
    };

    const list = query.trim() ? results : recent;

    return (
        <Modal open onClose={onClose} title="Search Samvaad" subtitle="Find people by name or username" maxWidth="max-w-md">
            <div className="relative">
                <FiSearch className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                    autoFocus
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Search creators, friends..."
                    className="w-full pl-10 pr-9 py-2.5 rounded-2xl bg-subtle text-ink placeholder:text-muted text-sm border border-transparent focus:border-accent focus:bg-surface outline-none transition"
                />
                {query && (
                    <button
                        type="button"
                        onClick={() => setQuery('')}
                        aria-label="Clear search"
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-full text-muted hover:text-ink"
                    >
                        <FiX className="w-4 h-4" />
                    </button>
                )}
            </div>

            <div className="mt-4">
                {!query.trim() && recent.length > 0 && (
                    <div className="flex items-center justify-between mb-2">
                        <span className="text-xs font-semibold text-muted uppercase tracking-wider inline-flex items-center gap-1.5">
                            <FiClock className="w-3.5 h-3.5" /> Recent
                        </span>
                        <button type="button" onClick={clearAll} className="text-xs font-semibold text-accent hover:underline">
                            Clear all
                        </button>
                    </div>
                )}

                {loading ? (
                    <Spinner size="sm" label="Searching..." />
                ) : list.length === 0 ? (
                    <p className="text-sm text-muted text-center py-8">
                        {query.trim() ? `No users found matching "${query.trim()}".` : 'Start typing to discover people on Samvaad.'}
                    </p>
                ) : (
                    <div className="space-y-1.5 max-h-[55vh] overflow-y-auto pr-1">
                        {list.map((person) => (
                            <div
                                key={person.id}
                                role="button"
                                tabIndex={0}
                                onClick={() => openProfile(person)}
                                onKeyDown={(e) => e.key === 'Enter' && openProfile(person)}
                                className="flex items-center gap-3 p-2.5 rounded-2xl hover:bg-subtle transition"
                            >
                                <Avatar src={person.profilePic} name={person.fullname || person.username} size="md" />
                                <div className="min-w-0 flex-1">
                                    <p className="text-sm font-semibold text-ink truncate">@{person.username}</p>
                                    <p className="text-xs text-muted truncate">{person.fullname || 'Samvaad member'}</p>
                                </div>
                                {query.trim() ? (
                                    <FollowButton
                                        userId={person.id}
                                        initialFollowing={person.isFollowing}
                                        initialPending={person.followRequestPending}
                                    />
                                ) : (
                                    <button
                                        type="button"
                                        onClick={(e) => removeRecent(e, person.id)}
                                        aria-label="Remove from recent searches"
                                        className="p-1.5 rounded-full text-muted hover:text-ink hover:bg-surface"
                                    >
                                        <FiX className="w-4 h-4" />
                                    </button>
                                )}
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </Modal>
    );
}

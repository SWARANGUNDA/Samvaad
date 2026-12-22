import { useState, useEffect, useCallback } from 'react';
import { FiUsers, FiSearch, FiMic } from 'react-icons/fi';
import { apiFetch, formatRelativeTime } from '../config/api';
import { useSocketEvent } from '../context/SocketContext';
import Avatar from './ui/Avatar';
import { Spinner } from './ui/Feedback';

export default function ChatList({ selectedChat, onSelectChat, onOpenNewGroup, initialConversationId }) {
    const [chats, setChats] = useState([]);
    const [presenceMap, setPresenceMap] = useState({}); // userId -> boolean (live override from socket events)
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [filter, setFilter] = useState('');
    const [tab, setTab] = useState('all'); // 'all' | 'unread' | 'online'
    const [autoSelected, setAutoSelected] = useState(false);

    const fetchChats = useCallback(async (silent = false) => {
        if (!silent) setLoading(true);
        setError('');
        try {
            const data = await apiFetch('/chat/list');
            const list = Array.isArray(data) ? data : [];
            setChats(list);
            if (!autoSelected && initialConversationId) {
                const match = list.find((c) => Number(c.conversationId) === Number(initialConversationId));
                if (match) {
                    setAutoSelected(true);
                    onSelectChat?.(match);
                }
            }
        } catch (err) {
            if (!silent) setError(err.message || 'Could not load conversations');
        } finally {
            if (!silent) setLoading(false);
        }
    }, [autoSelected, initialConversationId, onSelectChat]);

    useEffect(() => {
        fetchChats(false);
    }, [fetchChats]);

    useEffect(() => {
        const handler = () => fetchChats(true);
        window.addEventListener('samvaad:chat-refresh', handler);
        return () => window.removeEventListener('samvaad:chat-refresh', handler);
    }, [fetchChats]);

    useSocketEvent('message:new', () => fetchChats(true));
    useSocketEvent('group:updated', () => fetchChats(true));
    useSocketEvent('presence:update', ({ userId, status }) => {
        if (!userId) return;
        setPresenceMap((prev) => ({ ...prev, [Number(userId)]: status === 'online' }));
    });

    const isPeerOnline = (chat) => {
        if (chat.type === 'group' || !chat.user?.id) return false;
        const id = Number(chat.user.id);
        if (Object.prototype.hasOwnProperty.call(presenceMap, id)) return presenceMap[id];
        return Boolean(chat.user.isOnline);
    };

    const onlineCount = chats.filter((c) => isPeerOnline(c)).length;
    const unreadTotal = chats.filter((c) => (c.unreadCount || 0) > 0).length;

    const filtered = chats.filter((chat) => {
        const name = chat.type === 'group'
            ? chat.groupName
            : `${chat.user?.username || ''} ${chat.user?.fullname || ''}`;
        if (!(name || '').toLowerCase().includes(filter.trim().toLowerCase())) return false;
        if (tab === 'unread') return (chat.unreadCount || 0) > 0;
        if (tab === 'online') return isPeerOnline(chat);
        return true;
    });

    return (
        <div className="flex flex-col h-full bg-surface border-r border-line">
            <div className="px-4 pt-4 pb-3 border-b border-line/70 space-y-3 shrink-0">
                <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                        <h1 className="font-display text-xl font-bold tracking-tight">Rooms</h1>
                        {onlineCount > 0 && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-teal-soft text-teal text-[10px] font-extrabold">
                                <span className="w-1.5 h-1.5 rounded-full bg-success animate-pulse" />
                                {onlineCount} online
                            </span>
                        )}
                    </div>
                    <button
                        type="button"
                        onClick={onOpenNewGroup}
                        aria-label="Create group chat"
                        title="New group chat"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-accent-soft text-accent text-xs font-semibold hover:opacity-90 transition shrink-0"
                    >
                        <FiUsers className="w-3.5 h-3.5" /> New group
                    </button>
                </div>

                <div className="relative">
                    <FiSearch className="w-4 h-4 text-muted absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                        type="text"
                        value={filter}
                        onChange={(e) => setFilter(e.target.value)}
                        placeholder="Search chats..."
                        className="w-full pl-9 pr-3 py-2 rounded-xl bg-subtle text-ink placeholder:text-muted text-sm outline-none focus:ring-2 focus:ring-accent"
                    />
                </div>

                <div className="flex items-center gap-1.5">
                    {[
                        ['all', 'All'],
                        ['unread', unreadTotal > 0 ? `Unread (${unreadTotal})` : 'Unread'],
                        ['online', onlineCount > 0 ? `Online (${onlineCount})` : 'Online']
                    ].map(([key, label]) => (
                        <button
                            key={key}
                            type="button"
                            onClick={() => setTab(key)}
                            className={`px-3 py-1 rounded-full text-[11px] font-bold transition ${
                                tab === key
                                    ? 'bg-ink text-canvas'
                                    : 'bg-subtle text-muted hover:text-ink'
                            }`}
                        >
                            {label}
                        </button>
                    ))}
                </div>
            </div>

            <div className="flex-1 overflow-y-auto p-2 space-y-1">
                {loading ? (
                    <Spinner size="sm" label="Loading chats..." />
                ) : error ? (
                    <div className="p-4 text-center space-y-2">
                        <p className="text-xs text-danger">{error}</p>
                        <button type="button" onClick={() => fetchChats(false)} className="text-xs font-semibold text-accent hover:underline">
                            Retry
                        </button>
                    </div>
                ) : filtered.length === 0 ? (
                    <p className="text-sm text-muted text-center py-10 px-4">
                        {tab === 'online'
                            ? 'Nobody is online right now.'
                            : tab === 'unread'
                                ? 'All caught up!'
                                : filter
                                    ? 'No matching conversations.'
                                    : 'Follow people or start a group chat to begin messaging!'}
                    </p>
                ) : (
                    filtered.map((chat) => {
                        const isGroup = chat.type === 'group';
                        const title = isGroup ? chat.groupName : (chat.user?.fullname || chat.user?.username);
                        const pic = isGroup ? chat.groupIcon : chat.user?.profilePic;
                        const isOnline = isPeerOnline(chat);
                        const isSelected = selectedChat && (
                            (chat.conversationId && Number(chat.conversationId) === Number(selectedChat.conversationId)) ||
                            (!isGroup && !selectedChat.conversationId && chat.user?.id === selectedChat.user?.id)
                        );
                        const key = isGroup ? `g-${chat.conversationId}` : `u-${chat.user?.id}`;
                        const isVoicePreview = chat.lastMessage === 'Voice note';

                        return (
                            <button
                                key={key}
                                type="button"
                                onClick={() => onSelectChat({ ...chat, user: chat.user ? { ...chat.user, isOnline } : chat.user })}
                                className={`w-full flex items-center gap-3 p-2.5 rounded-2xl text-left transition ${
                                    isSelected ? 'bg-accent-soft' : 'hover:bg-subtle'
                                }`}
                            >
                                <Avatar src={pic} name={title} size="md" online={isOnline} />
                                <div className="min-w-0 flex-1">
                                    <div className="flex items-center justify-between gap-2">
                                        <p className={`text-sm truncate ${chat.unreadCount > 0 ? 'font-bold text-ink' : 'font-semibold text-ink'}`}>
                                            {title}
                                        </p>
                                        {chat.lastMessageAt && (
                                            <span className="text-[10px] text-muted shrink-0">
                                                {formatRelativeTime(chat.lastMessageAt)}
                                            </span>
                                        )}
                                    </div>
                                    <div className="flex items-center justify-between gap-2 mt-0.5">
                                        <p className={`text-xs truncate inline-flex items-center gap-1 ${chat.unreadCount > 0 ? 'font-semibold text-ink' : 'text-muted'}`}>
                                            {isVoicePreview && <FiMic className="w-3 h-3 text-accent shrink-0" />}
                                            <span className="truncate">
                                                {chat.lastMessage || (isGroup ? `${chat.memberCount || 0} members` : (isOnline ? 'Online · Say hi!' : 'Start a conversation'))}
                                            </span>
                                        </p>
                                        {chat.unreadCount > 0 && (
                                            <span className="min-w-[18px] h-[18px] px-1.5 rounded-full bg-accent-fill text-white text-[10px] font-bold flex items-center justify-center shrink-0">
                                                {chat.unreadCount > 9 ? '9+' : chat.unreadCount}
                                            </span>
                                        )}
                                    </div>
                                </div>
                            </button>
                        );
                    })
                )}
            </div>
        </div>
    );
}

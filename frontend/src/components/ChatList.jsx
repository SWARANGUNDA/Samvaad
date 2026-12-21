import { useState, useEffect, useCallback } from 'react';
import { FiUsers, FiSearch } from 'react-icons/fi';
import { apiFetch, formatRelativeTime } from '../config/api';
import { useSocket, useSocketEvent } from '../context/SocketContext';
import Avatar from './ui/Avatar';
import { Spinner } from './ui/Feedback';

export default function ChatList({ selectedChat, onSelectChat, onOpenNewGroup, initialConversationId }) {
    const { onlineUsers } = useSocket() || {};
    const [chats, setChats] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [filter, setFilter] = useState('');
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

    const filtered = chats.filter((chat) => {
        const name = chat.type === 'group'
            ? chat.groupName
            : `${chat.user?.username || ''} ${chat.user?.fullname || ''}`;
        return (name || '').toLowerCase().includes(filter.trim().toLowerCase());
    });

    return (
        <div className="flex flex-col h-full bg-surface border-r border-line">
            <div className="px-4 pt-4 pb-3 border-b border-line/70 space-y-3 shrink-0">
                <div className="flex items-center justify-between">
                    <h1 className="font-display text-xl font-bold tracking-tight">Messages</h1>
                    <button
                        type="button"
                        onClick={onOpenNewGroup}
                        aria-label="Create group chat"
                        title="New group chat"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-accent-soft text-accent text-xs font-semibold hover:opacity-90 transition"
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
                        {filter ? 'No matching conversations.' : 'Follow people or start a group chat to begin messaging!'}
                    </p>
                ) : (
                    filtered.map((chat) => {
                        const isGroup = chat.type === 'group';
                        const title = isGroup ? chat.groupName : (chat.user?.fullname || chat.user?.username);
                        const pic = isGroup ? chat.groupIcon : chat.user?.profilePic;
                        const isOnline = !isGroup && (chat.user?.isOnline || onlineUsers?.has(Number(chat.user?.id)));
                        const isSelected = selectedChat && (
                            (chat.conversationId && Number(chat.conversationId) === Number(selectedChat.conversationId)) ||
                            (!isGroup && !selectedChat.conversationId && chat.user?.id === selectedChat.user?.id)
                        );
                        const key = isGroup ? `g-${chat.conversationId}` : `u-${chat.user?.id}`;

                        return (
                            <button
                                key={key}
                                type="button"
                                onClick={() => onSelectChat(chat)}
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
                                        <p className={`text-xs truncate ${chat.unreadCount > 0 ? 'font-semibold text-ink' : 'text-muted'}`}>
                                            {chat.lastMessage || (isGroup ? `${chat.memberCount || 0} members` : 'Start a conversation')}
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

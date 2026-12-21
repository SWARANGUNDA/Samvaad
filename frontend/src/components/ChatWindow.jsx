import { useState, useEffect, useRef, useCallback } from 'react';
import { Link } from 'react-router-dom';
import EmojiPicker from 'emoji-picker-react';
import {
    FiArrowLeft,
    FiSend,
    FiSmile,
    FiPaperclip,
    FiInfo,
    FiCheck,
    FiCheckCircle,
    FiUsers,
    FiCpu,
    FiX
} from 'react-icons/fi';
import { apiFetch, getMediaUrl } from '../config/api';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';
import { useSocket, useSocketEvent } from '../context/SocketContext';
import Avatar from './ui/Avatar';
import SharedPostPreview from './SharedPostPreview';
import GroupInfoDrawer from './GroupInfoDrawer';
import { Spinner } from './ui/Feedback';

export default function ChatWindow({ chat, onBack, onConversationCreated, onLeftGroup }) {
    const { user } = useAuth();
    const { isDark } = useTheme();
    const toast = useToast();
    const { socket, onlineUsers, refreshCounts } = useSocket() || {};

    const [messages, setMessages] = useState([]);
    const [loading, setLoading] = useState(false);
    const [text, setText] = useState('');
    const [sending, setSending] = useState(false);
    const [uploading, setUploading] = useState(false);
    const [showEmoji, setShowEmoji] = useState(false);
    const [showGroupInfo, setShowGroupInfo] = useState(false);
    const [typingUsers, setTypingUsers] = useState([]);
    const [chatSummary, setChatSummary] = useState('');
    const [summarizing, setSummarizing] = useState(false);

    const endRef = useRef(null);
    const fileRef = useRef(null);
    const typingStopRef = useRef(null);
    const lastTypingEmitRef = useRef(0);

    const isGroup = chat?.type === 'group';
    const convId = chat?.conversationId;
    const peer = !isGroup ? chat?.user : null;
    const title = isGroup ? chat?.groupName : (peer?.fullname || peer?.username);
    const pic = isGroup ? chat?.groupIcon : peer?.profilePic;
    const isOnline = !isGroup && (peer?.isOnline || onlineUsers?.has(Number(peer?.id)));

    const scrollToBottom = useCallback(() => {
        endRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, []);

    // Reset drawer & typing state when switching chats
    useEffect(() => {
        setShowGroupInfo(false);
        setShowEmoji(false);
        setTypingUsers([]);
        setChatSummary('');
    }, [convId, peer?.id]);

    // Fetch messages and mark read
    useEffect(() => {
        if (!convId) {
            setMessages([]);
            setLoading(false);
            return;
        }
        let active = true;
        setLoading(true);
        apiFetch(`/messages/conversations/${convId}/messages?limit=80`)
            .then((data) => {
                if (active) setMessages(Array.isArray(data) ? data : []);
            })
            .catch((err) => {
                if (active) toast.error(err.message || 'Could not load messages');
            })
            .finally(() => {
                if (active) setLoading(false);
            });

        apiFetch(`/messages/conversations/${convId}/mark-read`, { method: 'PUT' })
            .then(() => {
                refreshCounts?.();
                window.dispatchEvent(new CustomEvent('samvaad:chat-refresh'));
            })
            .catch(() => {});

        return () => { active = false; };
    }, [convId, refreshCounts, toast]);

    // Join conversation room
    useEffect(() => {
        if (!socket || !convId) return;
        socket.emit('conversation:join', convId);
        return () => socket.emit('conversation:leave', convId);
    }, [socket, convId]);

    // Scroll down on new messages
    useEffect(() => {
        scrollToBottom();
    }, [messages.length, scrollToBottom]);

    // Cleanup typing timer on unmount
    useEffect(() => {
        return () => {
            if (typingStopRef.current) clearTimeout(typingStopRef.current);
        };
    }, []);

    // Live events (safe listener wrapper — never clobbers ChatList!)
    useSocketEvent('message:new', (incoming) => {
        if (!incoming) return;
        const matchesActive = convId && Number(incoming.conversationId) === Number(convId);
        if (!matchesActive) return;

        setMessages((prev) => (prev.some((m) => m.id === incoming.id) ? prev : [...prev, incoming]));

        if (incoming.senderId !== user?.id) {
            if (!isGroup && socket) {
                socket.emit('message:read', {
                    messageId: incoming.id,
                    conversationId: incoming.conversationId,
                    senderId: incoming.senderId
                });
            } else {
                apiFetch(`/messages/conversations/${convId}/mark-read`, { method: 'PUT' }).catch(() => {});
            }
            window.dispatchEvent(new CustomEvent('samvaad:chat-refresh'));
        }
    });

    useSocketEvent('message:read', (data) => {
        if (Number(data.conversationId) !== Number(convId)) return;
        setMessages((prev) =>
            prev.map((m) => (m.id === data.messageId ? { ...m, status: 'read', readAt: data.readAt } : m))
        );
    });

    useSocketEvent('typing:start', (data) => {
        if (Number(data.conversationId) !== Number(convId) || data.userId === user?.id) return;
        setTypingUsers((prev) => (prev.includes(data.username || 'Someone') ? prev : [...prev, data.username || 'Someone']));
    });

    useSocketEvent('typing:stop', (data) => {
        if (Number(data.conversationId) !== Number(convId)) return;
        setTypingUsers((prev) => prev.filter((name) => name !== (data.username || 'Someone') && prev.length > 1));
    });

    const emitTyping = () => {
        if (!socket || !convId) return;
        const now = Date.now();
        if (now - lastTypingEmitRef.current > 1500) {
            socket.emit('typing:start', { conversationId: convId });
            lastTypingEmitRef.current = now;
        }
        if (typingStopRef.current) clearTimeout(typingStopRef.current);
        typingStopRef.current = setTimeout(() => {
            socket.emit('typing:stop', { conversationId: convId });
        }, 2000);
    };

    const sendPayload = async (payload) => {
        setSending(true);
        try {
            // Use REST when creating a brand-new conversation or when socket isn't connected
            if (socket?.connected && convId) {
                await new Promise((resolve, reject) => {
                    socket.emit('message:new', {
                        conversationId: convId,
                        receiverId: peer?.id,
                        ...payload
                    }, (ack) => {
                        if (ack?.error) reject(new Error(ack.error));
                        else resolve(ack?.data);
                    });
                });
            } else {
                let targetConvId = convId;
                if (!targetConvId && peer?.id) {
                    const created = await apiFetch('/messages/conversations', {
                        method: 'POST',
                        body: { targetUserId: peer.id }
                    });
                    targetConvId = created.conversationId;
                    onConversationCreated?.(targetConvId);
                }
                const saved = await apiFetch(`/messages/conversations/${targetConvId}/messages`, {
                    method: 'POST',
                    body: payload
                });
                setMessages((prev) => (prev.some((m) => m.id === saved.id) ? prev : [...prev, saved]));
            }
            window.dispatchEvent(new CustomEvent('samvaad:chat-refresh'));
        } catch (err) {
            toast.error(err.message || 'Message failed to send');
        } finally {
            setSending(false);
        }
    };

    const handleSend = async (e) => {
        e.preventDefault();
        const trimmed = text.trim();
        if (!trimmed || sending) return;
        setText('');
        setShowEmoji(false);
        if (socket && convId) socket.emit('typing:stop', { conversationId: convId });
        await sendPayload({ text: trimmed });
    };

    const handleFileUpload = async (file) => {
        if (!file) return;
        setUploading(true);
        try {
            const fd = new FormData();
            fd.append('file', file);
            const res = await apiFetch('/chat/upload', { method: 'POST', body: fd });
            const mediaType = res.type?.startsWith('video') ? 'video' : res.type?.startsWith('image') ? 'image' : 'file';
            await sendPayload({ mediaUrl: res.url, mediaType });
        } catch (err) {
            toast.error(err.message || 'Attachment upload failed');
        } finally {
            setUploading(false);
        }
    };

    if (!chat) {
        return (
            <div className="hidden md:flex flex-1 flex-col items-center justify-center p-10 text-center bg-canvas/50">
                <div className="w-16 h-16 rounded-3xl bg-accent-soft text-accent flex items-center justify-center mb-4">
                    <FiUsers className="w-8 h-8" />
                </div>
                <h2 className="font-display text-xl font-bold text-ink">Your Samvaad Inbox</h2>
                <p className="mt-1.5 text-sm text-muted max-w-sm">
                    Select a conversation on the left or create a group chat to start messaging in real time.
                </p>
            </div>
        );
    }

    return (
        <div className="flex flex-col h-full bg-canvas/40 relative min-w-0">
            {/* Header */}
            <header className="h-16 px-4 bg-surface border-b border-line flex items-center gap-3 shrink-0">
                <button
                    type="button"
                    onClick={onBack}
                    aria-label="Back to chats"
                    className="md:hidden w-9 h-9 rounded-full flex items-center justify-center text-ink hover:bg-subtle"
                >
                    <FiArrowLeft className="w-5 h-5" />
                </button>

                {isGroup ? (
                    <button
                        type="button"
                        onClick={() => setShowGroupInfo(true)}
                        className="flex items-center gap-3 min-w-0 flex-1 text-left"
                    >
                        <Avatar src={pic} name={title} size="sm" />
                        <div className="min-w-0">
                            <p className="text-sm font-bold text-ink truncate">{title}</p>
                            <p className="text-xs text-muted truncate">
                                {typingUsers.length > 0 ? `${typingUsers.join(', ')} typing...` : `${chat.memberCount || ''} members`}
                            </p>
                        </div>
                    </button>
                ) : (
                    <Link to={`/profile/${peer?.id}`} className="flex items-center gap-3 min-w-0 flex-1">
                        <Avatar src={pic} name={title} size="sm" online={isOnline} />
                        <div className="min-w-0">
                            <p className="text-sm font-bold text-ink truncate">{title}</p>
                            <p className="text-xs text-muted truncate">
                                {typingUsers.length > 0 ? 'Typing...' : (isOnline ? 'Online now' : `@${peer?.username}`)}
                            </p>
                        </div>
                    </Link>
                )}

                {convId && messages.length > 0 && (
                    <button
                        type="button"
                        disabled={summarizing}
                        onClick={async () => {
                            setSummarizing(true);
                            try {
                                const res = await apiFetch('/chatbot/summarize-conversation', {
                                    method: 'POST',
                                    body: { conversationId: convId }
                                });
                                setChatSummary(res.summary || '');
                            } catch (err) {
                                toast.error(err.message || 'Could not summarize chat');
                            } finally {
                                setSummarizing(false);
                            }
                        }}
                        title="Bittu AI Catch Me Up"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-plum-soft text-plum text-xs font-extrabold hover:opacity-85 transition shrink-0"
                    >
                        <FiCpu className="w-3.5 h-3.5" />
                        <span className="hidden sm:inline">{summarizing ? 'Summarizing...' : 'Catch Me Up'}</span>
                    </button>
                )}

                {isGroup && (
                    <button
                        type="button"
                        onClick={() => setShowGroupInfo(true)}
                        aria-label="Group info"
                        className="w-9 h-9 rounded-full flex items-center justify-center text-muted hover:text-ink hover:bg-subtle transition"
                    >
                        <FiInfo className="w-5 h-5" />
                    </button>
                )}
            </header>

            {/* Bittu AI Catch-Me-Up Summary */}
            {chatSummary && (
                <div className="mx-4 mt-3 rounded-2xl bg-plum-soft border border-plum/30 p-3.5 text-xs text-ink space-y-1 shrink-0">
                    <div className="flex items-center justify-between">
                        <span className="font-extrabold uppercase tracking-wider text-plum inline-flex items-center gap-1">
                            <FiCpu className="w-3.5 h-3.5" /> Bittu Catch-Me-Up
                        </span>
                        <button type="button" onClick={() => setChatSummary('')} aria-label="Dismiss summary" className="text-muted hover:text-ink">
                            <FiX className="w-3.5 h-3.5" />
                        </button>
                    </div>
                    <p className="whitespace-pre-wrap leading-relaxed">{chatSummary}</p>
                </div>
            )}

            {/* Messages Thread */}
            <div className="flex-1 overflow-y-auto px-4 py-5 space-y-3">
                {loading ? (
                    <Spinner size="sm" label="Loading messages..." />
                ) : messages.length === 0 ? (
                    <div className="text-center py-12 space-y-4">
                        <p className="font-display text-lg font-bold text-ink">Start the dialogue</p>
                        <p className="text-xs text-muted">Break the ice with a quick spark:</p>
                        <div className="flex flex-wrap justify-center gap-2 max-w-sm mx-auto">
                            {['Hey! What are you building?', 'Loved your latest drop!', 'Got 5 mins to catch up?'].map((starter) => (
                                <button
                                    key={starter}
                                    type="button"
                                    onClick={() => sendPayload({ text: starter })}
                                    className="px-3.5 py-2 rounded-full bg-surface border-2 border-line hover:border-accent hover:text-accent text-xs font-bold text-ink transition"
                                >
                                    {starter}
                                </button>
                            ))}
                        </div>
                    </div>
                ) : (
                    messages.map((msg) => {
                        const isMine = msg.senderId === user?.id;
                        const mediaUrl = getMediaUrl(msg.mediaUrl);
                        return (
                            <div
                                key={msg.id}
                                className={`flex items-end gap-2 ${isMine ? 'justify-end' : 'justify-start'}`}
                            >
                                {!isMine && isGroup && (
                                    <Avatar src={msg.Sender?.profilePic} name={msg.Sender?.username} size="xs" />
                                )}

                                <div className={`max-w-[78%] sm:max-w-[65%] space-y-1.5 ${isMine ? 'items-end flex flex-col' : ''}`}>
                                    {!isMine && isGroup && msg.Sender?.username && (
                                        <span className="text-[11px] font-semibold text-muted ml-1">
                                            @{msg.Sender.username}
                                        </span>
                                    )}

                                    {msg.SharedPost && <SharedPostPreview post={msg.SharedPost} />}

                                    {mediaUrl && (
                                        <div className="rounded-2xl overflow-hidden border border-line bg-black/90 max-w-xs">
                                            {msg.mediaType === 'video' ? (
                                                <video src={mediaUrl} controls className="max-h-64 w-full object-contain" />
                                            ) : (
                                                <img src={mediaUrl} alt="Attachment" className="max-h-64 w-full object-cover" />
                                            )}
                                        </div>
                                    )}

                                    {msg.text && (
                                        <div
                                            className={`px-4 py-2.5 rounded-2xl text-sm font-medium leading-relaxed break-words ${
                                                isMine
                                                    ? 'bg-gradient-to-br from-[#d93e1b] to-[#ea580c] text-white rounded-br-sm sticker-shadow'
                                                    : 'bg-surface border-2 border-line text-ink rounded-bl-sm'
                                            }`}
                                        >
                                            {msg.text}
                                        </div>
                                    )}

                                    <div className="flex items-center gap-1 text-[10px] text-muted px-1">
                                        <span>
                                            {new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                        </span>
                                        {isMine && !isGroup && (
                                            msg.status === 'read'
                                                ? <FiCheckCircle className="w-3 h-3 text-accent" title="Read" />
                                                : <FiCheck className="w-3 h-3" title="Sent" />
                                        )}
                                    </div>
                                </div>
                            </div>
                        );
                    })
                )}
                <div ref={endRef} />
            </div>

            {/* Emoji Picker Popover */}
            {showEmoji && (
                <div className="absolute bottom-20 left-4 z-30 pop-shadow rounded-2xl overflow-hidden border border-line">
                    <EmojiPicker
                        theme={isDark ? 'dark' : 'light'}
                        onEmojiClick={(emojiData) => setText((prev) => prev + emojiData.emoji)}
                        height={350}
                        width={300}
                    />
                </div>
            )}

            {/* Composer */}
            <form onSubmit={handleSend} className="px-3 sm:px-4 py-3 bg-surface border-t border-line flex items-center gap-2 shrink-0">
                <button
                    type="button"
                    onClick={() => setShowEmoji((v) => !v)}
                    aria-label="Emoji picker"
                    className="w-9 h-9 rounded-full flex items-center justify-center text-muted hover:text-ink hover:bg-subtle transition shrink-0"
                >
                    <FiSmile className="w-5 h-5" />
                </button>

                <button
                    type="button"
                    disabled={uploading}
                    onClick={() => fileRef.current?.click()}
                    aria-label="Attach media"
                    className="w-9 h-9 rounded-full flex items-center justify-center text-muted hover:text-ink hover:bg-subtle transition shrink-0"
                >
                    {uploading ? (
                        <span className="w-4 h-4 rounded-full border-2 border-accent border-t-transparent animate-spin" />
                    ) : (
                        <FiPaperclip className="w-5 h-5" />
                    )}
                </button>
                <input
                    ref={fileRef}
                    type="file"
                    accept="image/*,video/*,audio/*"
                    className="hidden"
                    onChange={(e) => {
                        handleFileUpload(e.target.files?.[0]);
                        e.target.value = '';
                    }}
                />

                <input
                    type="text"
                    value={text}
                    onChange={(e) => {
                        setText(e.target.value);
                        emitTyping();
                    }}
                    placeholder="Write a message..."
                    maxLength={5000}
                    className="flex-1 min-w-0 px-4 py-2.5 rounded-2xl bg-subtle text-ink placeholder:text-muted text-sm outline-none focus:ring-2 focus:ring-accent"
                />

                <button
                    type="submit"
                    disabled={!text.trim() || sending}
                    aria-label="Send message"
                    className="w-10 h-10 rounded-full bg-accent-fill text-white flex items-center justify-center hover:bg-accent-fill-hover disabled:opacity-45 transition shrink-0 active:scale-95"
                >
                    <FiSend className="w-4 h-4" />
                </button>
            </form>

            {showGroupInfo && isGroup && (
                <GroupInfoDrawer
                    conversationId={convId}
                    onClose={() => setShowGroupInfo(false)}
                    onChanged={() => window.dispatchEvent(new CustomEvent('samvaad:chat-refresh'))}
                    onLeftOrDeleted={() => {
                        window.dispatchEvent(new CustomEvent('samvaad:chat-refresh'));
                        onLeftGroup?.();
                    }}
                />
            )}
        </div>
    );
}

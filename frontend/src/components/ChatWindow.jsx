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
    FiUsers,
    FiCpu,
    FiX,
    FiMic,
    FiCornerUpLeft,
    FiFile,
    FiPhone,
    FiVideo
} from 'react-icons/fi';
import { apiFetch, getMediaUrl } from '../config/api';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';
import { useSocket, useSocketEvent } from '../context/SocketContext';
import { useCall } from '../context/CallContext';
import Avatar from './ui/Avatar';
import SharedPostPreview from './SharedPostPreview';
import GroupInfoDrawer from './GroupInfoDrawer';
import VoiceNotePlayer from './VoiceNotePlayer';
import VoiceRecorderBar from './VoiceRecorderBar';
import { Spinner } from './ui/Feedback';

const AUDIO_EXT_RE = /\.(mp3|wav|m4a|ogg|aac|webm)(\?|#|$)/i;

function getAttachmentMeta(msg) {
    const list = Array.isArray(msg?.attachments) ? msg.attachments : [];
    const voice = list.find((a) => a && a.type === 'voice') || null;
    const reply = list.find((a) => a && a.type === 'reply') || null;
    const call = list.find((a) => a && a.type === 'call') || null;
    return { voice, reply, call };
}

function fmtCallDuration(sec) {
    if (!sec) return '';
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${String(s).padStart(2, '0')}`;
}

function ReadTicks({ status }) {
    if (status === 'read') {
        return (
            <span className="inline-flex items-center -space-x-1.5 text-teal" title="Read">
                <FiCheck className="w-3.5 h-3.5 stroke-[2.5]" />
                <FiCheck className="w-3.5 h-3.5 stroke-[2.5]" />
            </span>
        );
    }
    return <FiCheck className="w-3.5 h-3.5 text-muted" title="Sent" />;
}

export default function ChatWindow({ chat, onBack, onConversationCreated, onLeftGroup }) {
    const { user } = useAuth();
    const { isDark } = useTheme();
    const toast = useToast();
    const { socket, refreshCounts } = useSocket() || {};
    const call = useCall();

    const [messages, setMessages] = useState([]);
    const [loading, setLoading] = useState(false);
    const [text, setText] = useState('');
    const [sending, setSending] = useState(false);
    const [uploading, setUploading] = useState(false);
    const [recording, setRecording] = useState(false);
    const [showEmoji, setShowEmoji] = useState(false);
    const [showGroupInfo, setShowGroupInfo] = useState(false);
    const [typingUsers, setTypingUsers] = useState([]); // [{ userId, username, expiresAt }]
    const [replyTarget, setReplyTarget] = useState(null);
    const [highlightId, setHighlightId] = useState(null);
    const [livePresence, setLivePresence] = useState({}); // userId -> boolean
    const [chatSummary, setChatSummary] = useState('');
    const [summarizing, setSummarizing] = useState(false);

    const endRef = useRef(null);
    const fileRef = useRef(null);
    const inputRef = useRef(null);
    const msgRefs = useRef(new Map());
    const typingStopRef = useRef(null);
    const lastTypingEmitRef = useRef(0);

    const isGroup = chat?.type === 'group';
    const convId = chat?.conversationId;
    const peer = !isGroup ? chat?.user : null;
    const title = isGroup ? chat?.groupName : (peer?.fullname || peer?.username);
    const pic = isGroup ? chat?.groupIcon : peer?.profilePic;
    const peerId = Number(peer?.id);
    const isOnline = !isGroup && Boolean(
        peer?.id && Object.prototype.hasOwnProperty.call(livePresence, peerId)
            ? livePresence[peerId]
            : peer?.isOnline
    );

    const scrollToBottom = useCallback(() => {
        endRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, []);

    // Fetch messages and mark read
    useEffect(() => {
        if (!convId) {
            return undefined;
        }
        let active = true;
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

    // Track chat switches cleanly without cascading synchronous setState warnings
    const prevKeyRef = useRef(`${convId || ''}-${peer?.id || ''}`);
    useEffect(() => {
        const key = `${convId || ''}-${peer?.id || ''}`;
        if (prevKeyRef.current === key) return;
        prevKeyRef.current = key;
        const id = requestAnimationFrame(() => {
            setShowGroupInfo(false);
            setShowEmoji(false);
            setTypingUsers([]);
            setReplyTarget(null);
            setRecording(false);
            setChatSummary('');
            if (!convId) {
                setMessages([]);
                setLoading(false);
            } else {
                setLoading(true);
            }
        });
        return () => cancelAnimationFrame(id);
    }, [convId, peer?.id]);

    // Join conversation room
    useEffect(() => {
        if (!socket || !convId) return;
        socket.emit('conversation:join', convId);
        return () => socket.emit('conversation:leave', convId);
    }, [socket, convId]);

    // Scroll down on new messages or when typing bubble appears
    useEffect(() => {
        scrollToBottom();
    }, [messages.length, typingUsers.length, scrollToBottom]);

    // Sweep stale typing indicators (in case peer disconnects mid-typing)
    useEffect(() => {
        if (typingUsers.length === 0) return;
        const interval = setInterval(() => {
            const now = Date.now();
            setTypingUsers((prev) => prev.filter((u) => u.expiresAt > now));
        }, 1200);
        return () => clearInterval(interval);
    }, [typingUsers.length]);

    // Cleanup typing timer on unmount
    useEffect(() => {
        return () => {
            if (typingStopRef.current) clearTimeout(typingStopRef.current);
        };
    }, []);

    // Live socket events
    useSocketEvent('presence:update', ({ userId, status }) => {
        if (!userId) return;
        setLivePresence((prev) => ({ ...prev, [Number(userId)]: status === 'online' }));
    });

    useSocketEvent('message:new', (incoming) => {
        if (!incoming) return;
        if (!convId || Number(incoming.conversationId) !== Number(convId)) return;

        setMessages((prev) => (prev.some((m) => m.id === incoming.id) ? prev : [...prev, incoming]));
        // Clear sender from typing list the moment their message lands
        setTypingUsers((prev) => prev.filter((u) => Number(u.userId) !== Number(incoming.senderId)));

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

    useSocketEvent('conversation:read', (data) => {
        if (Number(data.conversationId) !== Number(convId) || Number(data.readBy) === Number(user?.id)) return;
        setMessages((prev) =>
            prev.map((m) => (m.senderId === user?.id ? { ...m, status: 'read', readAt: data.readAt } : m))
        );
    });

    useSocketEvent('typing:start', (data) => {
        if (Number(data.conversationId) !== Number(convId) || Number(data.userId) === Number(user?.id)) return;
        const entry = {
            userId: Number(data.userId),
            username: data.username || 'Someone',
            expiresAt: Date.now() + 4500
        };
        setTypingUsers((prev) => {
            const without = prev.filter((u) => u.userId !== entry.userId);
            return [...without, entry];
        });
    });

    useSocketEvent('typing:stop', (data) => {
        if (Number(data.conversationId) !== Number(convId)) return;
        setTypingUsers((prev) => prev.filter((u) => u.userId !== Number(data.userId)));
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
        }, 2200);
    };

    const sendPayload = async (payload) => {
        setSending(true);
        try {
            const enriched = {
                ...payload,
                ...(replyTarget ? { replyToId: replyTarget.id } : {})
            };

            if (socket?.connected && convId) {
                await new Promise((resolve, reject) => {
                    socket.emit('message:new', {
                        conversationId: convId,
                        receiverId: peer?.id,
                        ...enriched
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
                    body: enriched
                });
                setMessages((prev) => (prev.some((m) => m.id === saved.id) ? prev : [...prev, saved]));
            }
            setReplyTarget(null);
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

    const handleFileUpload = async (file, extraMeta = null) => {
        if (!file) return;
        setUploading(true);
        try {
            const fd = new FormData();
            fd.append('file', file);
            const res = await apiFetch('/chat/upload', { method: 'POST', body: fd });
            const isAudio = Boolean(extraMeta?.isVoice) || res.type?.startsWith('audio');
            const mediaType = res.type?.startsWith('video') && !isAudio
                ? 'video'
                : res.type?.startsWith('image')
                    ? 'image'
                    : 'file';

            await sendPayload({
                mediaUrl: res.url,
                mediaType,
                ...(isAudio ? { attachments: [{ type: 'voice', durationSec: extraMeta?.durationSec || 0 }] } : {})
            });
        } catch (err) {
            toast.error(err.message || 'Attachment upload failed');
        } finally {
            setUploading(false);
        }
    };

    const handleVoiceSend = useCallback(async (file, durationSec) => {
        setRecording(false);
        await handleFileUpload(file, { isVoice: true, durationSec });
    }, [convId, peer?.id, replyTarget]); // eslint-disable-line react-hooks/exhaustive-deps

    const jumpToMessage = (messageId) => {
        const el = msgRefs.current.get(Number(messageId));
        if (!el) return;
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        setHighlightId(Number(messageId));
        setTimeout(() => setHighlightId((cur) => (cur === Number(messageId) ? null : cur)), 1600);
    };

    const handlePickReply = (msg) => {
        setReplyTarget(msg);
        inputRef.current?.focus();
    };

    const typingText = typingUsers.length === 1
        ? `${typingUsers[0].username} is typing...`
        : typingUsers.length > 1
            ? `${typingUsers.map((u) => u.username).slice(0, 2).join(', ')} typing...`
            : '';

    if (!chat) {
        return (
            <div className="hidden md:flex flex-1 flex-col items-center justify-center p-10 text-center bg-canvas/50">
                <div className="w-16 h-16 rounded-3xl bg-accent-soft text-accent flex items-center justify-center mb-4">
                    <FiUsers className="w-8 h-8" />
                </div>
                <h2 className="font-display text-xl font-bold text-ink">Your Samvaad Rooms</h2>
                <p className="mt-1.5 text-sm text-muted max-w-sm">
                    Pick a conversation to send instant messages, voice notes, replies, and shared media.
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
                            <p className={`text-xs truncate ${typingText ? 'text-teal font-semibold' : 'text-muted'}`}>
                                {typingText || `${chat.memberCount || ''} members`}
                            </p>
                        </div>
                    </button>
                ) : (
                    <Link to={`/profile/${peer?.id}`} className="flex items-center gap-3 min-w-0 flex-1">
                        <Avatar src={pic} name={title} size="sm" online={isOnline} />
                        <div className="min-w-0">
                            <p className="text-sm font-bold text-ink truncate">{title}</p>
                            <p className={`text-xs truncate ${typingText ? 'text-teal font-semibold' : isOnline ? 'text-success font-semibold' : 'text-muted'}`}>
                                {typingText || (isOnline ? 'Online now' : `@${peer?.username}`)}
                            </p>
                        </div>
                    </Link>
                )}

                {!isGroup && peer && (
                    <div className="flex items-center gap-1 shrink-0">
                        <button
                            type="button"
                            onClick={() => call?.startCall({ targetUser: peer, type: 'audio', conversationId: convId })}
                            title={isOnline ? 'Start audio call' : 'User is offline'}
                            aria-label="Audio call"
                            className={`w-9 h-9 rounded-full flex items-center justify-center transition ${
                                isOnline
                                    ? 'text-teal hover:bg-teal-soft'
                                    : 'text-muted/60 hover:bg-subtle'
                            }`}
                        >
                            <FiPhone className="w-4 h-4" />
                        </button>
                        <button
                            type="button"
                            onClick={() => call?.startCall({ targetUser: peer, type: 'video', conversationId: convId })}
                            title={isOnline ? 'Start video call' : 'User is offline'}
                            aria-label="Video call"
                            className={`w-9 h-9 rounded-full flex items-center justify-center transition ${
                                isOnline
                                    ? 'text-accent hover:bg-accent-soft'
                                    : 'text-muted/60 hover:bg-subtle'
                            }`}
                        >
                            <FiVideo className="w-4 h-4" />
                        </button>
                    </div>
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
                        <p className="text-xs text-muted">Break the ice with a quick spark or record a voice note:</p>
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
                        const { voice, reply, call: callLog } = getAttachmentMeta(msg);
                        const isAudioMsg = Boolean(voice) || (mediaUrl && msg.mediaType === 'file' && AUDIO_EXT_RE.test(mediaUrl));
                        const isHighlighted = highlightId === Number(msg.id);

                        if (callLog) {
                            const isMissed = callLog.status !== 'completed';
                            return (
                                <div key={msg.id} className="flex justify-center my-2">
                                    <div className="inline-flex items-center gap-2.5 px-4 py-2 rounded-full bg-surface border border-line text-xs font-bold shadow-sm">
                                        <span className={`w-7 h-7 rounded-full flex items-center justify-center ${
                                            isMissed ? 'bg-rose-soft text-danger' : 'bg-teal-soft text-teal'
                                        }`}>
                                            {callLog.callType === 'video' ? <FiVideo className="w-3.5 h-3.5" /> : <FiPhone className="w-3.5 h-3.5" />}
                                        </span>
                                        <span className="text-ink">
                                            {isMissed
                                                ? `${callLog.status === 'declined' ? 'Declined' : 'Missed'} ${callLog.callType} call`
                                                : `${callLog.callType === 'video' ? 'Video' : 'Audio'} call · ${fmtCallDuration(callLog.durationSec)}`}
                                        </span>
                                        <span className="text-[10px] text-muted font-normal">
                                            {new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                        </span>
                                        {!isGroup && peer && (
                                            <button
                                                type="button"
                                                onClick={() => call?.startCall({ targetUser: peer, type: callLog.callType, conversationId: convId })}
                                                className="text-accent hover:underline ml-1"
                                            >
                                                Call back
                                            </button>
                                        )}
                                    </div>
                                </div>
                            );
                        }

                        return (
                            <div
                                key={msg.id}
                                ref={(node) => {
                                    if (node) msgRefs.current.set(Number(msg.id), node);
                                    else msgRefs.current.delete(Number(msg.id));
                                }}
                                className={`group flex items-end gap-2 transition-all rounded-2xl ${
                                    isMine ? 'justify-end' : 'justify-start'
                                } ${isHighlighted ? 'ring-2 ring-accent bg-accent-soft/40 p-1' : ''}`}
                            >
                                {!isMine && isGroup && (
                                    <Avatar src={msg.Sender?.profilePic} name={msg.Sender?.username} size="xs" />
                                )}

                                {/* Reply Action on Hover (left side for my messages) */}
                                {isMine && (
                                    <button
                                        type="button"
                                        onClick={() => handlePickReply(msg)}
                                        title="Reply to message"
                                        aria-label="Reply to message"
                                        className="mb-5 p-1.5 rounded-full text-muted hover:text-ink hover:bg-subtle opacity-0 group-hover:opacity-100 focus:opacity-100 transition shrink-0"
                                    >
                                        <FiCornerUpLeft className="w-3.5 h-3.5" />
                                    </button>
                                )}

                                <div className={`max-w-[78%] sm:max-w-[65%] space-y-1 ${isMine ? 'items-end flex flex-col' : ''}`}>
                                    {!isMine && isGroup && msg.Sender?.username && (
                                        <span className="text-[11px] font-semibold text-muted ml-1">
                                            @{msg.Sender.username}
                                        </span>
                                    )}

                                    {/* Replied-To Quote Block */}
                                    {reply && (
                                        <button
                                            type="button"
                                            onClick={() => jumpToMessage(reply.messageId)}
                                            className={`max-w-full text-left px-3 py-1.5 rounded-xl border-l-4 text-xs transition hover:opacity-90 ${
                                                isMine
                                                    ? 'bg-accent-soft/90 border-accent text-ink'
                                                    : 'bg-subtle border-teal text-ink'
                                            }`}
                                        >
                                            <p className={`font-extrabold text-[10px] ${isMine ? 'text-accent' : 'text-teal'}`}>
                                                @{reply.senderUsername}
                                            </p>
                                            <p className="text-muted truncate max-w-[220px]">
                                                {reply.text || (reply.isVoice ? 'Voice note' : reply.mediaType === 'image' ? 'Photo' : reply.mediaType === 'video' ? 'Video' : 'Attachment')}
                                            </p>
                                        </button>
                                    )}

                                    {msg.SharedPost && <SharedPostPreview post={msg.SharedPost} />}

                                    {mediaUrl && (
                                        isAudioMsg ? (
                                            <VoiceNotePlayer
                                                src={mediaUrl}
                                                durationHint={voice?.durationSec || 0}
                                                isMine={isMine}
                                            />
                                        ) : msg.mediaType === 'video' ? (
                                            <div className="rounded-2xl overflow-hidden border border-line bg-black/90 max-w-xs">
                                                <video src={mediaUrl} controls className="max-h-64 w-full object-contain" />
                                            </div>
                                        ) : msg.mediaType === 'image' ? (
                                            <div className="rounded-2xl overflow-hidden border border-line bg-black/90 max-w-xs">
                                                <img src={mediaUrl} alt="Attachment" className="max-h-64 w-full object-cover" />
                                            </div>
                                        ) : (
                                            <a
                                                href={mediaUrl}
                                                target="_blank"
                                                rel="noreferrer"
                                                className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-2xl bg-surface border-2 border-line text-xs font-bold text-ink hover:border-teal transition"
                                            >
                                                <FiFile className="w-4 h-4 text-teal" /> Download attachment
                                            </a>
                                        )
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

                                    <div className="flex items-center gap-1.5 text-[10px] text-muted px-1">
                                        <span>
                                            {new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                        </span>
                                        {isMine && !isGroup && <ReadTicks status={msg.status} />}
                                    </div>
                                </div>

                                {/* Reply Action on Hover (right side for peer messages) */}
                                {!isMine && (
                                    <button
                                        type="button"
                                        onClick={() => handlePickReply(msg)}
                                        title="Reply to message"
                                        aria-label="Reply to message"
                                        className="mb-5 p-1.5 rounded-full text-muted hover:text-ink hover:bg-subtle opacity-0 group-hover:opacity-100 focus:opacity-100 transition shrink-0"
                                    >
                                        <FiCornerUpLeft className="w-3.5 h-3.5" />
                                    </button>
                                )}
                            </div>
                        );
                    })
                )}

                {/* Animated Live Typing Bubble */}
                {typingUsers.length > 0 && (
                    <div className="flex items-center gap-2">
                        <div className="px-4 py-2.5 rounded-2xl rounded-bl-sm bg-surface border-2 border-line inline-flex items-center gap-2">
                            <span className="inline-flex items-center gap-1">
                                <span className="w-1.5 h-1.5 rounded-full bg-teal animate-bounce [animation-delay:-0.2s]" />
                                <span className="w-1.5 h-1.5 rounded-full bg-teal animate-bounce [animation-delay:-0.1s]" />
                                <span className="w-1.5 h-1.5 rounded-full bg-teal animate-bounce" />
                            </span>
                            <span className="text-[11px] font-semibold text-muted">{typingText}</span>
                        </div>
                    </div>
                )}

                <div ref={endRef} />
            </div>

            {/* Reply Preview Strip above Composer */}
            {replyTarget && (
                <div className="px-4 py-2 bg-subtle border-t border-line flex items-center justify-between gap-3 shrink-0">
                    <div className="flex items-center gap-2.5 min-w-0 border-l-4 border-accent pl-2.5">
                        <FiCornerUpLeft className="w-3.5 h-3.5 text-accent shrink-0" />
                        <div className="min-w-0">
                            <p className="text-[11px] font-extrabold text-accent">
                                Replying to @{replyTarget.Sender?.username || (replyTarget.senderId === user?.id ? user?.username : 'user')}
                            </p>
                            <p className="text-xs text-muted truncate">
                                {replyTarget.text || (getAttachmentMeta(replyTarget).voice ? 'Voice note' : replyTarget.mediaType === 'image' ? 'Photo' : replyTarget.mediaType === 'video' ? 'Video' : 'Attachment')}
                            </p>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={() => setReplyTarget(null)}
                        aria-label="Cancel reply"
                        className="p-1 rounded-full text-muted hover:text-ink"
                    >
                        <FiX className="w-4 h-4" />
                    </button>
                </div>
            )}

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
                {recording ? (
                    <VoiceRecorderBar
                        onSend={handleVoiceSend}
                        onCancel={() => setRecording(false)}
                        onError={(msg) => toast.error(msg)}
                    />
                ) : (
                    <>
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
                            ref={inputRef}
                            type="text"
                            value={text}
                            onChange={(e) => {
                                setText(e.target.value);
                                emitTyping();
                            }}
                            placeholder={replyTarget ? 'Write a reply...' : 'Write a message...'}
                            maxLength={5000}
                            className="flex-1 min-w-0 px-4 py-2.5 rounded-2xl bg-subtle text-ink placeholder:text-muted text-sm outline-none focus:ring-2 focus:ring-accent"
                        />

                        {text.trim() ? (
                            <button
                                type="submit"
                                disabled={sending}
                                aria-label="Send message"
                                className="w-10 h-10 rounded-full bg-accent-fill text-white flex items-center justify-center hover:bg-accent-fill-hover disabled:opacity-45 transition shrink-0 active:scale-95"
                            >
                                <FiSend className="w-4 h-4" />
                            </button>
                        ) : (
                            <button
                                type="button"
                                disabled={uploading || sending}
                                onClick={() => {
                                    setShowEmoji(false);
                                    setRecording(true);
                                }}
                                title="Record voice note"
                                aria-label="Record voice note"
                                className="w-10 h-10 rounded-full bg-teal-fill text-white flex items-center justify-center hover:opacity-90 disabled:opacity-45 transition shrink-0 active:scale-95"
                            >
                                <FiMic className="w-4 h-4" />
                            </button>
                        )}
                    </>
                )}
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

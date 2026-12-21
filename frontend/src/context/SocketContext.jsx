import { createContext, useContext, useEffect, useState, useCallback, useRef } from 'react';
import io from 'socket.io-client';
import { SOCKET_URL, apiFetch } from '../config/api';
import { useAuth } from './AuthContext';
import useNotificationSound from '../hooks/useNotificationSound';

const SocketContext = createContext(null);

export const SocketProvider = ({ children }) => {
    const { token, user } = useAuth();
    const [socket, setSocket] = useState(null);
    const [connected, setConnected] = useState(false);
    const [unreadMessages, setUnreadMessages] = useState(0);
    const [unreadNotifications, setUnreadNotifications] = useState(0);
    const [onlineUsers, setOnlineUsers] = useState(() => new Set());
    const soundRef = useRef(null);
    const { playSound } = useNotificationSound();
    useEffect(() => {
        soundRef.current = playSound;
    }, [playSound]);

    const refreshCounts = useCallback(async () => {
        if (!localStorage.getItem('token')) return;
        try {
            const [msgRes, notifRes] = await Promise.all([
                apiFetch('/messages/unread-count', { skipAuthRedirect: true }),
                apiFetch('/notifications/activity/unread-count', { skipAuthRedirect: true })
            ]);
            setUnreadMessages(msgRes?.count || 0);
            setUnreadNotifications(notifRes?.count || 0);
        } catch {
            // Silent when backend is offline
        }
    }, []);

    const isAuthed = Boolean(token && user?.id);

    useEffect(() => {
        if (!isAuthed) return;

        const newSocket = io(SOCKET_URL, {
            auth: { token },
            transports: ['websocket', 'polling'],
            reconnection: true,
            reconnectionAttempts: 8,
            reconnectionDelay: 1500
        });

        const handleConnect = () => {
            setConnected(true);
            refreshCounts();
        };

        const handleDisconnect = () => {
            setConnected(false);
        };

        const handlePresence = ({ userId, status }) => {
            setOnlineUsers((prev) => {
                const next = new Set(prev);
                if (status === 'online') next.add(Number(userId));
                else next.delete(Number(userId));
                return next;
            });
        };

        const handleMsgCount = ({ count }) => {
            if (typeof count === 'number') setUnreadMessages(count);
        };

        const handleNotifCount = ({ count }) => {
            if (typeof count === 'number') setUnreadNotifications(count);
        };

        const handleNotifNew = (notif) => {
            if (notif?.type && notif.type !== 'message') {
                soundRef.current?.();
            }
        };

        newSocket.on('connect', handleConnect);
        newSocket.on('disconnect', handleDisconnect);
        newSocket.on('presence:update', handlePresence);
        newSocket.on('message:count:update', handleMsgCount);
        newSocket.on('notification:count:update', handleNotifCount);
        newSocket.on('notification:new', handleNotifNew);

        const heartbeat = setInterval(() => {
            if (newSocket.connected) newSocket.emit('presence:heartbeat');
        }, 30000);

        const raf = requestAnimationFrame(() => {
            setSocket(newSocket);
            refreshCounts();
        });

        return () => {
            cancelAnimationFrame(raf);
            clearInterval(heartbeat);
            newSocket.off('connect', handleConnect);
            newSocket.off('disconnect', handleDisconnect);
            newSocket.off('presence:update', handlePresence);
            newSocket.off('message:count:update', handleMsgCount);
            newSocket.off('notification:count:update', handleNotifCount);
            newSocket.off('notification:new', handleNotifNew);
            newSocket.disconnect();
            setSocket(null);
            setConnected(false);
            setUnreadMessages(0);
            setUnreadNotifications(0);
            setOnlineUsers(new Set());
        };
    }, [isAuthed, token, refreshCounts]);

    return (
        <SocketContext.Provider value={{
            socket,
            connected,
            unreadMessages,
            setUnreadMessages,
            unreadNotifications,
            setUnreadNotifications,
            onlineUsers,
            refreshCounts
        }}>
            {children}
        </SocketContext.Provider>
    );
};

// eslint-disable-next-line react-refresh/only-export-components
export const useSocket = () => useContext(SocketContext);

/**
 * Safely subscribes to a Socket.IO event without clobbering sibling listeners.
 */
// eslint-disable-next-line react-refresh/only-export-components
export function useSocketEvent(event, handler) {
    const { socket } = useSocket() || {};
    const handlerRef = useRef(handler);
    useEffect(() => {
        handlerRef.current = handler;
    });

    useEffect(() => {
        if (!socket || !event) return;
        const listener = (...args) => handlerRef.current?.(...args);
        socket.on(event, listener);
        return () => {
            socket.off(event, listener);
        };
    }, [socket, event]);
}

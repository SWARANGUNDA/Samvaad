import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { apiFetch } from '../config/api';

const AuthContext = createContext(null);

function isTokenExpired(token) {
    if (!token) return true;
    try {
        const parts = token.split('.');
        if (parts.length !== 3) return true;
        const payload = JSON.parse(atob(parts[1].replace(/-/g, '+').replace(/_/g, '/')));
        if (!payload.exp) return false;
        return payload.exp * 1000 <= Date.now();
    } catch {
        return true;
    }
}

function readStoredUser() {
    try {
        const raw = localStorage.getItem('user');
        return raw ? JSON.parse(raw) : null;
    } catch {
        return null;
    }
}

export const AuthProvider = ({ children }) => {
    const [token, setToken] = useState(() => {
        const t = localStorage.getItem('token');
        if (t && !isTokenExpired(t)) return t;
        if (t) {
            localStorage.removeItem('token');
            localStorage.removeItem('user');
        }
        return null;
    });
    const [user, setUser] = useState(() => (token ? readStoredUser() : null));
    const [loading, setLoading] = useState(() => Boolean(token));

    const logout = useCallback(({ callApi = false, allDevices = false } = {}) => {
        if (callApi && localStorage.getItem('token')) {
            apiFetch('/auth/logout', {
                method: 'POST',
                body: { allDevices },
                skipAuthRedirect: true
            }).catch(() => {});
        }
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        localStorage.removeItem('searchHistory');
        window.dispatchEvent(new CustomEvent('samvaad:logout'));
        setToken(null);
        setUser(null);
        setLoading(false);
    }, []);

    const login = useCallback((nextToken, nextUser) => {
        localStorage.setItem('token', nextToken);
        localStorage.setItem('user', JSON.stringify(nextUser));
        setToken(nextToken);
        setUser(nextUser);
        setLoading(false);
    }, []);

    const updateUser = useCallback((partialOrFull) => {
        setUser((prev) => {
            const next = typeof partialOrFull === 'function'
                ? partialOrFull(prev)
                : { ...(prev || {}), ...partialOrFull };
            localStorage.setItem('user', JSON.stringify(next));
            return next;
        });
    }, []);

    const refreshUser = useCallback(async () => {
        if (!localStorage.getItem('token')) return null;
        try {
            const me = await apiFetch('/auth/me');
            setUser(me);
            localStorage.setItem('user', JSON.stringify(me));
            return me;
        } catch {
            return null;
        }
    }, []);

    useEffect(() => {
        if (!token) return;
        let active = true;
        apiFetch('/auth/me')
            .then((me) => {
                if (!active) return;
                setUser(me);
                localStorage.setItem('user', JSON.stringify(me));
            })
            .catch(() => {
                if (active) logout();
            })
            .finally(() => {
                if (active) setLoading(false);
            });
        return () => {
            active = false;
        };
    }, [token, logout]);

    useEffect(() => {
        const handleExpired = () => logout();
        window.addEventListener('samvaad:auth-expired', handleExpired);
        return () => window.removeEventListener('samvaad:auth-expired', handleExpired);
    }, [logout]);

    return (
        <AuthContext.Provider value={{
            user,
            token,
            loading,
            isAuthenticated: Boolean(token && user),
            login,
            logout,
            updateUser,
            refreshUser,
            setToken: (nextToken) => {
                localStorage.setItem('token', nextToken);
                setToken(nextToken);
            }
        }}>
            {children}
        </AuthContext.Provider>
    );
};

// eslint-disable-next-line react-refresh/only-export-components
export const useAuth = () => useContext(AuthContext);

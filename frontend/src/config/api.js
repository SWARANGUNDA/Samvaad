const rawApiUrl = (import.meta.env.VITE_API_URL || '/api').replace(/\/$/, '');

export const API_BASE_URL = rawApiUrl;

/**
 * Resolves the Socket.IO server origin.
 * In dev (when API_BASE_URL is '/api'), connects to window.location.origin so Vite proxies WebSockets.
 */
export const SOCKET_URL = rawApiUrl.startsWith('http')
    ? rawApiUrl.replace(/\/api\/?$/, '')
    : window.location.origin;

export const getAuthHeader = () => {
    const token = localStorage.getItem('token');
    return token ? { Authorization: `Bearer ${token}` } : {};
};

/**
 * Normalizes local (/uploads/...) and absolute media URLs while blocking unsafe schemes.
 */
export const getMediaUrl = (url) => {
    if (!url || typeof url !== 'string') return '';
    const trimmed = url.trim();
    if (/^(https?:\/\/|blob:|data:image\/)/i.test(trimmed)) return trimmed;
    if (trimmed.startsWith('/uploads/')) {
        if (rawApiUrl.startsWith('http')) {
            return `${rawApiUrl.replace(/\/api\/?$/, '')}${trimmed}`;
        }
        return trimmed;
    }
    if (trimmed.startsWith('uploads/')) {
        return getMediaUrl(`/${trimmed}`);
    }
    if (trimmed.startsWith('/')) return trimmed;
    return '';
};

/**
 * Centralized fetch wrapper with automatic JWT header, JSON parsing, error extraction,
 * and global 401 session-expiry notification.
 */
export async function apiFetch(endpoint, options = {}) {
    const url = endpoint.startsWith('http')
        ? endpoint
        : `${API_BASE_URL}${endpoint.startsWith('/') ? endpoint : `/${endpoint}`}`;

    const isFormData = options.body instanceof FormData;
    const headers = {
        ...getAuthHeader(),
        ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
        ...(options.headers || {})
    };

    const config = {
        ...options,
        headers
    };

    if (config.body && !isFormData && typeof config.body !== 'string') {
        config.body = JSON.stringify(config.body);
    }

    const res = await fetch(url, config);

    let data = null;
    const contentType = res.headers.get('content-type') || '';
    if (contentType.includes('application/json')) {
        data = await res.json().catch(() => null);
    } else if (res.status !== 204) {
        const text = await res.text().catch(() => '');
        data = text ? { message: text } : null;
    }

    if (res.status === 401 && !options.skipAuthRedirect) {
        window.dispatchEvent(new CustomEvent('samvaad:auth-expired'));
    }

    if (!res.ok) {
        const message = data?.error || data?.message || `Request failed (${res.status})`;
        const err = new Error(message);
        err.status = res.status;
        err.data = data;
        throw err;
    }

    return data;
}

export function formatRelativeTime(input) {
    if (!input) return '';
    const date = new Date(input);
    const diffSec = Math.floor((Date.now() - date.getTime()) / 1000);
    if (diffSec < 45) return 'Just now';
    const diffMin = Math.floor(diffSec / 60);
    if (diffMin < 60) return `${diffMin}m`;
    const diffHr = Math.floor(diffMin / 60);
    if (diffHr < 24) return `${diffHr}h`;
    const diffDay = Math.floor(diffHr / 24);
    if (diffDay < 7) return `${diffDay}d`;
    if (diffDay < 30) return `${Math.floor(diffDay / 7)}w`;
    return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export function formatCount(num) {
    const n = Number(num) || 0;
    if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
    if (n >= 1_000) return `${(n / 1_000).toFixed(1).replace(/\.0$/, '')}K`;
    return String(n);
}

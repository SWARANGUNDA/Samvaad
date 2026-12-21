import { useState } from 'react';
import { getMediaUrl } from '../../config/api';

const SIZE_MAP = {
    xs: 'w-7 h-7 text-[11px]',
    sm: 'w-9 h-9 text-xs',
    md: 'w-11 h-11 text-sm',
    lg: 'w-14 h-14 text-base',
    xl: 'w-20 h-20 text-xl',
    '2xl': 'w-28 h-28 text-3xl'
};

const PALETTES = [
    'from-indigo-500 to-violet-500',
    'from-rose-500 to-orange-400',
    'from-emerald-500 to-teal-500',
    'from-sky-500 to-blue-600',
    'from-amber-500 to-rose-500',
    'from-fuchsia-500 to-indigo-500'
];

function pickPalette(name = '') {
    let hash = 0;
    for (let i = 0; i < name.length; i++) {
        hash = (hash * 31 + name.charCodeAt(i)) | 0;
    }
    return PALETTES[Math.abs(hash) % PALETTES.length];
}

export default function Avatar({ src, name = '', size = 'md', online = false, className = '' }) {
    const resolved = getMediaUrl(src);
    const [failedSrc, setFailedSrc] = useState(null);
    const failed = failedSrc === resolved;

    const isNumeric = typeof size === 'number';
    const sizeClass = isNumeric ? '' : (SIZE_MAP[size] || SIZE_MAP.md);
    const sizeStyle = isNumeric ? { width: size, height: size, fontSize: Math.max(11, Math.floor(size * 0.38)) } : undefined;
    const initials = (name || '?').trim().slice(0, 2).toUpperCase();

    return (
        <div
            style={sizeStyle}
            className={`relative shrink-0 rounded-full select-none ${sizeClass} ${className}`}
        >
            {resolved && !failed ? (
                <img
                    src={resolved}
                    alt={name || 'User avatar'}
                    onError={() => setFailedSrc(resolved)}
                    className="w-full h-full object-cover rounded-full border border-line/70"
                />
            ) : (
                <div
                    className={`w-full h-full rounded-full bg-gradient-to-br ${pickPalette(name)} text-white font-bold flex items-center justify-center border border-white/10`}
                    aria-hidden="true"
                >
                    {initials}
                </div>
            )}
            {online && (
                <span
                    className="absolute bottom-0 right-0 block w-3 h-3 rounded-full bg-emerald-500 ring-2 ring-surface"
                    title="Online"
                />
            )}
        </div>
    );
}

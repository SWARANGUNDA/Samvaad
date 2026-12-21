import { useState } from 'react';
import { getMediaUrl } from '../../config/api';

const SIZE_MAP = {
    xs: 'w-7 h-7 text-[10px] rounded-[9px]',
    sm: 'w-9 h-9 text-xs rounded-xl',
    md: 'w-11 h-11 text-sm rounded-[14px]',
    lg: 'w-14 h-14 text-base rounded-2xl',
    xl: 'w-20 h-20 text-xl rounded-[22px]',
    '2xl': 'w-28 h-28 text-3xl rounded-[30px]'
};

const PALETTES = [
    'from-[#ff5530] to-[#ff9f1c]',
    'from-[#00807d] to-[#2dd4bf]',
    'from-[#7c3aed] to-[#ec4899]',
    'from-[#f59e0b] to-[#ff5530]',
    'from-[#0ea5e9] to-[#00807d]',
    'from-[#e11d48] to-[#7c3aed]'
];

function pickPalette(name = '') {
    let hash = 0;
    for (let i = 0; i < name.length; i++) {
        hash = (hash * 31 + name.charCodeAt(i)) | 0;
    }
    return PALETTES[Math.abs(hash) % PALETTES.length];
}

/**
 * Signature Samvaad squircle avatar (distinct from Instagram's circles).
 */
export default function Avatar({ src, name = '', size = 'md', online = false, className = '' }) {
    const resolved = getMediaUrl(src);
    const [failedSrc, setFailedSrc] = useState(null);
    const failed = failedSrc === resolved;

    const isNumeric = typeof size === 'number';
    const sizeClass = isNumeric ? 'rounded-2xl' : (SIZE_MAP[size] || SIZE_MAP.md);
    const sizeStyle = isNumeric ? { width: size, height: size, fontSize: Math.max(11, Math.floor(size * 0.36)) } : undefined;
    const initials = (name || '?').trim().slice(0, 2).toUpperCase();

    return (
        <div style={sizeStyle} className={`relative shrink-0 select-none ${sizeClass} ${className}`}>
            {resolved && !failed ? (
                <img
                    src={resolved}
                    alt={name || 'User avatar'}
                    onError={() => setFailedSrc(resolved)}
                    className={`w-full h-full object-cover border-2 border-surface ring-1 ring-line/80 ${isNumeric ? 'rounded-2xl' : sizeClass.split(' ').find((c) => c.startsWith('rounded-'))}`}
                />
            ) : (
                <div
                    className={`w-full h-full bg-gradient-to-br ${pickPalette(name)} text-white font-display font-bold flex items-center justify-center border-2 border-surface ring-1 ring-black/10 ${isNumeric ? 'rounded-2xl' : sizeClass.split(' ').find((c) => c.startsWith('rounded-'))}`}
                    aria-hidden="true"
                >
                    {initials}
                </div>
            )}
            {online && (
                <span
                    className="absolute -bottom-0.5 -right-0.5 block w-3.5 h-3.5 rounded-md bg-teal ring-2 ring-surface"
                    title="Online now"
                />
            )}
        </div>
    );
}

export const THEME_STYLES = {
    emerald: { bg: 'from-[#1db954] via-[#0f766e] to-[#0b1f1a]', ring: 'border-[#9ef7be]/30', accent: '#1db954' },
    crimson: { bg: 'from-[#e11d48] via-[#881337] to-[#1a0a12]', ring: 'border-[#fda4af]/30', accent: '#fb7185' },
    violet: { bg: 'from-[#7c3aed] via-[#4c1d95] to-[#110a24]', ring: 'border-[#ddd6fe]/30', accent: '#c4b5fd' },
    amber: { bg: 'from-[#f59e0b] via-[#b45309] to-[#1f1305]', ring: 'border-[#fde68a]/30', accent: '#fbbf24' },
    ocean: { bg: 'from-[#0284c7] via-[#0f4c81] to-[#071525]', ring: 'border-[#bae6fd]/30', accent: '#38bdf8' },
    rose: { bg: 'from-[#f43f5e] via-[#be123c] to-[#2e1065]', ring: 'border-[#fecdd3]/30', accent: '#fda4af' },
    midnight: { bg: 'from-[#334155] via-[#1e1b4b] to-[#09090b]', ring: 'border-white/20', accent: '#a5b4fc' },
    sunset: { bg: 'from-[#ff5530] via-[#d93e1b] to-[#581c87]', ring: 'border-[#fed7aa]/30', accent: '#fdba74' }
};

export const THEME_KEYS = Object.keys(THEME_STYLES);

export function getCoverTheme(seed = 0, explicit = null) {
    if (explicit && THEME_STYLES[explicit]) return THEME_STYLES[explicit];
    const idx = Math.abs(Number(seed) || 0) % THEME_KEYS.length;
    return THEME_STYLES[THEME_KEYS[idx]];
}

import { FiHeart, FiMusic, FiMic, FiBookOpen } from 'react-icons/fi';
import { getCoverTheme } from '../utils/musicThemes';

function TrackTile({ track, compact = false, showLabel = false }) {
    const theme = getCoverTheme(track?.id);
    const title = track?.songTitle || 'Untitled';
    const words = title.replace(/[^a-zA-Z0-9\s]/g, '').trim().split(/\s+/).filter(Boolean);
    const monogram = words.slice(0, 2).map((w) => w[0]?.toUpperCase() || '').join('') || 'S';

    const lower = `${title} ${track?.caption || ''}`.toLowerCase();
    const isPodcast = lower.includes('podcast') || lower.includes('ep.') || lower.includes('episode');
    const isAudiobook = lower.includes('audiobook') || lower.includes('ch.') || lower.includes('chapter');
    const Icon = isPodcast ? FiMic : isAudiobook ? FiBookOpen : FiMusic;

    return (
        <div className={`relative w-full h-full bg-gradient-to-br ${theme.bg} flex items-center justify-center overflow-hidden select-none`}>
            {/* Subtle vinyl/studio rings */}
            <div className={`absolute w-[135%] h-[135%] rounded-full border ${theme.ring} -bottom-[55%] -right-[35%]`} />
            <div className={`absolute w-[85%] h-[85%] rounded-full border ${theme.ring} -top-[35%] -left-[25%]`} />
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_20%,rgba(255,255,255,0.18),transparent_55%)]" />

            {showLabel ? (
                <div className="relative z-10 flex flex-col justify-between w-full h-full p-3.5 text-white">
                    <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-black/30 backdrop-blur-sm">
                        <Icon className="w-3.5 h-3.5" />
                    </span>
                    <div>
                        <p className="font-display font-extrabold text-sm leading-tight line-clamp-2 drop-shadow-md">
                            {title}
                        </p>
                        <p className="text-[10px] font-bold uppercase tracking-widest text-white/75 mt-1">
                            {isPodcast ? 'Podcast' : isAudiobook ? 'Audiobook' : 'Samvaad Mix'}
                        </p>
                    </div>
                </div>
            ) : compact ? (
                <Icon className="relative z-10 w-3.5 h-3.5 text-white/90 drop-shadow" />
            ) : (
                <div className="relative z-10 flex flex-col items-center gap-1">
                    <span className="font-display font-black text-white/95 tracking-tight text-lg sm:text-xl leading-none drop-shadow">
                        {monogram}
                    </span>
                    <Icon className="w-3.5 h-3.5 text-white/75" />
                </div>
            )}
        </div>
    );
}

export default function AlbumCover({
    variant = 'track', // 'track' | 'liked' | 'playlist'
    track = null,
    playlist = null,
    className = 'w-12 h-12 rounded-lg',
    compact = false,
    showLabel = false
}) {
    if (variant === 'liked') {
        return (
            <div className={`relative overflow-hidden bg-gradient-to-br from-[#450af5] via-[#6d28d9] to-[#a7f3d0] flex items-center justify-center shrink-0 shadow-sm ${className}`}>
                <FiHeart className={`${compact ? 'w-4 h-4' : 'w-[42%] h-[42%]'} text-white fill-white drop-shadow`} />
            </div>
        );
    }

    if (variant === 'playlist') {
        const tracks = playlist?.tracks || [];
        if (tracks.length >= 4 && !showLabel) {
            return (
                <div className={`relative overflow-hidden grid grid-cols-2 grid-rows-2 shrink-0 bg-[#181818] ${className}`}>
                    {tracks.slice(0, 4).map((t) => (
                        <TrackTile key={t.id} track={t} compact />
                    ))}
                </div>
            );
        }
        if (tracks.length >= 1 && !showLabel) {
            return (
                <div className={`relative overflow-hidden shrink-0 ${className}`}>
                    <TrackTile track={tracks[0]} compact={compact} />
                </div>
            );
        }
        const theme = getCoverTheme(playlist?.id || 0, playlist?.coverTheme);
        const Icon = playlist?.category === 'podcast'
            ? FiMic
            : playlist?.category === 'audiobook'
                ? FiBookOpen
                : FiMusic;
        return (
            <div className={`relative overflow-hidden bg-gradient-to-br ${theme.bg} flex items-center justify-center shrink-0 ${className}`}>
                <div className={`absolute w-[130%] h-[130%] rounded-full border ${theme.ring} -bottom-[55%] -right-[35%]`} />
                {showLabel ? (
                    <div className="relative z-10 flex flex-col justify-between w-full h-full p-3.5 text-white">
                        <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-black/30 backdrop-blur-sm">
                            <Icon className="w-3.5 h-3.5" />
                        </span>
                        <div>
                            <p className="font-display font-extrabold text-sm leading-tight line-clamp-2 drop-shadow-md">
                                {playlist?.title || 'Playlist'}
                            </p>
                            <p className="text-[10px] font-bold uppercase tracking-widest text-white/75 mt-1">
                                {playlist?.category === 'podcast' ? 'Podcast' : playlist?.category === 'audiobook' ? 'Audiobook' : 'Playlist'}
                            </p>
                        </div>
                    </div>
                ) : (
                    <Icon className={`relative z-10 ${compact ? 'w-4 h-4' : 'w-[42%] h-[42%]'} text-white/90 drop-shadow`} />
                )}
            </div>
        );
    }

    return (
        <div className={`relative overflow-hidden shrink-0 ${className}`}>
            <TrackTile track={track} compact={compact} showLabel={showLabel} />
        </div>
    );
}

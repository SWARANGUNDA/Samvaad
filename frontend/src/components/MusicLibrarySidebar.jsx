import { useState } from 'react';
import { FiPlus, FiSidebar, FiVolume2, FiX } from 'react-icons/fi';
import AlbumCover from './AlbumCover';
import Avatar from './ui/Avatar';

export default function MusicLibrarySidebar({
    collapsed,
    onToggleCollapse,
    playlists,
    artists,
    likedCount,
    activeView,
    activeContextLabel,
    isPlaying,
    onSelectView,
    onOpenCreatePlaylist,
    mobileOpen = false,
    onCloseMobile
}) {
    const [libFilter, setLibFilter] = useState('playlists'); // 'playlists' | 'artists' | 'shows'

    const visiblePlaylists = playlists.filter((p) => {
        if (libFilter === 'shows') return p.category === 'podcast' || p.category === 'audiobook';
        return true;
    });

    const handlePick = (view) => {
        onSelectView(view);
        if (mobileOpen && onCloseMobile) onCloseMobile();
    };

    const panelContent = (isRail) => (
        <div className="h-full flex flex-col bg-surface dark:bg-[#121212] border border-line dark:border-white/5 rounded-xl overflow-hidden">
            {/* Header matching Spotify Desktop */}
            <div className={`flex items-center ${isRail ? 'flex-col gap-3 py-3 px-2' : 'justify-between px-4 py-3'}`}>
                <button
                    type="button"
                    onClick={onToggleCollapse}
                    title={isRail ? 'Expand Your Library' : 'Collapse Your Library'}
                    className="flex items-center gap-2.5 text-muted hover:text-ink transition font-bold text-sm"
                >
                    <FiSidebar className="w-5 h-5 shrink-0" />
                    {!isRail && <span className="truncate">Your Library</span>}
                </button>

                <div className="flex items-center gap-1.5">
                    <button
                        type="button"
                        onClick={onOpenCreatePlaylist}
                        title="Create a new playlist"
                        aria-label="Create playlist"
                        className="w-8 h-8 rounded-full bg-subtle dark:bg-[#1f1f1f] hover:bg-line dark:hover:bg-[#2a2a2a] text-ink flex items-center justify-center transition"
                    >
                        <FiPlus className="w-4 h-4" />
                    </button>
                    {mobileOpen && (
                        <button
                            type="button"
                            onClick={onCloseMobile}
                            aria-label="Close library"
                            className="md:hidden w-8 h-8 rounded-full text-muted hover:text-ink flex items-center justify-center"
                        >
                            <FiX className="w-4 h-4" />
                        </button>
                    )}
                </div>
            </div>

            {/* Filter Chips when expanded */}
            {!isRail && (
                <div className="flex items-center gap-1.5 px-3 pb-2.5 overflow-x-auto no-scrollbar">
                    {[
                        ['playlists', 'Playlists'],
                        ['shows', 'Podcasts'],
                        ['artists', 'Artists']
                    ].map(([key, label]) => (
                        <button
                            key={key}
                            type="button"
                            onClick={() => setLibFilter(key)}
                            className={`px-3 py-1 rounded-full text-xs font-semibold shrink-0 transition ${
                                libFilter === key
                                    ? 'bg-ink text-canvas dark:bg-white dark:text-black'
                                    : 'bg-subtle dark:bg-[#232323] text-ink hover:bg-line dark:hover:bg-[#2f2f2f]'
                            }`}
                        >
                            {label}
                        </button>
                    ))}
                </div>
            )}

            {/* Scrollable Library Items */}
            <div className={`flex-1 overflow-y-auto no-scrollbar ${isRail ? 'px-2 pb-3 space-y-2 flex flex-col items-center' : 'px-2 pb-3 space-y-1'}`}>
                {/* Pinned Liked Songs */}
                {libFilter !== 'artists' && (
                    <button
                        type="button"
                        onClick={() => handlePick({ type: 'liked' })}
                        title={`Liked Songs (${likedCount})`}
                        className={`w-full flex items-center gap-3 rounded-lg transition ${
                            isRail ? 'justify-center p-1.5' : 'p-2 text-left'
                        } ${
                            activeView.type === 'liked'
                                ? 'bg-subtle dark:bg-[#282828]'
                                : 'hover:bg-subtle/70 dark:hover:bg-[#1f1f1f]'
                        }`}
                    >
                        <AlbumCover variant="liked" compact={isRail} className="w-12 h-12 rounded-md" />
                        {!isRail && (
                            <div className="min-w-0 flex-1">
                                <p className={`text-sm font-bold truncate ${activeView.type === 'liked' ? 'text-[#15803d] dark:text-[#1db954]' : 'text-ink'}`}>
                                    Liked Songs
                                </p>
                                <p className="text-xs text-muted truncate">Playlist · {likedCount} song{likedCount === 1 ? '' : 's'}</p>
                            </div>
                        )}
                        {!isRail && isPlaying && activeContextLabel === 'Liked Songs' && (
                            <FiVolume2 className="w-4 h-4 text-[#1db954] shrink-0" />
                        )}
                    </button>
                )}

                {libFilter === 'artists' ? (
                    artists.map((artist) => {
                        const isActive = activeView.type === 'artist' && activeView.userId === artist.id;
                        return (
                            <button
                                key={artist.id}
                                type="button"
                                onClick={() => handlePick({ type: 'artist', userId: artist.id })}
                                title={artist.fullname || artist.username}
                                className={`w-full flex items-center gap-3 rounded-lg transition ${
                                    isRail ? 'justify-center p-1.5' : 'p-2 text-left'
                                } ${
                                    isActive
                                        ? 'bg-subtle dark:bg-[#282828]'
                                        : 'hover:bg-subtle/70 dark:hover:bg-[#1f1f1f]'
                                }`}
                            >
                                <Avatar src={artist.profilePic} name={artist.fullname || artist.username} size="md" className="rounded-full shrink-0" />
                                {!isRail && (
                                    <div className="min-w-0 flex-1">
                                        <p className={`text-sm font-bold truncate ${isActive ? 'text-[#15803d] dark:text-[#1db954]' : 'text-ink'}`}>
                                            {artist.fullname || artist.username}
                                        </p>
                                        <p className="text-xs text-muted truncate">Artist · {artist.trackCount} track{artist.trackCount === 1 ? '' : 's'}</p>
                                    </div>
                                )}
                            </button>
                        );
                    })
                ) : (
                    visiblePlaylists.map((pl) => {
                        const isActive = activeView.type === 'playlist' && activeView.id === pl.id;
                        return (
                            <button
                                key={pl.id}
                                type="button"
                                onClick={() => handlePick({ type: 'playlist', id: pl.id })}
                                title={`${pl.title} (${pl.trackCount} tracks)`}
                                className={`w-full flex items-center gap-3 rounded-lg transition ${
                                    isRail ? 'justify-center p-1.5' : 'p-2 text-left'
                                } ${
                                    isActive
                                        ? 'bg-subtle dark:bg-[#282828]'
                                        : 'hover:bg-subtle/70 dark:hover:bg-[#1f1f1f]'
                                }`}
                            >
                                <AlbumCover variant="playlist" playlist={pl} compact={isRail} className="w-12 h-12 rounded-md" />
                                {!isRail && (
                                    <div className="min-w-0 flex-1">
                                        <p className={`text-sm font-bold truncate ${isActive ? 'text-[#15803d] dark:text-[#1db954]' : 'text-ink'}`}>
                                            {pl.title}
                                        </p>
                                        <p className="text-xs text-muted truncate capitalize">
                                            {pl.category} · @{pl.Owner?.username || 'samvaad'}
                                        </p>
                                    </div>
                                )}
                                {!isRail && isPlaying && activeContextLabel === pl.title && (
                                    <FiVolume2 className="w-4 h-4 text-[#1db954] shrink-0" />
                                )}
                            </button>
                        );
                    })
                )}
            </div>
        </div>
    );

    return (
        <>
            {/* Desktop / Tablet Persistent Rail or Expanded Sidebar */}
            <aside className={`hidden md:block shrink-0 h-full transition-all duration-200 ${collapsed ? 'w-[76px]' : 'w-64 lg:w-[276px]'}`}>
                {panelContent(collapsed)}
            </aside>

            {/* Mobile Slide-Over Drawer */}
            {mobileOpen && (
                <div className="md:hidden fixed inset-0 z-50 flex">
                    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm" onClick={onCloseMobile} />
                    <div className="relative z-10 w-[82vw] max-w-[300px] h-full p-2">
                        {panelContent(false)}
                    </div>
                </div>
            )}
        </>
    );
}

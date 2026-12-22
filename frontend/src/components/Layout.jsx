import { useState, useEffect } from 'react';
import { NavLink, Link, useLocation, useNavigate } from 'react-router-dom';
import {
    FiHome,
    FiFilm,
    FiPlayCircle,
    FiGlobe,
    FiRadio,
    FiMusic,
    FiFeather,
    FiMessageSquare,
    FiBell,
    FiPlus,
    FiCpu,
    FiBarChart2,
    FiSettings,
    FiSun,
    FiMoon,
    FiLogOut,
    FiSearch,
    FiUser,
    FiClock
} from 'react-icons/fi';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useSocket } from '../context/SocketContext';
import { useMusic } from '../context/MusicContext';
import { useToast } from '../context/ToastContext';
import BrandLogo from './ui/BrandLogo';
import Avatar from './ui/Avatar';
import SearchDrawer from './SearchDrawer';
import CreatePostModal from './CreatePostModal';

const DOCK_ITEMS = [
    { to: '/', label: 'Home', icon: FiHome, exact: true, activeClass: 'bg-accent-fill text-white shadow-sm' },
    { to: '/videos', label: 'Videos', icon: FiPlayCircle, activeClass: 'bg-[#ff0033] text-white shadow-sm' },
    { to: '/reels', label: 'Reels', icon: FiFilm, activeClass: 'bg-amber-fill text-[#1b1714] shadow-sm' },
    { to: '/music', label: 'Music', icon: FiMusic, activeClass: 'bg-[#1db954] text-black shadow-sm' },
    { to: '/tweets', label: 'Tweets', icon: FiFeather, activeClass: 'bg-[#1d9bf0] text-white shadow-sm' },
    { to: '/parties', label: 'Parties', icon: FiRadio, activeClass: 'bg-accent-fill text-white shadow-sm' },
    { to: '/messages', label: 'Rooms', icon: FiMessageSquare, badgeKey: 'messages', activeClass: 'bg-teal-fill text-white shadow-sm' },
    { to: '/browse', label: 'Browser', icon: FiGlobe, activeClass: 'bg-teal-fill text-white shadow-sm' },
    { to: '/ai', label: 'AI Lab', icon: FiCpu, activeClass: 'bg-plum-fill text-white shadow-sm' },
    { to: '/analytics', label: 'Pulse', icon: FiBarChart2, activeClass: 'bg-plum-fill text-white shadow-sm' }
];

export default function Layout({ children }) {
    const { user, logout } = useAuth();
    const { isDark, toggleTheme } = useTheme();
    const { unreadMessages, unreadNotifications } = useSocket() || {};
    const music = useMusic();
    const { confirm } = useToast();
    const location = useLocation();
    const navigate = useNavigate();

    const [searchOpen, setSearchOpen] = useState(false);
    const [createOpen, setCreateOpen] = useState(false);
    const [menuOpen, setMenuOpen] = useState(false);

    const isFullBleed = location.pathname.startsWith('/messages');
    const isMusicWorkspace = location.pathname === '/music';
    const isTweetsWorkspace = location.pathname === '/tweets';
    const hasPlayer = Boolean(music?.currentTrack);
    const getBadge = (key) => (key === 'messages' ? unreadMessages : 0);

    // Global Ctrl+K / Cmd+K shortcut to open Unified & Web Search
    useEffect(() => {
        const onKey = (e) => {
            if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
                e.preventDefault();
                setSearchOpen((v) => !v);
            }
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, []);

    const handleLogout = async () => {
        setMenuOpen(false);
        const ok = await confirm({
            title: 'Leave the lounge?',
            message: 'You will need to sign back in to rejoin rooms and view your feed.',
            confirmLabel: 'Sign out',
            danger: true
        });
        if (!ok) return;
        logout({ callApi: true });
        navigate('/get-started');
    };

    return (
        <div className="min-h-screen flex flex-col studio-mesh text-ink">
            {/* Signature Top Floating Command Bar — Completely different from IG's left sidebar */}
            <header className="sticky top-0 z-40 px-3 sm:px-6 pt-3 pb-2">
                <div className="max-w-[1380px] mx-auto dock-glass border border-line rounded-[24px] px-3.5 sm:px-5 h-16 flex items-center justify-between gap-3 card-shadow">
                    {/* Brand */}
                    <Link to="/" className="shrink-0">
                        <span className="sm:hidden"><BrandLogo compact /></span>
                        <span className="hidden sm:inline-flex"><BrandLogo /></span>
                    </Link>

                    {/* Centered Floating Pill Navigation (Desktop / Tablet) */}
                    <nav className="hidden md:flex items-center gap-1 p-1 rounded-2xl bg-subtle/80 border border-line/70">
                        {DOCK_ITEMS.map((item) => {
                            const Icon = item.icon;
                            const badge = getBadge(item.badgeKey);
                            return (
                                <NavLink
                                    key={item.to}
                                    to={item.to}
                                    end={item.exact}
                                    className={({ isActive }) =>
                                        `relative inline-flex items-center gap-1 px-2 xl:px-2.5 py-2 rounded-xl text-[11px] xl:text-xs font-bold transition-all ${
                                            isActive
                                                ? item.activeClass
                                                : 'text-muted hover:text-ink hover:bg-surface/70'
                                        }`
                                    }
                                >
                                    <Icon className="w-4 h-4 shrink-0" />
                                    <span className="hidden xl:inline">{item.label}</span>
                                    {badge > 0 && (
                                        <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-plum-fill text-white text-[10px] font-extrabold flex items-center justify-center ring-2 ring-surface">
                                            {badge > 9 ? '9+' : badge}
                                        </span>
                                    )}
                                </NavLink>
                            );
                        })}
                    </nav>

                    {/* Right Utility Cluster */}
                    <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                        <button
                            type="button"
                            onClick={() => setSearchOpen(true)}
                            aria-label="Search Samvaad, videos & web"
                            title="Unified Search (Ctrl+K)"
                            className="h-10 px-2.5 lg:px-3 rounded-xl bg-subtle/90 hover:bg-line/70 border border-line/70 text-muted hover:text-ink flex items-center gap-2 text-xs font-semibold transition"
                        >
                            <FiSearch className="w-4 h-4" />
                            <span className="hidden xl:inline">Search</span>
                            <kbd className="hidden xl:inline px-1.5 py-0.5 rounded bg-surface border border-line text-[10px] font-mono text-muted">Ctrl K</kbd>
                        </button>

                        <Link
                            to="/notifications"
                            aria-label="Notifications"
                            title="Activity & Requests"
                            className="relative w-10 h-10 rounded-xl bg-subtle/90 hover:bg-line/70 border border-line/70 text-ink flex items-center justify-center transition"
                        >
                            <FiBell className="w-4 h-4" />
                            {unreadNotifications > 0 && (
                                <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-accent-fill text-white text-[10px] font-extrabold flex items-center justify-center ring-2 ring-surface">
                                    {unreadNotifications > 9 ? '9+' : unreadNotifications}
                                </span>
                            )}
                        </Link>

                        <button
                            type="button"
                            onClick={toggleTheme}
                            aria-label="Toggle theme"
                            title={isDark ? 'Sunlit Light Mode' : 'Midnight Dark Mode'}
                            className="w-10 h-10 rounded-xl bg-subtle/90 hover:bg-line/70 border border-line/70 text-ink flex items-center justify-center transition"
                        >
                            {isDark ? <FiSun className="w-4 h-4 text-amber" /> : <FiMoon className="w-4 h-4 text-plum" />}
                        </button>

                        <button
                            type="button"
                            onClick={() => setCreateOpen(true)}
                            className="hidden sm:inline-flex items-center gap-1.5 h-10 px-3.5 rounded-xl bg-accent-fill hover:bg-accent-fill-hover text-white text-xs sm:text-sm font-bold sticker-shadow active:translate-y-[1px] active:shadow-none transition"
                        >
                            <FiPlus className="w-4 h-4 stroke-[2.5]" />
                            <span>Drop</span>
                        </button>

                        {/* User Popover */}
                        <div className="relative">
                            <button
                                type="button"
                                onClick={() => setMenuOpen((v) => !v)}
                                aria-label="Account menu"
                                className="flex items-center gap-2 pl-1 pr-2 py-1 rounded-2xl hover:bg-subtle transition"
                            >
                                <Avatar src={user?.profilePic} name={user?.fullname || user?.username} size="sm" />
                            </button>
                            {menuOpen && (
                                <>
                                    <div className="fixed inset-0 z-40" onClick={() => setMenuOpen(false)} />
                                    <div className="absolute right-0 mt-2 w-56 rounded-2xl bg-elevated border-2 border-line pop-shadow py-2 z-50 animate-modal-in">
                                        <div className="px-4 py-2 border-b border-line mb-1">
                                            <p className="text-sm font-bold text-ink truncate">{user?.fullname || user?.username}</p>
                                            <p className="text-xs text-muted truncate">@{user?.username}</p>
                                        </div>
                                        <Link to="/profile" onClick={() => setMenuOpen(false)} className="flex items-center gap-2.5 px-4 py-2 text-sm font-semibold text-ink hover:bg-subtle">
                                            <FiUser className="w-4 h-4 text-accent" /> My Studio
                                        </Link>
                                        <Link to="/parties" onClick={() => setMenuOpen(false)} className="md:hidden flex items-center gap-2.5 px-4 py-2 text-sm font-semibold text-ink hover:bg-subtle">
                                            <FiRadio className="w-4 h-4 text-accent" /> Watch &amp; Listen Parties
                                        </Link>
                                        <Link to="/videos" onClick={() => setMenuOpen(false)} className="md:hidden flex items-center gap-2.5 px-4 py-2 text-sm font-semibold text-ink hover:bg-subtle">
                                            <FiPlayCircle className="w-4 h-4 text-[#ff0033]" /> Videos Hub
                                        </Link>
                                        <Link to="/browse" onClick={() => setMenuOpen(false)} className="md:hidden flex items-center gap-2.5 px-4 py-2 text-sm font-semibold text-ink hover:bg-subtle">
                                            <FiGlobe className="w-4 h-4 text-teal" /> Swaran Browser
                                        </Link>
                                        <Link to="/history" onClick={() => setMenuOpen(false)} className="flex items-center gap-2.5 px-4 py-2 text-sm font-semibold text-ink hover:bg-subtle">
                                            <FiClock className="w-4 h-4 text-teal" /> Activity Vault
                                        </Link>
                                        <Link to="/settings" onClick={() => setMenuOpen(false)} className="flex items-center gap-2.5 px-4 py-2 text-sm font-semibold text-ink hover:bg-subtle">
                                            <FiSettings className="w-4 h-4 text-plum" /> Settings
                                        </Link>
                                        <button
                                            type="button"
                                            onClick={handleLogout}
                                            className="w-full flex items-center gap-2.5 px-4 py-2 text-sm font-semibold text-danger hover:bg-rose-soft/60 mt-1 border-t border-line pt-2.5"
                                        >
                                            <FiLogOut className="w-4 h-4" /> Sign out
                                        </button>
                                    </div>
                                </>
                            )}
                        </div>
                    </div>
                </div>
            </header>

            {/* Main Open Bento Canvas */}
            <main className={`flex-1 min-w-0 ${
                isMusicWorkspace || isTweetsWorkspace
                    ? 'pb-0'
                    : isFullBleed
                        ? `${hasPlayer ? 'pb-40 md:pb-24' : 'pb-20 md:pb-4'} px-2 sm:px-6`
                        : `${hasPlayer ? 'pb-48 md:pb-32' : 'pb-28 md:pb-12'}`
            }`}>
                {children}
            </main>

            {/* Mobile Floating Bottom Pill Dock */}
            <nav className="md:hidden fixed bottom-3 inset-x-3 z-40 dock-glass border border-line rounded-[26px] h-16 px-2 flex items-center justify-around pop-shadow">
                <NavLink to="/" end className={({ isActive }) => `p-2.5 rounded-2xl transition ${isActive ? 'bg-accent-fill text-white' : 'text-muted hover:text-ink'}`}>
                    <FiHome className="w-5 h-5" />
                </NavLink>
                <NavLink to="/tweets" className={({ isActive }) => `p-2.5 rounded-2xl transition ${isActive ? 'bg-[#1d9bf0] text-white' : 'text-muted hover:text-ink'}`}>
                    <FiFeather className="w-5 h-5" />
                </NavLink>
                <button
                    type="button"
                    onClick={() => setCreateOpen(true)}
                    aria-label="Create post"
                    className="w-12 h-12 -mt-5 rounded-2xl bg-accent-fill text-white flex items-center justify-center sticker-shadow ring-4 ring-canvas"
                >
                    <FiPlus className="w-6 h-6 stroke-[2.5]" />
                </button>
                <NavLink to="/reels" className={({ isActive }) => `p-2.5 rounded-2xl transition ${isActive ? 'bg-amber-fill text-[#1b1714]' : 'text-muted hover:text-ink'}`}>
                    <FiFilm className="w-5 h-5" />
                </NavLink>
                <NavLink to="/music" className={({ isActive }) => `p-2.5 rounded-2xl transition ${isActive ? 'bg-[#1db954] text-black' : 'text-muted hover:text-ink'}`}>
                    <FiMusic className="w-5 h-5" />
                </NavLink>
                <NavLink to="/messages" className={({ isActive }) => `relative p-2.5 rounded-2xl transition ${isActive ? 'bg-teal-fill text-white' : 'text-muted hover:text-ink'}`}>
                    <FiMessageSquare className="w-5 h-5" />
                    {unreadMessages > 0 && (
                        <span className="absolute top-1 right-1 w-2.5 h-2.5 rounded-full bg-amber-fill ring-2 ring-surface" />
                    )}
                </NavLink>
            </nav>

            {searchOpen && <SearchDrawer onClose={() => setSearchOpen(false)} />}
            {createOpen && (
                <CreatePostModal
                    onClose={() => setCreateOpen(false)}
                    onCreated={() => {
                        setCreateOpen(false);
                        window.dispatchEvent(new CustomEvent('samvaad:post-created'));
                    }}
                />
            )}
        </div>
    );
}

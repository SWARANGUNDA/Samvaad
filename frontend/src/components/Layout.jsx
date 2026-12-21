import { useState } from 'react';
import { NavLink, Link, useLocation, useNavigate } from 'react-router-dom';
import {
    FiHome,
    FiCompass,
    FiFilm,
    FiMessageCircle,
    FiBell,
    FiPlusSquare,
    FiCpu,
    FiBarChart2,
    FiSettings,
    FiSun,
    FiMoon,
    FiLogOut,
    FiSearch
} from 'react-icons/fi';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useSocket } from '../context/SocketContext';
import { useToast } from '../context/ToastContext';
import BrandLogo from './ui/BrandLogo';
import Avatar from './ui/Avatar';
import SearchDrawer from './SearchDrawer';
import CreatePostModal from './CreatePostModal';

export default function Layout({ children }) {
    const { user, logout } = useAuth();
    const { isDark, toggleTheme } = useTheme();
    const { unreadMessages, unreadNotifications } = useSocket() || {};
    const { confirm } = useToast();
    const location = useLocation();
    const navigate = useNavigate();

    const [searchOpen, setSearchOpen] = useState(false);
    const [createOpen, setCreateOpen] = useState(false);

    const isFullBleed = location.pathname.startsWith('/messages');

    const navItems = [
        { to: '/', label: 'Home', icon: FiHome, exact: true },
        { to: '/explore', label: 'Explore', icon: FiCompass },
        { to: '/reels', label: 'Reels', icon: FiFilm },
        { to: '/messages', label: 'Messages', icon: FiMessageCircle, badge: unreadMessages },
        { to: '/notifications', label: 'Notifications', icon: FiBell, badge: unreadNotifications },
        { to: '/ai', label: 'AI Studio', icon: FiCpu },
        { to: '/analytics', label: 'Analytics', icon: FiBarChart2 },
        { to: '/settings', label: 'Settings', icon: FiSettings }
    ];

    const mobileBottomItems = [
        { to: '/', label: 'Home', icon: FiHome, exact: true },
        { to: '/explore', label: 'Explore', icon: FiCompass },
        { action: 'create', label: 'Create', icon: FiPlusSquare },
        { to: '/reels', label: 'Reels', icon: FiFilm },
        { to: '/messages', label: 'Chat', icon: FiMessageCircle, badge: unreadMessages },
        { to: '/profile', label: 'Profile', isAvatar: true }
    ];

    const handleLogout = async () => {
        const ok = await confirm({
            title: 'Sign out of Samvaad?',
            message: 'You will need to sign back in to view your feed and messages.',
            confirmLabel: 'Sign out',
            danger: true
        });
        if (!ok) return;
        logout({ callApi: true });
        navigate('/get-started');
    };

    return (
        <div className="min-h-screen bg-canvas text-ink flex flex-col md:flex-row">
            {/* Desktop / Tablet Left Navigation Rail */}
            <aside className="hidden md:flex md:flex-col md:fixed md:inset-y-0 md:left-0 z-40 bg-surface border-r border-line md:w-[76px] lg:w-[248px] transition-all">
                <div className="h-16 px-4 lg:px-5 flex items-center justify-center lg:justify-start border-b border-line/60">
                    <Link to="/" className="hover:opacity-90 transition">
                        <span className="lg:hidden"><BrandLogo compact /></span>
                        <span className="hidden lg:inline-flex"><BrandLogo /></span>
                    </Link>
                </div>

                <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
                    <button
                        type="button"
                        onClick={() => setSearchOpen(true)}
                        className="w-full flex items-center justify-center lg:justify-start gap-3.5 px-3 py-2.5 rounded-2xl text-sm font-medium text-muted hover:text-ink hover:bg-subtle transition"
                        title="Search people"
                    >
                        <FiSearch className="w-5 h-5 shrink-0" />
                        <span className="hidden lg:inline">Search</span>
                    </button>

                    {navItems.map((item) => {
                        const Icon = item.icon;
                        return (
                            <NavLink
                                key={item.to}
                                to={item.to}
                                end={item.exact}
                                title={item.label}
                                className={({ isActive }) =>
                                    `relative flex items-center justify-center lg:justify-start gap-3.5 px-3 py-2.5 rounded-2xl text-sm transition ${
                                        isActive
                                            ? 'bg-accent-soft text-accent font-semibold'
                                            : 'text-muted hover:text-ink hover:bg-subtle font-medium'
                                    }`
                                }
                            >
                                <div className="relative shrink-0">
                                    <Icon className="w-5 h-5" />
                                    {item.badge > 0 && (
                                        <span className="absolute -top-1.5 -right-2 min-w-[18px] h-[18px] px-1 rounded-full bg-rose text-white text-[10px] font-bold flex items-center justify-center ring-2 ring-surface">
                                            {item.badge > 9 ? '9+' : item.badge}
                                        </span>
                                    )}
                                </div>
                                <span className="hidden lg:inline truncate">{item.label}</span>
                            </NavLink>
                        );
                    })}

                    <button
                        type="button"
                        onClick={() => setCreateOpen(true)}
                        title="Create post"
                        className="mt-3 w-full flex items-center justify-center lg:justify-start gap-3 px-3 py-2.5 rounded-2xl text-sm font-semibold bg-accent text-white hover:bg-accent-hover shadow-sm transition active:scale-[0.98]"
                    >
                        <FiPlusSquare className="w-5 h-5 shrink-0" />
                        <span className="hidden lg:inline">Create Post</span>
                    </button>
                </nav>

                {/* Bottom User & Utility Section */}
                <div className="p-3 border-t border-line/60 space-y-1.5">
                    <button
                        type="button"
                        onClick={toggleTheme}
                        title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
                        className="w-full flex items-center justify-center lg:justify-start gap-3 px-3 py-2 rounded-xl text-sm font-medium text-muted hover:text-ink hover:bg-subtle transition"
                    >
                        {isDark ? <FiSun className="w-5 h-5 shrink-0" /> : <FiMoon className="w-5 h-5 shrink-0" />}
                        <span className="hidden lg:inline">{isDark ? 'Light Mode' : 'Dark Mode'}</span>
                    </button>

                    <NavLink
                        to="/profile"
                        className={({ isActive }) =>
                            `flex items-center justify-center lg:justify-start gap-3 px-2.5 py-2 rounded-xl transition ${
                                isActive ? 'bg-accent-soft' : 'hover:bg-subtle'
                            }`
                        }
                        title={user?.username || 'Profile'}
                    >
                        <Avatar src={user?.profilePic} name={user?.fullname || user?.username} size="sm" />
                        <div className="hidden lg:block min-w-0 flex-1">
                            <p className="text-sm font-semibold text-ink truncate leading-tight">
                                {user?.fullname || user?.username}
                            </p>
                            <p className="text-xs text-muted truncate">@{user?.username}</p>
                        </div>
                    </NavLink>

                    <button
                        type="button"
                        onClick={handleLogout}
                        title="Sign out"
                        className="w-full flex items-center justify-center lg:justify-start gap-3 px-3 py-2 rounded-xl text-sm font-medium text-muted hover:text-danger hover:bg-rose-soft/60 transition"
                    >
                        <FiLogOut className="w-5 h-5 shrink-0" />
                        <span className="hidden lg:inline">Sign out</span>
                    </button>
                </div>
            </aside>

            {/* Mobile Top Header */}
            <header className="md:hidden sticky top-0 z-40 h-14 px-4 bg-surface/90 backdrop-blur-md border-b border-line flex items-center justify-between">
                <Link to="/">
                    <BrandLogo />
                </Link>
                <div className="flex items-center gap-1">
                    <button
                        type="button"
                        onClick={() => setSearchOpen(true)}
                        aria-label="Search people"
                        className="w-9 h-9 rounded-full flex items-center justify-center text-ink hover:bg-subtle transition"
                    >
                        <FiSearch className="w-5 h-5" />
                    </button>
                    <Link
                        to="/ai"
                        aria-label="AI Studio"
                        className="w-9 h-9 rounded-full flex items-center justify-center text-ink hover:bg-subtle transition"
                    >
                        <FiCpu className="w-5 h-5" />
                    </Link>
                    <Link
                        to="/notifications"
                        aria-label="Notifications"
                        className="relative w-9 h-9 rounded-full flex items-center justify-center text-ink hover:bg-subtle transition"
                    >
                        <FiBell className="w-5 h-5" />
                        {unreadNotifications > 0 && (
                            <span className="absolute top-1 right-1 min-w-[16px] h-4 px-1 rounded-full bg-rose text-white text-[10px] font-bold flex items-center justify-center">
                                {unreadNotifications > 9 ? '9+' : unreadNotifications}
                            </span>
                        )}
                    </Link>
                    <button
                        type="button"
                        onClick={toggleTheme}
                        aria-label="Toggle theme"
                        className="w-9 h-9 rounded-full flex items-center justify-center text-ink hover:bg-subtle transition"
                    >
                        {isDark ? <FiSun className="w-5 h-5" /> : <FiMoon className="w-5 h-5" />}
                    </button>
                </div>
            </header>

            {/* Main Content */}
            <main className={`flex-1 md:ml-[76px] lg:ml-[248px] ${isFullBleed ? 'pb-16 md:pb-0' : 'pb-20 md:pb-8'} min-w-0`}>
                {children}
            </main>

            {/* Mobile Bottom Navigation */}
            <nav className="md:hidden fixed bottom-0 inset-x-0 z-40 h-16 bg-surface/95 backdrop-blur-md border-t border-line flex items-center justify-around px-2">
                {mobileBottomItems.map((item) => {
                    if (item.action === 'create') {
                        const Icon = item.icon;
                        return (
                            <button
                                key="create"
                                type="button"
                                onClick={() => setCreateOpen(true)}
                                aria-label="Create post"
                                className="flex flex-col items-center justify-center gap-0.5 text-accent"
                            >
                                <Icon className="w-6 h-6" />
                                <span className="text-[10px] font-semibold">Create</span>
                            </button>
                        );
                    }
                    const Icon = item.icon;
                    return (
                        <NavLink
                            key={item.to}
                            to={item.to}
                            end={item.exact}
                            className={({ isActive }) =>
                                `relative flex flex-col items-center justify-center gap-0.5 px-2 py-1 rounded-xl transition ${
                                    isActive ? 'text-accent' : 'text-muted'
                                }`
                            }
                        >
                            {item.isAvatar ? (
                                <Avatar src={user?.profilePic} name={user?.fullname || user?.username} size="xs" />
                            ) : (
                                <div className="relative">
                                    <Icon className="w-5 h-5" />
                                    {item.badge > 0 && (
                                        <span className="absolute -top-1.5 -right-2 min-w-[16px] h-4 px-1 rounded-full bg-rose text-white text-[9px] font-bold flex items-center justify-center">
                                            {item.badge > 9 ? '9+' : item.badge}
                                        </span>
                                    )}
                                </div>
                            )}
                            <span className="text-[10px] font-medium">{item.label}</span>
                        </NavLink>
                    );
                })}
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

import { Link, Navigate } from 'react-router-dom';
import {
    FiArrowRight,
    FiMessageSquare,
    FiTv,
    FiCpu,
    FiMusic,
    FiBookOpen,
    FiSun,
    FiMoon,
    FiZap
} from 'react-icons/fi';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import BrandLogo from '../components/ui/BrandLogo';

const DECK = [
    {
        icon: FiBookOpen,
        title: 'Tweets & Blogs',
        desc: 'Post crisp X-style tweets or longer blogs with stance debates built in.',
        bg: 'bg-plum-fill text-white'
    },
    {
        icon: FiMusic,
        title: 'Vinyl Soundwaves',
        desc: 'Share audio loops and covers on tactile spinning listening-room cards.',
        bg: 'bg-amber-fill text-[#1b1714]'
    },
    {
        icon: FiTv,
        title: 'Cinema Stage',
        desc: 'Watch short films in a theater stage layout with a live queue rail.',
        bg: 'bg-teal-fill text-white'
    },
    {
        icon: FiMessageSquare,
        title: 'Live Dialogue Rooms',
        desc: 'Real-time Socket.IO 1:1 & group rooms with presence, typing, and shared cards.',
        bg: 'bg-accent-fill text-white'
    },
    {
        icon: FiCpu,
        title: 'Bittu AI Lab',
        desc: 'Co-write hooks, riff on trends, and chat with your creative companion.',
        bg: 'bg-surface text-ink border-2 border-line'
    }
];

export default function GetStarted() {
    const { isAuthenticated } = useAuth();
    const { isDark, toggleTheme } = useTheme();

    if (isAuthenticated) return <Navigate to="/" replace />;

    return (
        <div className="min-h-screen studio-mesh text-ink flex flex-col">
            <header className="max-w-7xl w-full mx-auto px-5 sm:px-8 pt-5 flex items-center justify-between">
                <BrandLogo />
                <div className="flex items-center gap-2.5">
                    <button
                        type="button"
                        onClick={toggleTheme}
                        aria-label="Toggle theme"
                        className="w-10 h-10 rounded-xl border-2 border-line bg-surface flex items-center justify-center text-ink hover:border-accent transition"
                    >
                        {isDark ? <FiSun className="w-4 h-4 text-amber" /> : <FiMoon className="w-4 h-4 text-plum" />}
                    </button>
                    <Link to="/login" className="px-4 py-2 rounded-xl text-sm font-bold text-ink hover:bg-subtle transition">
                        Sign in
                    </Link>
                    <Link
                        to="/signup"
                        className="px-5 py-2.5 rounded-xl text-sm font-bold bg-accent-fill text-white hover:bg-accent-fill-hover sticker-shadow transition"
                    >
                        Enter Lounge
                    </Link>
                </div>
            </header>

            <main className="flex-1 max-w-7xl w-full mx-auto px-5 sm:px-8 py-12 lg:py-16 flex flex-col justify-center">
                <div className="grid lg:grid-cols-12 gap-12 items-center">
                    {/* Left Copy */}
                    <div className="lg:col-span-6 space-y-6">
                        <span className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-teal-fill text-white text-xs font-extrabold uppercase tracking-wider sticker-shadow">
                            <FiZap className="w-3.5 h-3.5" /> Not another clone feed
                        </span>

                        <h1 className="font-display text-5xl sm:text-6xl font-bold tracking-tight leading-[1.03]">
                            A louder, warmer space for{' '}
                            <span className="inline-block px-2.5 -mx-1 rounded-2xl bg-amber-fill text-[#1b1714] -rotate-1">
                                creative
                            </span>{' '}
                            <span className="text-accent">dialogue.</span>
                        </h1>

                        <p className="text-base sm:text-lg text-muted max-w-lg leading-relaxed">
                            Built around bento storytelling, vinyl audio rooms, X-style tweets & blogs, theater reels,
                            real-time chat rooms, and AI brainstorming—crafted from scratch as Samvaad.
                        </p>

                        <div className="flex flex-wrap items-center gap-3 pt-2">
                            <Link
                                to="/signup"
                                className="inline-flex items-center gap-2 px-7 py-4 rounded-2xl bg-accent-fill text-white font-bold text-sm hover:bg-accent-fill-hover sticker-shadow active:translate-y-[2px] transition"
                            >
                                Create your studio <FiArrowRight className="w-4 h-4" />
                            </Link>
                            <Link
                                to="/login"
                                className="inline-flex items-center gap-2 px-7 py-4 rounded-2xl bg-surface border-2 border-line text-ink font-bold text-sm hover:border-teal hover:text-teal transition"
                            >
                                I already have an account
                            </Link>
                        </div>
                    </div>

                    {/* Right Tactile Collage */}
                    <div className="lg:col-span-6 grid grid-cols-2 gap-4 relative">
                        {/* Vinyl Card */}
                        <div className="col-span-2 sm:col-span-1 rounded-[28px] bg-vinyl text-[#faf5eb] p-5 border-2 border-vinyl-border pop-shadow -rotate-1 animate-float-slow">
                            <div className="flex items-center justify-between mb-4">
                                <span className="px-2.5 py-1 rounded-full bg-amber-fill text-[#1b1714] text-[10px] font-extrabold uppercase tracking-wider">
                                    Now Spinning
                                </span>
                                <FiMusic className="w-4 h-4 text-[#fbbf24]" />
                            </div>
                            <div className="flex items-center gap-4">
                                <div className="w-16 h-16 rounded-full bg-gradient-to-tr from-[#ff5530] via-[#ffb703] to-[#7c3aed] flex items-center justify-center animate-vinyl shrink-0 ring-4 ring-white/10">
                                    <div className="w-5 h-5 rounded-full bg-vinyl" />
                                </div>
                                <div className="min-w-0">
                                    <p className="font-display font-bold text-base truncate">Evening Acoustic</p>
                                    <p className="text-xs text-white/65">@rohan · Audio Room</p>
                                </div>
                            </div>
                        </div>

                        {/* Quote Poster Card */}
                        <div className="col-span-2 sm:col-span-1 rounded-[28px] bg-plum-fill text-white p-5 sticker-shadow rotate-2 flex flex-col justify-between min-h-[160px]">
                            <span className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-white/75">
                                Tweet / Blog
                            </span>
                            <p className="font-display text-lg font-bold leading-snug mt-3">
                                “Good UI feels like a cozy café where ideas bounce off the walls.”
                            </p>
                            <p className="text-xs text-white/80 mt-3">@meera · 2 min read</p>
                        </div>

                        {/* Live Chat Pill Card */}
                        <div className="col-span-2 rounded-[28px] bg-surface border-2 border-line p-5 card-shadow flex flex-col sm:flex-row sm:items-center gap-4">
                            <div className="flex-1 space-y-2">
                                <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-teal">
                                    <span className="w-2 h-2 rounded-full bg-teal animate-pulse" />
                                    Live Room · B.Tech Builders
                                </span>
                                <div className="bg-subtle rounded-2xl px-4 py-2.5 text-sm font-medium text-ink">
                                    Wait—the new bento lounge & vinyl player look insane!
                                </div>
                                <div className="bg-accent-fill text-white rounded-2xl px-4 py-2.5 text-sm font-semibold ml-auto w-fit">
                                    Dropping our demo video in Cinema now
                                </div>
                            </div>
                            <div className="flex sm:flex-col items-center gap-2 shrink-0">
                                <span className="px-3 py-1.5 rounded-xl bg-amber-soft text-ink text-xs font-extrabold">
                                    ⚡ 142 Sparks
                                </span>
                                <span className="px-3 py-1.5 rounded-xl bg-teal-soft text-teal text-xs font-extrabold">
                                    Bittu Ready
                                </span>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Color-Blocked Feature Ribbon */}
                <section className="mt-16 grid sm:grid-cols-2 lg:grid-cols-5 gap-4">
                    {DECK.map((card) => {
                        const Icon = card.icon;
                        return (
                            <div
                                key={card.title}
                                className={`rounded-[26px] p-5 transition-transform hover:-translate-y-1 sticker-shadow ${card.bg}`}
                            >
                                <div className="w-10 h-10 rounded-xl bg-black/10 flex items-center justify-center mb-3.5">
                                    <Icon className="w-5 h-5" />
                                </div>
                                <h3 className="font-display text-base font-bold">{card.title}</h3>
                                <p className="mt-1.5 text-xs opacity-85 leading-relaxed">{card.desc}</p>
                            </div>
                        );
                    })}
                </section>
            </main>
        </div>
    );
}

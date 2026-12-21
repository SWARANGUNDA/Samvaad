import { Link, Navigate } from 'react-router-dom';
import {
    FiArrowRight,
    FiMessageCircle,
    FiFilm,
    FiCpu,
    FiBarChart2,
    FiShield,
    FiSun,
    FiMoon
} from 'react-icons/fi';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import BrandLogo from '../components/ui/BrandLogo';

const FEATURES = [
    {
        icon: FiFilm,
        title: 'Posts, Reels & Audio',
        desc: 'Share photos, vertical reels, music clips, and written blogs in one clean stream.',
        tone: 'bg-indigo-500/10 text-indigo-500'
    },
    {
        icon: FiMessageCircle,
        title: 'Real-Time Chat & Groups',
        desc: 'Instant Socket.IO messaging with typing indicators, read receipts, shared posts, and group controls.',
        tone: 'bg-rose-500/10 text-rose-500'
    },
    {
        icon: FiCpu,
        title: 'AI Studio (Bittu)',
        desc: 'Brainstorm viral hooks, explore trending themes, and chat with your built-in AI companion.',
        tone: 'bg-emerald-500/10 text-emerald-500'
    },
    {
        icon: FiBarChart2,
        title: 'Creator Analytics',
        desc: 'Track real views, likes, comments, shares, and engagement rate across your posts.',
        tone: 'bg-amber-500/10 text-amber-500'
    },
    {
        icon: FiShield,
        title: 'Privacy First',
        desc: 'Private accounts with real follow-request approvals, session revocation, and login activity logs.',
        tone: 'bg-sky-500/10 text-sky-500'
    }
];

export default function GetStarted() {
    const { isAuthenticated } = useAuth();
    const { isDark, toggleTheme } = useTheme();

    if (isAuthenticated) return <Navigate to="/" replace />;

    return (
        <div className="min-h-screen bg-canvas text-ink flex flex-col">
            {/* Top Bar */}
            <header className="max-w-6xl w-full mx-auto px-5 sm:px-8 h-20 flex items-center justify-between">
                <BrandLogo />
                <div className="flex items-center gap-2.5">
                    <button
                        type="button"
                        onClick={toggleTheme}
                        aria-label="Toggle theme"
                        className="w-10 h-10 rounded-full border border-line bg-surface flex items-center justify-center text-muted hover:text-ink transition"
                    >
                        {isDark ? <FiSun className="w-4 h-4" /> : <FiMoon className="w-4 h-4" />}
                    </button>
                    <Link
                        to="/login"
                        className="px-4 py-2 rounded-xl text-sm font-semibold text-ink hover:bg-subtle transition"
                    >
                        Log in
                    </Link>
                    <Link
                        to="/signup"
                        className="px-4 py-2 rounded-xl text-sm font-semibold bg-accent text-white hover:bg-accent-hover transition shadow-sm"
                    >
                        Join free
                    </Link>
                </div>
            </header>

            {/* Hero */}
            <main className="flex-1 max-w-6xl w-full mx-auto px-5 sm:px-8 py-12 sm:py-16 flex flex-col justify-center">
                <div className="grid lg:grid-cols-12 gap-12 items-center">
                    <div className="lg:col-span-7 space-y-6">
                        <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-accent-soft text-accent text-xs font-semibold tracking-wide">
                            Full-Stack Social Platform · Built with React & Node
                        </span>

                        <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight leading-[1.08]">
                            Where every{' '}
                            <span className="bg-gradient-to-r from-indigo-500 via-violet-500 to-rose-500 bg-clip-text text-transparent">
                                conversation
                            </span>{' '}
                            comes alive.
                        </h1>

                        <p className="text-base sm:text-lg text-muted max-w-xl leading-relaxed">
                            Samvaad brings photos, vertical reels, music, blogs, real-time group messaging,
                            creator analytics, and AI brainstorming into one crisp, distraction-free experience.
                        </p>

                        <div className="flex flex-wrap items-center gap-3 pt-2">
                            <Link
                                to="/signup"
                                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-2xl bg-accent text-white font-semibold text-sm hover:bg-accent-hover transition shadow-md active:scale-[0.98]"
                            >
                                Get Started
                                <FiArrowRight className="w-4 h-4" />
                            </Link>
                            <Link
                                to="/login"
                                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-2xl bg-surface border border-line text-ink font-semibold text-sm hover:bg-subtle transition"
                            >
                                I have an account
                            </Link>
                        </div>
                    </div>

                    {/* Visual Showcase Card */}
                    <div className="lg:col-span-5">
                        <div className="rounded-[32px] bg-surface border border-line p-6 card-shadow space-y-4">
                            <div className="flex items-center justify-between">
                                <div className="flex items-center gap-3">
                                    <img
                                        src="/samvaad-logo.jpg"
                                        alt="Samvaad preview"
                                        className="w-11 h-11 rounded-2xl object-cover ring-1 ring-line"
                                    />
                                    <div>
                                        <p className="text-sm font-bold text-ink">Samvaad Workspace</p>
                                        <p className="text-xs text-muted">Live · Real-time · Dark & Light</p>
                                    </div>
                                </div>
                                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-success bg-success/10 px-2.5 py-1 rounded-full">
                                    <span className="w-2 h-2 rounded-full bg-success animate-pulse" />
                                    Online
                                </span>
                            </div>

                            <div className="rounded-2xl bg-subtle p-4 space-y-2.5">
                                <div className="bg-surface border border-line rounded-2xl rounded-tl-sm px-3.5 py-2.5 text-sm text-ink max-w-[85%]">
                                    Just dropped a new reel from the campus tech fest!
                                </div>
                                <div className="bg-accent text-white rounded-2xl rounded-tr-sm px-3.5 py-2.5 text-sm max-w-[85%] ml-auto">
                                    Love the pacing—sharing it to our group right now.
                                </div>
                                <div className="bg-surface border border-line rounded-2xl rounded-tl-sm px-3.5 py-2 text-xs text-muted max-w-[75%]">
                                    Bittu AI suggested 8 fresh hooks for your follow-up blog.
                                </div>
                            </div>

                            <div className="grid grid-cols-3 gap-2.5 text-center">
                                {[
                                    ['Real-time', 'Socket.IO'],
                                    ['PostgreSQL', 'Sequelize'],
                                    ['AI Studio', 'Mistral']
                                ].map(([k, v]) => (
                                    <div key={k} className="rounded-2xl bg-subtle/70 border border-line/60 py-3 px-2">
                                        <p className="text-xs font-bold text-ink">{k}</p>
                                        <p className="text-[11px] text-muted mt-0.5">{v}</p>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>
                </div>

                {/* Feature Grid */}
                <section className="mt-16 grid sm:grid-cols-2 lg:grid-cols-5 gap-4">
                    {FEATURES.map((feat) => {
                        const Icon = feat.icon;
                        return (
                            <div
                                key={feat.title}
                                className="rounded-3xl bg-surface border border-line p-5 hover:border-accent/40 transition card-shadow"
                            >
                                <div className={`w-10 h-10 rounded-2xl flex items-center justify-center mb-3.5 ${feat.tone}`}>
                                    <Icon className="w-5 h-5" />
                                </div>
                                <h3 className="text-sm font-bold text-ink">{feat.title}</h3>
                                <p className="mt-1.5 text-xs text-muted leading-relaxed">{feat.desc}</p>
                            </div>
                        );
                    })}
                </section>
            </main>
        </div>
    );
}

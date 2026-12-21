import { useState } from 'react';
import { Link, useNavigate, useLocation, Navigate } from 'react-router-dom';
import { FiUser, FiLock, FiEye, FiEyeOff, FiSun, FiMoon, FiZap } from 'react-icons/fi';
import { apiFetch } from '../config/api';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';
import BrandLogo from '../components/ui/BrandLogo';
import Button from '../components/ui/Button';

export default function Login() {
    const { isAuthenticated, login } = useAuth();
    const { isDark, toggleTheme } = useTheme();
    const toast = useToast();
    const navigate = useNavigate();
    const location = useLocation();

    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [error, setError] = useState('');
    const [submitting, setSubmitting] = useState(false);

    if (isAuthenticated) {
        return <Navigate to={location.state?.from?.pathname || '/'} replace />;
    }

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');
        setSubmitting(true);
        try {
            const data = await apiFetch('/auth/login', {
                method: 'POST',
                body: { username: username.trim(), password },
                skipAuthRedirect: true
            });
            login(data.token, data.user);
            toast.success(`Welcome to the lounge, ${data.user.fullname || data.user.username}!`);
            navigate(location.state?.from?.pathname || '/', { replace: true });
        } catch (err) {
            setError(err.message || 'Invalid credentials');
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div className="min-h-screen studio-mesh text-ink flex flex-col">
            <header className="max-w-6xl w-full mx-auto px-5 h-20 flex items-center justify-between">
                <Link to="/get-started"><BrandLogo /></Link>
                <button
                    type="button"
                    onClick={toggleTheme}
                    aria-label="Toggle theme"
                    className="w-10 h-10 rounded-xl border-2 border-line bg-surface flex items-center justify-center text-ink hover:border-accent transition"
                >
                    {isDark ? <FiSun className="w-4 h-4 text-amber" /> : <FiMoon className="w-4 h-4 text-plum" />}
                </button>
            </header>

            <main className="flex-1 flex items-center justify-center p-5">
                <div className="w-full max-w-4xl grid md:grid-cols-12 rounded-[32px] overflow-hidden border-2 border-line bg-surface pop-shadow">
                    {/* Expressive Poster Side */}
                    <div className="hidden md:flex md:col-span-5 bg-gradient-to-br from-[#d93e1b] via-[#ea580c] to-[#f59e0b] p-8 text-white flex-col justify-between">
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-black/20 text-xs font-extrabold uppercase tracking-wider w-fit">
                            <FiZap className="w-3.5 h-3.5" /> Back in the room
                        </span>
                        <div className="space-y-3">
                            <h2 className="font-display text-3xl font-bold leading-tight">
                                Pick up the conversation right where it sparked.
                            </h2>
                            <p className="text-sm text-white/90 leading-relaxed">
                                Your essays, spinning tracks, cinema queue, and live rooms are waiting.
                            </p>
                        </div>
                        <div className="rounded-2xl bg-white/15 backdrop-blur-sm p-3.5 text-xs font-semibold">
                            Demo login: <span className="underline">demo</span> / <span className="underline">Samvaad123</span>
                        </div>
                    </div>

                    {/* Form Side */}
                    <div className="md:col-span-7 p-7 sm:p-10">
                        <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">Sign in</h1>
                        <p className="mt-1 text-sm text-muted">Enter your username or email to step inside Samvaad.</p>

                        {error && (
                            <div className="mt-5 px-4 py-3 rounded-2xl bg-accent-soft border border-accent/30 text-accent text-sm font-semibold">
                                {error}
                            </div>
                        )}

                        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
                            <div>
                                <label htmlFor="login-username" className="block text-xs font-extrabold text-muted uppercase tracking-wider mb-1.5">
                                    Username or email
                                </label>
                                <div className="relative">
                                    <FiUser className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
                                    <input
                                        id="login-username"
                                        type="text"
                                        required
                                        autoComplete="username"
                                        value={username}
                                        onChange={(e) => setUsername(e.target.value)}
                                        placeholder="demo"
                                        className="w-full pl-10 pr-4 py-3 rounded-2xl bg-subtle border-2 border-transparent focus:border-accent focus:bg-surface text-ink placeholder:text-muted text-sm font-medium outline-none transition"
                                    />
                                </div>
                            </div>

                            <div>
                                <div className="flex items-center justify-between mb-1.5">
                                    <label htmlFor="login-password" className="text-xs font-extrabold text-muted uppercase tracking-wider">
                                        Password
                                    </label>
                                    <Link to="/forgot-password" className="text-xs font-bold text-teal hover:underline">
                                        Forgot password?
                                    </Link>
                                </div>
                                <div className="relative">
                                    <FiLock className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
                                    <input
                                        id="login-password"
                                        type={showPassword ? 'text' : 'password'}
                                        required
                                        autoComplete="current-password"
                                        value={password}
                                        onChange={(e) => setPassword(e.target.value)}
                                        placeholder="Enter your password"
                                        className="w-full pl-10 pr-10 py-3 rounded-2xl bg-subtle border-2 border-transparent focus:border-accent focus:bg-surface text-ink placeholder:text-muted text-sm font-medium outline-none transition"
                                    />
                                    <button
                                        type="button"
                                        onClick={() => setShowPassword((v) => !v)}
                                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                                        className="absolute right-3 top-1/2 -translate-y-1/2 text-muted hover:text-ink"
                                    >
                                        {showPassword ? <FiEyeOff className="w-4 h-4" /> : <FiEye className="w-4 h-4" />}
                                    </button>
                                </div>
                            </div>

                            <Button type="submit" loading={submitting} size="lg" className="w-full mt-2">
                                Enter the Lounge
                            </Button>
                        </form>

                        <p className="mt-6 text-center text-sm text-muted">
                            First time here?{' '}
                            <Link to="/signup" className="font-bold text-accent hover:underline">
                                Claim your studio
                            </Link>
                        </p>
                    </div>
                </div>
            </main>
        </div>
    );
}

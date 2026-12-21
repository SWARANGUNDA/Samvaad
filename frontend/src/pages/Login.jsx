import { useState } from 'react';
import { Link, useNavigate, useLocation, Navigate } from 'react-router-dom';
import { FiUser, FiLock, FiEye, FiEyeOff, FiSun, FiMoon } from 'react-icons/fi';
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
        const dest = location.state?.from?.pathname || '/';
        return <Navigate to={dest} replace />;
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
            toast.success(`Welcome back, ${data.user.fullname || data.user.username}!`);
            const dest = location.state?.from?.pathname || '/';
            navigate(dest, { replace: true });
        } catch (err) {
            setError(err.message || 'Invalid credentials');
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div className="min-h-screen bg-canvas text-ink flex flex-col">
            <header className="max-w-6xl w-full mx-auto px-5 h-16 flex items-center justify-between">
                <Link to="/get-started"><BrandLogo /></Link>
                <button
                    type="button"
                    onClick={toggleTheme}
                    aria-label="Toggle theme"
                    className="w-9 h-9 rounded-full border border-line bg-surface flex items-center justify-center text-muted hover:text-ink transition"
                >
                    {isDark ? <FiSun className="w-4 h-4" /> : <FiMoon className="w-4 h-4" />}
                </button>
            </header>

            <main className="flex-1 flex items-center justify-center p-5">
                <div className="w-full max-w-md rounded-3xl bg-surface border border-line p-7 sm:p-8 card-shadow">
                    <div className="text-center mb-7">
                        <h1 className="font-display text-2xl font-bold tracking-tight">Welcome back</h1>
                        <p className="mt-1.5 text-sm text-muted">Sign in to continue to Samvaad</p>
                    </div>

                    {error && (
                        <div className="mb-5 px-4 py-3 rounded-2xl bg-rose-soft border border-rose/25 text-rose text-sm font-medium">
                            {error}
                        </div>
                    )}

                    <form onSubmit={handleSubmit} className="space-y-4">
                        <div>
                            <label htmlFor="login-username" className="block text-xs font-semibold text-muted uppercase tracking-wider mb-1.5">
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
                                    placeholder="e.g. demo or demo@samvaad.app"
                                    className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-subtle border border-transparent focus:border-accent focus:bg-surface text-ink placeholder:text-muted text-sm outline-none transition"
                                />
                            </div>
                        </div>

                        <div>
                            <div className="flex items-center justify-between mb-1.5">
                                <label htmlFor="login-password" className="text-xs font-semibold text-muted uppercase tracking-wider">
                                    Password
                                </label>
                                <Link to="/forgot-password" className="text-xs font-semibold text-accent hover:underline">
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
                                    className="w-full pl-10 pr-10 py-2.5 rounded-xl bg-subtle border border-transparent focus:border-accent focus:bg-surface text-ink placeholder:text-muted text-sm outline-none transition"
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
                            Sign in
                        </Button>
                    </form>

                    <p className="mt-6 text-center text-sm text-muted">
                        New to Samvaad?{' '}
                        <Link to="/signup" className="font-semibold text-accent hover:underline">
                            Create an account
                        </Link>
                    </p>
                </div>
            </main>
        </div>
    );
}

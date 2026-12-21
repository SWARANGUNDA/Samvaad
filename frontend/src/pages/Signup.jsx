import { useState } from 'react';
import { Link, useNavigate, Navigate } from 'react-router-dom';
import { FiUser, FiMail, FiLock, FiEye, FiEyeOff, FiSmile, FiSun, FiMoon } from 'react-icons/fi';
import { apiFetch } from '../config/api';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';
import BrandLogo from '../components/ui/BrandLogo';
import Button from '../components/ui/Button';

export default function Signup() {
    const { isAuthenticated, login } = useAuth();
    const { isDark, toggleTheme } = useTheme();
    const toast = useToast();
    const navigate = useNavigate();

    const [form, setForm] = useState({ fullname: '', username: '', email: '', password: '' });
    const [showPassword, setShowPassword] = useState(false);
    const [error, setError] = useState('');
    const [submitting, setSubmitting] = useState(false);

    if (isAuthenticated) return <Navigate to="/" replace />;

    const handleChange = (field) => (e) => {
        setForm((prev) => ({ ...prev, [field]: e.target.value }));
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');
        setSubmitting(true);
        try {
            const data = await apiFetch('/auth/register', {
                method: 'POST',
                body: {
                    fullname: form.fullname.trim(),
                    username: form.username.trim(),
                    email: form.email.trim(),
                    password: form.password
                },
                skipAuthRedirect: true
            });
            login(data.token, data.user);
            toast.success('Account created! Welcome to Samvaad.');
            navigate('/', { replace: true });
        } catch (err) {
            setError(err.message || 'Could not create account');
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
                        <h1 className="font-display text-2xl font-bold tracking-tight">Create your account</h1>
                        <p className="mt-1.5 text-sm text-muted">Join conversations, reels, and AI creation</p>
                    </div>

                    {error && (
                        <div className="mb-5 px-4 py-3 rounded-2xl bg-rose-soft border border-rose/25 text-rose text-sm font-medium">
                            {error}
                        </div>
                    )}

                    <form onSubmit={handleSubmit} className="space-y-4">
                        <div>
                            <label htmlFor="signup-fullname" className="block text-xs font-semibold text-muted uppercase tracking-wider mb-1.5">
                                Full name
                            </label>
                            <div className="relative">
                                <FiSmile className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
                                <input
                                    id="signup-fullname"
                                    type="text"
                                    required
                                    value={form.fullname}
                                    onChange={handleChange('fullname')}
                                    placeholder="Your name"
                                    className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-subtle border border-transparent focus:border-accent focus:bg-surface text-ink placeholder:text-muted text-sm outline-none transition"
                                />
                            </div>
                        </div>

                        <div>
                            <label htmlFor="signup-username" className="block text-xs font-semibold text-muted uppercase tracking-wider mb-1.5">
                                Username
                            </label>
                            <div className="relative">
                                <FiUser className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
                                <input
                                    id="signup-username"
                                    type="text"
                                    required
                                    autoComplete="username"
                                    value={form.username}
                                    onChange={handleChange('username')}
                                    placeholder="letters, numbers, underscores"
                                    className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-subtle border border-transparent focus:border-accent focus:bg-surface text-ink placeholder:text-muted text-sm outline-none transition"
                                />
                            </div>
                        </div>

                        <div>
                            <label htmlFor="signup-email" className="block text-xs font-semibold text-muted uppercase tracking-wider mb-1.5">
                                Email
                            </label>
                            <div className="relative">
                                <FiMail className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
                                <input
                                    id="signup-email"
                                    type="email"
                                    required
                                    autoComplete="email"
                                    value={form.email}
                                    onChange={handleChange('email')}
                                    placeholder="you@example.com"
                                    className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-subtle border border-transparent focus:border-accent focus:bg-surface text-ink placeholder:text-muted text-sm outline-none transition"
                                />
                            </div>
                        </div>

                        <div>
                            <label htmlFor="signup-password" className="block text-xs font-semibold text-muted uppercase tracking-wider mb-1.5">
                                Password
                            </label>
                            <div className="relative">
                                <FiLock className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
                                <input
                                    id="signup-password"
                                    type={showPassword ? 'text' : 'password'}
                                    required
                                    autoComplete="new-password"
                                    value={form.password}
                                    onChange={handleChange('password')}
                                    placeholder="Min 6 chars & at least 1 number"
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
                            Create account
                        </Button>
                    </form>

                    <p className="mt-6 text-center text-sm text-muted">
                        Already have an account?{' '}
                        <Link to="/login" className="font-semibold text-accent hover:underline">
                            Sign in
                        </Link>
                    </p>
                </div>
            </main>
        </div>
    );
}

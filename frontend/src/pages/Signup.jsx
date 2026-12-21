import { useState } from 'react';
import { Link, useNavigate, Navigate } from 'react-router-dom';
import { FiUser, FiMail, FiLock, FiEye, FiEyeOff, FiSmile, FiSun, FiMoon, FiStar } from 'react-icons/fi';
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

    const handleChange = (field) => (e) => setForm((prev) => ({ ...prev, [field]: e.target.value }));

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
            toast.success('Your studio is live! Welcome to Samvaad.');
            navigate('/', { replace: true });
        } catch (err) {
            setError(err.message || 'Could not create account');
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
                    className="w-10 h-10 rounded-xl border-2 border-line bg-surface flex items-center justify-center text-ink hover:border-teal transition"
                >
                    {isDark ? <FiSun className="w-4 h-4 text-amber" /> : <FiMoon className="w-4 h-4 text-plum" />}
                </button>
            </header>

            <main className="flex-1 flex items-center justify-center p-5">
                <div className="w-full max-w-4xl grid md:grid-cols-12 rounded-[32px] overflow-hidden border-2 border-line bg-surface pop-shadow">
                    <div className="hidden md:flex md:col-span-5 bg-gradient-to-br from-[#00726f] via-[#0f766e] to-[#6d28d9] p-8 text-white flex-col justify-between">
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-black/20 text-xs font-extrabold uppercase tracking-wider w-fit">
                            <FiStar className="w-3.5 h-3.5" /> Start creating
                        </span>
                        <div className="space-y-3">
                            <h2 className="font-display text-3xl font-bold leading-tight">
                                Publish posters, tracks, cinema, and real conversations.
                            </h2>
                            <p className="text-sm text-white/90 leading-relaxed">
                                One home for every creative mood—with Bittu AI right inside the lab.
                            </p>
                        </div>
                        <div className="flex flex-wrap gap-2 text-[11px] font-bold">
                            <span className="px-2.5 py-1 rounded-lg bg-white/20">Bento Lounge</span>
                            <span className="px-2.5 py-1 rounded-lg bg-white/20">Vinyl Cards</span>
                            <span className="px-2.5 py-1 rounded-lg bg-white/20">Live Rooms</span>
                        </div>
                    </div>

                    <div className="md:col-span-7 p-7 sm:p-10">
                        <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">Claim your studio</h1>
                        <p className="mt-1 text-sm text-muted">Create your Samvaad profile in under a minute.</p>

                        {error && (
                            <div className="mt-5 px-4 py-3 rounded-2xl bg-accent-soft border border-accent/30 text-accent text-sm font-semibold">
                                {error}
                            </div>
                        )}

                        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
                            <div className="grid sm:grid-cols-2 gap-3.5">
                                <div>
                                    <label htmlFor="s-name" className="block text-xs font-extrabold text-muted uppercase tracking-wider mb-1.5">Full name</label>
                                    <div className="relative">
                                        <FiSmile className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
                                        <input id="s-name" type="text" required value={form.fullname} onChange={handleChange('fullname')} placeholder="Your name" className="w-full pl-10 pr-3 py-2.5 rounded-2xl bg-subtle border-2 border-transparent focus:border-teal focus:bg-surface text-ink text-sm outline-none transition" />
                                    </div>
                                </div>
                                <div>
                                    <label htmlFor="s-user" className="block text-xs font-extrabold text-muted uppercase tracking-wider mb-1.5">Username</label>
                                    <div className="relative">
                                        <FiUser className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
                                        <input id="s-user" type="text" required value={form.username} onChange={handleChange('username')} placeholder="letters_numbers" className="w-full pl-10 pr-3 py-2.5 rounded-2xl bg-subtle border-2 border-transparent focus:border-teal focus:bg-surface text-ink text-sm outline-none transition" />
                                    </div>
                                </div>
                            </div>

                            <div>
                                <label htmlFor="s-mail" className="block text-xs font-extrabold text-muted uppercase tracking-wider mb-1.5">Email</label>
                                <div className="relative">
                                    <FiMail className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
                                    <input id="s-mail" type="email" required value={form.email} onChange={handleChange('email')} placeholder="you@example.com" className="w-full pl-10 pr-4 py-2.5 rounded-2xl bg-subtle border-2 border-transparent focus:border-teal focus:bg-surface text-ink text-sm outline-none transition" />
                                </div>
                            </div>

                            <div>
                                <label htmlFor="s-pass" className="block text-xs font-extrabold text-muted uppercase tracking-wider mb-1.5">Password</label>
                                <div className="relative">
                                    <FiLock className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
                                    <input id="s-pass" type={showPassword ? 'text' : 'password'} required value={form.password} onChange={handleChange('password')} placeholder="Min 6 chars & 1 number" className="w-full pl-10 pr-10 py-2.5 rounded-2xl bg-subtle border-2 border-transparent focus:border-teal focus:bg-surface text-ink text-sm outline-none transition" />
                                    <button type="button" onClick={() => setShowPassword((v) => !v)} aria-label="Toggle password" className="absolute right-3 top-1/2 -translate-y-1/2 text-muted hover:text-ink">
                                        {showPassword ? <FiEyeOff className="w-4 h-4" /> : <FiEye className="w-4 h-4" />}
                                    </button>
                                </div>
                            </div>

                            <Button type="submit" variant="teal" loading={submitting} size="lg" className="w-full mt-2">
                                Create Studio Account
                            </Button>
                        </form>

                        <p className="mt-6 text-center text-sm text-muted">
                            Already have one?{' '}
                            <Link to="/login" className="font-bold text-teal hover:underline">Sign in</Link>
                        </p>
                    </div>
                </div>
            </main>
        </div>
    );
}

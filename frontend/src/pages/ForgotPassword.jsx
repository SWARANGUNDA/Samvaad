import { useState } from 'react';
import { Link } from 'react-router-dom';
import { FiMail, FiCheckCircle, FiArrowLeft } from 'react-icons/fi';
import { apiFetch } from '../config/api';
import BrandLogo from '../components/ui/BrandLogo';
import Button from '../components/ui/Button';

export default function ForgotPassword() {
    const [email, setEmail] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const [message, setMessage] = useState('');
    const [error, setError] = useState('');

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');
        setSubmitting(true);
        try {
            const res = await apiFetch('/auth/forgot-password', {
                method: 'POST',
                body: { email: email.trim() },
                skipAuthRedirect: true
            });
            setMessage(res.message);
        } catch (err) {
            setError(err.message || 'Could not process request');
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div className="min-h-screen bg-canvas text-ink flex flex-col">
            <header className="max-w-6xl w-full mx-auto px-5 h-16 flex items-center">
                <Link to="/get-started"><BrandLogo /></Link>
            </header>

            <main className="flex-1 flex items-center justify-center p-5">
                <div className="w-full max-w-md rounded-3xl bg-surface border border-line p-7 sm:p-8 card-shadow">
                    <h1 className="font-display text-2xl font-bold text-center">Reset your password</h1>
                    <p className="mt-1.5 text-sm text-muted text-center">
                        Enter your account email and we will send you a password reset link.
                    </p>

                    {message ? (
                        <div className="mt-6 rounded-2xl bg-success/10 border border-success/25 p-5 text-center space-y-3">
                            <FiCheckCircle className="w-10 h-10 text-success mx-auto" />
                            <p className="text-sm text-ink leading-relaxed">{message}</p>
                            <Link to="/login" className="inline-flex items-center gap-1.5 text-sm font-semibold text-accent hover:underline">
                                <FiArrowLeft className="w-4 h-4" /> Back to sign in
                            </Link>
                        </div>
                    ) : (
                        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
                            {error && (
                                <div className="px-4 py-3 rounded-2xl bg-rose-soft border border-rose/25 text-rose text-sm font-medium">
                                    {error}
                                </div>
                            )}
                            <div>
                                <label htmlFor="reset-email" className="block text-xs font-semibold text-muted uppercase tracking-wider mb-1.5">
                                    Email address
                                </label>
                                <div className="relative">
                                    <FiMail className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
                                    <input
                                        id="reset-email"
                                        type="email"
                                        required
                                        value={email}
                                        onChange={(e) => setEmail(e.target.value)}
                                        placeholder="you@example.com"
                                        className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-subtle border border-transparent focus:border-accent focus:bg-surface text-ink placeholder:text-muted text-sm outline-none transition"
                                    />
                                </div>
                            </div>
                            <Button type="submit" loading={submitting} size="lg" className="w-full">
                                Send reset link
                            </Button>
                            <div className="text-center pt-2">
                                <Link to="/login" className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-ink transition">
                                    <FiArrowLeft className="w-4 h-4" /> Back to sign in
                                </Link>
                            </div>
                        </form>
                    )}
                </div>
            </main>
        </div>
    );
}

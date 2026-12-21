import { useState } from 'react';
import { Link, useSearchParams, useNavigate } from 'react-router-dom';
import { FiLock } from 'react-icons/fi';
import { apiFetch } from '../config/api';
import { useToast } from '../context/ToastContext';
import BrandLogo from '../components/ui/BrandLogo';
import Button from '../components/ui/Button';

export default function ResetPassword() {
    const [params] = useSearchParams();
    const token = params.get('token') || '';
    const navigate = useNavigate();
    const toast = useToast();

    const [password, setPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [error, setError] = useState('');
    const [submitting, setSubmitting] = useState(false);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');
        if (!token) {
            setError('Missing reset token in URL.');
            return;
        }
        if (password !== confirmPassword) {
            setError('Passwords do not match.');
            return;
        }
        setSubmitting(true);
        try {
            const res = await apiFetch('/auth/reset-password', {
                method: 'POST',
                body: { token, newPassword: password },
                skipAuthRedirect: true
            });
            toast.success(res.message);
            navigate('/login', { replace: true });
        } catch (err) {
            setError(err.message || 'Could not reset password');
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
                    <h1 className="font-display text-2xl font-bold text-center">Choose a new password</h1>
                    <p className="mt-1.5 text-sm text-muted text-center">
                        Use at least 6 characters including one number.
                    </p>

                    {error && (
                        <div className="mt-5 px-4 py-3 rounded-2xl bg-rose-soft border border-rose/25 text-rose text-sm font-medium">
                            {error}
                        </div>
                    )}

                    <form onSubmit={handleSubmit} className="mt-6 space-y-4">
                        <div>
                            <label htmlFor="new-pw" className="block text-xs font-semibold text-muted uppercase tracking-wider mb-1.5">
                                New password
                            </label>
                            <div className="relative">
                                <FiLock className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
                                <input
                                    id="new-pw"
                                    type="password"
                                    required
                                    value={password}
                                    onChange={(e) => setPassword(e.target.value)}
                                    className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-subtle border border-transparent focus:border-accent focus:bg-surface text-ink text-sm outline-none transition"
                                />
                            </div>
                        </div>
                        <div>
                            <label htmlFor="confirm-pw" className="block text-xs font-semibold text-muted uppercase tracking-wider mb-1.5">
                                Confirm password
                            </label>
                            <div className="relative">
                                <FiLock className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
                                <input
                                    id="confirm-pw"
                                    type="password"
                                    required
                                    value={confirmPassword}
                                    onChange={(e) => setConfirmPassword(e.target.value)}
                                    className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-subtle border border-transparent focus:border-accent focus:bg-surface text-ink text-sm outline-none transition"
                                />
                            </div>
                        </div>
                        <Button type="submit" loading={submitting} size="lg" className="w-full">
                            Update password
                        </Button>
                    </form>
                </div>
            </main>
        </div>
    );
}

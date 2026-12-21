import { Link } from 'react-router-dom';
import { FiCompass } from 'react-icons/fi';

export default function NotFound() {
    return (
        <div className="min-h-screen bg-canvas text-ink flex items-center justify-center p-6">
            <div className="max-w-md w-full rounded-3xl bg-surface border border-line p-10 text-center card-shadow">
                <div className="w-16 h-16 mx-auto rounded-2xl bg-accent-soft text-accent flex items-center justify-center mb-5">
                    <FiCompass className="w-8 h-8" />
                </div>
                <p className="text-xs font-bold uppercase tracking-widest text-accent">404</p>
                <h1 className="mt-2 font-display text-2xl font-bold">Page not found</h1>
                <p className="mt-2 text-sm text-muted leading-relaxed">
                    The page you are looking for does not exist or may have moved.
                </p>
                <Link
                    to="/"
                    className="mt-6 inline-flex items-center justify-center px-5 py-2.5 rounded-xl bg-accent-fill text-white text-sm font-semibold hover:bg-accent-fill-hover transition"
                >
                    Back to Feed
                </Link>
            </div>
        </div>
    );
}

import { Component } from 'react';
import { FiAlertTriangle, FiRefreshCw } from 'react-icons/fi';

export default class ErrorBoundary extends Component {
    constructor(props) {
        super(props);
        this.state = { hasError: false, error: null };
    }

    static getDerivedStateFromError(error) {
        return { hasError: true, error };
    }

    render() {
        if (this.state.hasError) {
            return (
                <div className="min-h-screen bg-canvas text-ink flex items-center justify-center p-6">
                    <div className="max-w-md w-full rounded-3xl bg-surface border border-line p-8 text-center card-shadow">
                        <div className="w-14 h-14 mx-auto rounded-2xl bg-rose-soft text-rose flex items-center justify-center mb-4">
                            <FiAlertTriangle className="w-7 h-7" />
                        </div>
                        <h1 className="text-xl font-bold font-display">Something went wrong</h1>
                        <p className="mt-2 text-sm text-muted leading-relaxed">
                            {this.state.error?.message || 'An unexpected error interrupted this screen.'}
                        </p>
                        <div className="mt-6 flex items-center justify-center gap-3">
                            <button
                                type="button"
                                onClick={() => this.setState({ hasError: false, error: null })}
                                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-accent-fill text-white text-sm font-semibold hover:bg-accent-fill-hover transition"
                            >
                                <FiRefreshCw className="w-4 h-4" />
                                Try again
                            </button>
                            <button
                                type="button"
                                onClick={() => {
                                    this.setState({ hasError: false, error: null });
                                    window.location.assign('/');
                                }}
                                className="px-4 py-2 rounded-xl bg-subtle text-ink text-sm font-semibold hover:opacity-85 transition"
                            >
                                Go home
                            </button>
                        </div>
                    </div>
                </div>
            );
        }
        return this.props.children;
    }
}

import { createContext, useContext, useState, useCallback, useRef } from 'react';
import { FiCheckCircle, FiAlertCircle, FiInfo, FiX } from 'react-icons/fi';

const ToastContext = createContext(null);

export const ToastProvider = ({ children }) => {
    const [toasts, setToasts] = useState([]);
    const [dialog, setDialog] = useState(null);
    const idRef = useRef(0);

    const dismissToast = useCallback((id) => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
    }, []);

    const toast = useCallback((message, type = 'info', duration = 3500) => {
        const id = ++idRef.current;
        setToasts((prev) => [...prev.slice(-4), { id, message, type }]);
        if (duration > 0) {
            setTimeout(() => dismissToast(id), duration);
        }
        return id;
    }, [dismissToast]);

    const confirm = useCallback(({
        title = 'Are you sure?',
        message = 'This action cannot be undone.',
        confirmLabel = 'Confirm',
        cancelLabel = 'Cancel',
        danger = false
    }) => {
        return new Promise((resolve) => {
            setDialog({ title, message, confirmLabel, cancelLabel, danger, resolve });
        });
    }, []);

    const handleDialog = (result) => {
        if (dialog?.resolve) dialog.resolve(result);
        setDialog(null);
    };

    const api = {
        toast,
        success: (msg, dur) => toast(msg, 'success', dur),
        error: (msg, dur) => toast(msg, 'error', dur ?? 4500),
        info: (msg, dur) => toast(msg, 'info', dur),
        confirm
    };

    return (
        <ToastContext.Provider value={api}>
            {children}

            {/* Toast Stack */}
            <div
                aria-live="polite"
                className="fixed bottom-20 md:bottom-6 right-4 z-[9999] flex flex-col gap-2 w-[min(360px,calc(100vw-2rem))] pointer-events-none"
            >
                {toasts.map((t) => (
                    <div
                        key={t.id}
                        className={`pointer-events-auto animate-toast-in flex items-start gap-3 px-4 py-3 rounded-2xl border pop-shadow bg-elevated text-ink text-sm font-medium ${
                            t.type === 'error'
                                ? 'border-danger/40'
                                : t.type === 'success'
                                    ? 'border-success/40'
                                    : 'border-line'
                        }`}
                    >
                        {t.type === 'success' && <FiCheckCircle className="w-5 h-5 text-success shrink-0 mt-0.5" />}
                        {t.type === 'error' && <FiAlertCircle className="w-5 h-5 text-danger shrink-0 mt-0.5" />}
                        {t.type === 'info' && <FiInfo className="w-5 h-5 text-accent shrink-0 mt-0.5" />}
                        <span className="flex-1 leading-snug">{t.message}</span>
                        <button
                            type="button"
                            onClick={() => dismissToast(t.id)}
                            aria-label="Dismiss notification"
                            className="text-muted hover:text-ink transition-colors p-0.5"
                        >
                            <FiX className="w-4 h-4" />
                        </button>
                    </div>
                ))}
            </div>

            {/* Confirmation Modal */}
            {dialog && (
                <div
                    className="fixed inset-0 z-[10000] flex items-center justify-center p-4 bg-black/55 backdrop-blur-sm"
                    role="alertdialog"
                    aria-modal="true"
                    aria-labelledby="confirm-dialog-title"
                    onClick={() => handleDialog(false)}
                >
                    <div
                        className="animate-modal-in w-full max-w-sm rounded-3xl bg-elevated border border-line p-6 pop-shadow"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <h3 id="confirm-dialog-title" className="text-lg font-bold text-ink">
                            {dialog.title}
                        </h3>
                        <p className="mt-2 text-sm text-muted leading-relaxed">
                            {dialog.message}
                        </p>
                        <div className="mt-6 flex items-center justify-end gap-2.5">
                            <button
                                type="button"
                                onClick={() => handleDialog(false)}
                                className="px-4 py-2 rounded-xl text-sm font-semibold bg-subtle text-ink hover:opacity-85 transition"
                            >
                                {dialog.cancelLabel}
                            </button>
                            <button
                                type="button"
                                onClick={() => handleDialog(true)}
                                className={`px-4 py-2 rounded-xl text-sm font-semibold text-white transition ${
                                    dialog.danger
                                        ? 'bg-[#b91c1c] hover:opacity-90'
                                        : 'bg-accent-fill hover:bg-accent-fill-hover'
                                }`}
                            >
                                {dialog.confirmLabel}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </ToastContext.Provider>
    );
};

// eslint-disable-next-line react-refresh/only-export-components
export const useToast = () => useContext(ToastContext);

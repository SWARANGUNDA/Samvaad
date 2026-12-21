import { useEffect } from 'react';
import { FiX } from 'react-icons/fi';

export default function Modal({
    open = true,
    onClose,
    title,
    subtitle,
    maxWidth = 'max-w-lg',
    children,
    padding = true
}) {
    useEffect(() => {
        if (!open) return;
        const onKeyDown = (e) => {
            if (e.key === 'Escape') onClose?.();
        };
        const prevOverflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        window.addEventListener('keydown', onKeyDown);
        return () => {
            document.body.style.overflow = prevOverflow;
            window.removeEventListener('keydown', onKeyDown);
        };
    }, [open, onClose]);

    if (!open) return null;

    return (
        <div
            className="fixed inset-0 z-[9000] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
            role="dialog"
            aria-modal="true"
            aria-label={title || 'Dialog'}
            onClick={onClose}
        >
            <div
                className={`animate-modal-in w-full ${maxWidth} max-h-[92vh] flex flex-col rounded-3xl bg-surface border border-line pop-shadow overflow-hidden`}
                onClick={(e) => e.stopPropagation()}
            >
                {(title || onClose) && (
                    <div className="flex items-center justify-between px-5 py-4 border-b border-line shrink-0">
                        <div className="min-w-0">
                            {title && <h2 className="text-base font-bold text-ink truncate">{title}</h2>}
                            {subtitle && <p className="text-xs text-muted truncate mt-0.5">{subtitle}</p>}
                        </div>
                        {onClose && (
                            <button
                                type="button"
                                onClick={onClose}
                                aria-label="Close dialog"
                                className="w-8 h-8 rounded-full flex items-center justify-center text-muted hover:text-ink hover:bg-subtle transition"
                            >
                                <FiX className="w-5 h-5" />
                            </button>
                        )}
                    </div>
                )}
                <div className={`flex-1 overflow-y-auto ${padding ? 'p-5' : ''}`}>
                    {children}
                </div>
            </div>
        </div>
    );
}

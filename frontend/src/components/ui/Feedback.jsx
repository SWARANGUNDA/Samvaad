import Button from './Button';

export function Spinner({ size = 'md', label = '' }) {
    const dims = size === 'sm' ? 'w-5 h-5 border-2' : size === 'lg' ? 'w-10 h-10 border-[3px]' : 'w-7 h-7 border-2';
    return (
        <div className="flex flex-col items-center justify-center gap-3 py-8 text-muted">
            <span className={`${dims} rounded-full border-line border-t-accent animate-spin`} />
            {label && <span className="text-sm font-medium">{label}</span>}
        </div>
    );
}

export function EmptyState({ icon, title, description, actionLabel, onAction }) {
    return (
        <div className="flex flex-col items-center justify-center text-center px-6 py-14 rounded-3xl border border-dashed border-line bg-surface/60">
            {icon && (
                <div className="w-14 h-14 rounded-2xl bg-accent-soft text-accent flex items-center justify-center mb-4 text-2xl">
                    {icon}
                </div>
            )}
            <h3 className="text-base font-bold text-ink">{title}</h3>
            {description && <p className="mt-1.5 text-sm text-muted max-w-sm leading-relaxed">{description}</p>}
            {actionLabel && onAction && (
                <Button onClick={onAction} className="mt-5">
                    {actionLabel}
                </Button>
            )}
        </div>
    );
}

export function PostSkeleton() {
    return (
        <div className="rounded-3xl bg-surface border border-line p-4 space-y-4 animate-pulse card-shadow">
            <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-subtle" />
                <div className="space-y-2 flex-1">
                    <div className="h-3.5 w-32 rounded-full bg-subtle" />
                    <div className="h-2.5 w-20 rounded-full bg-subtle" />
                </div>
            </div>
            <div className="h-72 rounded-2xl bg-subtle" />
            <div className="space-y-2">
                <div className="h-3 w-28 rounded-full bg-subtle" />
                <div className="h-3 w-3/4 rounded-full bg-subtle" />
            </div>
        </div>
    );
}

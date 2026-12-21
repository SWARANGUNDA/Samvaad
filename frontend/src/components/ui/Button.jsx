export default function Button({
    variant = 'primary',
    size = 'md',
    className = '',
    type = 'button',
    disabled = false,
    loading = false,
    children,
    ...props
}) {
    const variants = {
        primary: 'bg-accent text-white hover:bg-accent-hover shadow-sm',
        secondary: 'bg-subtle text-ink hover:bg-line/70',
        outline: 'border border-line text-ink hover:bg-subtle',
        ghost: 'text-muted hover:text-ink hover:bg-subtle',
        danger: 'bg-danger text-white hover:opacity-90'
    };

    const sizes = {
        sm: 'px-3 py-1.5 text-xs rounded-lg gap-1.5',
        md: 'px-4 py-2 text-sm rounded-xl gap-2',
        lg: 'px-5 py-2.5 text-sm rounded-xl gap-2'
    };

    return (
        <button
            type={type}
            disabled={disabled || loading}
            className={`inline-flex items-center justify-center font-semibold transition-all active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed ${variants[variant] || variants.primary} ${sizes[size] || sizes.md} ${className}`}
            {...props}
        >
            {loading && (
                <span className="w-4 h-4 rounded-full border-2 border-current border-t-transparent animate-spin" />
            )}
            {children}
        </button>
    );
}

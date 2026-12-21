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
        primary: 'bg-accent-fill text-white hover:bg-accent-fill-hover sticker-shadow active:translate-y-[2px] active:shadow-none',
        teal: 'bg-teal-fill text-white hover:opacity-92 sticker-shadow active:translate-y-[2px] active:shadow-none',
        plum: 'bg-plum-fill text-white hover:opacity-92 sticker-shadow active:translate-y-[2px] active:shadow-none',
        secondary: 'bg-subtle text-ink hover:bg-line/70 border border-line/70',
        outline: 'border-2 border-line bg-surface text-ink hover:border-accent hover:text-accent',
        ghost: 'text-muted hover:text-ink hover:bg-subtle',
        danger: 'bg-[#b91c1c] text-white hover:opacity-90 sticker-shadow'
    };

    const sizes = {
        sm: 'px-3 py-1.5 text-xs rounded-xl gap-1.5',
        md: 'px-4 py-2 text-sm rounded-2xl gap-2',
        lg: 'px-6 py-3 text-sm rounded-2xl gap-2'
    };

    return (
        <button
            type={type}
            disabled={disabled || loading}
            className={`inline-flex items-center justify-center font-bold transition-all disabled:opacity-50 disabled:cursor-not-allowed disabled:shadow-none ${variants[variant] || variants.primary} ${sizes[size] || sizes.md} ${className}`}
            {...props}
        >
            {loading && (
                <span className="w-4 h-4 rounded-full border-2 border-current border-t-transparent animate-spin" />
            )}
            {children}
        </button>
    );
}

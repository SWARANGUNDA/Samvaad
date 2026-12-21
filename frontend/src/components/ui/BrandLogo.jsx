export default function BrandLogo({ compact = false, className = '' }) {
    return (
        <div className={`inline-flex items-center gap-2.5 select-none ${className}`}>
            <img
                src="/samvaad-logo.jpg"
                alt="Samvaad"
                className="w-9 h-9 rounded-xl object-cover ring-1 ring-line shadow-sm shrink-0"
            />
            {!compact && (
                <span className="font-display font-extrabold text-xl tracking-tight text-ink">
                    Samvaad
                </span>
            )}
        </div>
    );
}

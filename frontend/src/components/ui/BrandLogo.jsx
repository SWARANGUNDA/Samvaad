export default function BrandLogo({ compact = false, className = '' }) {
    return (
        <div className={`inline-flex items-center gap-2.5 select-none ${className}`}>
            <div className="relative shrink-0">
                <img
                    src="/samvaad-logo.jpg"
                    alt="Samvaad"
                    className="w-9 h-9 rounded-xl object-cover ring-2 ring-accent/40 shadow-sm -rotate-3 hover:rotate-0 transition-transform"
                />
                <span className="absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full bg-teal ring-2 ring-surface" />
            </div>
            {!compact && (
                <div className="flex flex-col leading-none">
                    <span className="font-display font-bold text-xl tracking-tight text-ink">
                        samvaad<span className="text-accent">.</span>
                    </span>
                    <span className="text-[9px] font-bold uppercase tracking-[0.2em] text-teal mt-0.5">
                        dialogue lounge
                    </span>
                </div>
            )}
        </div>
    );
}

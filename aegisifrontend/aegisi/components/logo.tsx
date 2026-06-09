"use client"

export function Logo({ className = "" }: { className?: string }) {
  return (
    <div className={`flex items-center gap-2 ${className}`}>
      <div className="relative w-10 h-10 transition-transform hover:scale-105">
        <div className="absolute inset-0 rounded-lg border-2 border-primary" />
        <div className="absolute inset-1 bg-gradient-to-br from-primary/30 to-accent/20 rounded flex items-center justify-center">
          <svg
            viewBox="0 0 24 24"
            className="w-5 h-5 text-primary"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            aria-hidden
          >
            <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
            <path d="M12 8v4m0 4h.01" />
          </svg>
        </div>
      </div>

      <div className="flex flex-col">
        <span className="text-xl font-bold tracking-tight text-foreground">
          Aegis<span className="text-primary">IQ</span>
        </span>
        <span className="text-[10px] font-mono text-muted-foreground tracking-widest uppercase">
          On-Chain Intelligence
        </span>
      </div>
    </div>
  )
}

"use client"

/** Lightweight static background — no JS animation loop */
export function AnimatedBackground() {
  return (
    <div className="fixed inset-0 overflow-hidden pointer-events-none" aria-hidden>
      <div className="absolute inset-0 bg-gradient-to-br from-background via-background to-primary/5" />
      <div className="absolute inset-0 grid-pattern opacity-80" />
      <div className="absolute inset-0 landing-glow" />
    </div>
  )
}

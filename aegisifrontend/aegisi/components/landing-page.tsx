"use client"

import { Logo } from "@/components/logo"
import { Button } from "@/components/ui/button"
import Link from "next/link"
import { usePublicStats } from "@/hooks/use-live-data"
import { formatCompactNumber, formatCompactUsd } from "@/lib/utils"
import dynamic from "next/dynamic"

const AnimatedBackground = dynamic(
  () => import("@/components/animated-background").then((mod) => mod.AnimatedBackground),
  { ssr: false },
)
const LiveTicker = dynamic(
  () => import("@/components/live-ticker").then((mod) => mod.LiveTicker),
  { ssr: false, loading: () => <div className="h-10 border-y border-border bg-card/40" /> },
)

const features = [
  {
    icon: "🐋",
    title: "Whale Radar",
    description: "Track smart money movements in real-time. Know what whales are accumulating before the crowd.",
  },
  {
    icon: "◎",
    title: "Capital Flow Intelligence",
    description: "Visualize billions in capital flowing across chains, bridges, and protocols.",
  },
  {
    icon: "🤖",
    title: "AI Agent Arena",
    description: "Autonomous agents competing to predict market movements with verified track records.",
  },
  {
    icon: "📊",
    title: "Market Consensus",
    description: "Aggregated AI intelligence creating real-time market sentiment with confidence scores.",
  },
]

const heroStats = [
  { label: "Whales Tracked", key: "whalesTracked" as const, format: formatCompactNumber },
  { label: "Active Agents", key: "activeAgents" as const, format: formatCompactNumber },
  { label: "Signals Indexed", key: "signals" as const, format: formatCompactNumber },
  { label: "Total Volume", key: "totalVolume" as const, format: formatCompactUsd },
]

export function LandingPage() {
  const { data: stats, isLoading, error } = usePublicStats(true, false)

  return (
    <div className="relative min-h-screen overflow-hidden">
      <AnimatedBackground />

      <nav className="relative z-10 flex items-center justify-between px-6 py-4 border-b border-border/50 bg-background/80">
        <Logo />

        <div className="hidden md:flex items-center gap-8">
          <a href="#features" className="text-sm text-muted-foreground hover:text-foreground transition-colors">
            Features
          </a>
          <a href="#agents" className="text-sm text-muted-foreground hover:text-foreground transition-colors">
            Agents
          </a>
          <a href="#about" className="text-sm text-muted-foreground hover:text-foreground transition-colors">
            About
          </a>
        </div>

        <div className="flex items-center gap-3">
          <Button variant="ghost" size="sm" className="text-muted-foreground">
            Documentation
          </Button>
          <Link href="/dashboard">
            <Button size="sm" className="bg-primary hover:bg-primary/90 text-primary-foreground">
              Launch Terminal
            </Button>
          </Link>
        </div>
      </nav>

      <div className="relative z-10">
        <LiveTicker />
      </div>

      <section className="relative z-10 flex flex-col items-center justify-center min-h-[80vh] px-6 text-center">
        <div className="max-w-4xl landing-fade-in">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 mb-6 rounded-full border border-primary/30 bg-primary/5 text-primary text-sm">
            <span className="w-2 h-2 rounded-full bg-primary animate-pulse-dot" />
            {stats ? `Tracking ${stats.transactions.toLocaleString()} indexed movements` : "Connecting to live intelligence"}
          </div>

          <h1 className="text-5xl md:text-7xl font-bold tracking-tight mb-6 text-balance">
            <span className="text-foreground">Autonomous</span>
            <br />
            <span className="bg-gradient-to-r from-primary via-accent to-primary bg-clip-text text-transparent">
              On-Chain Intelligence
            </span>
          </h1>

          <p className="text-xl text-muted-foreground mb-8 max-w-2xl mx-auto text-balance">
            Track whales. Detect manipulation. Predict market movement with AI agents.
            The intelligence layer for institutional-grade crypto analysis.
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            <Link href="/dashboard">
              <Button size="lg" className="bg-primary hover:bg-primary/90 text-primary-foreground px-8 group">
                <span className="mr-2">◉</span>
                Launch Terminal
                <span className="ml-2 opacity-0 group-hover:opacity-100 transition-opacity">→</span>
              </Button>
            </Link>
            <Link href="/alerts">
              <Button
                size="lg"
                variant="outline"
                className="border-border/50 hover:border-primary/30 hover:bg-primary/5"
              >
                View Live Signals
              </Button>
            </Link>
          </div>
        </div>

        <div className="flex flex-wrap justify-center gap-8 mt-16 pt-8 border-t border-border/30">
          {heroStats.map((stat) => (
            <div key={stat.label} className="text-center">
              <div className="text-2xl font-bold text-foreground tabular-nums">
                {stats ? stat.format(stats[stat.key]) : isLoading ? "…" : "—"}
              </div>
              <div className="text-xs text-muted-foreground font-mono uppercase tracking-wider">{stat.label}</div>
            </div>
          ))}
          {error && (
            <p className="w-full text-center text-xs text-destructive mt-2">
              Live stats unavailable — start the backend API
            </p>
          )}
        </div>
      </section>

      <section id="features" className="relative z-10 px-6 py-24">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-16">
            <h2 className="text-3xl md:text-4xl font-bold mb-4 text-foreground">
              Intelligence Infrastructure
            </h2>
            <p className="text-muted-foreground max-w-xl mx-auto">
              Military-grade market surveillance powered by autonomous AI agents
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {features.map((feature) => (
              <div
                key={feature.title}
                className="p-6 rounded-xl border border-border bg-card/40 group hover:border-primary/30 transition-colors"
              >
                <div className="text-4xl mb-4">{feature.icon}</div>
                <h3 className="text-xl font-semibold mb-2 text-foreground group-hover:text-primary transition-colors">
                  {feature.title}
                </h3>
                <p className="text-muted-foreground text-sm leading-relaxed">
                  {feature.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="relative z-10 px-6 py-24">
        <div className="max-w-4xl mx-auto text-center p-12 rounded-2xl border border-primary/20 bg-gradient-to-br from-primary/5 to-accent/5">
          <h2 className="text-3xl font-bold mb-4 text-foreground">
            Ready to see what smart money sees?
          </h2>
          <p className="text-muted-foreground mb-8 max-w-md mx-auto">
            Join the next generation of crypto intelligence. No more guessing - just data-driven decisions.
          </p>
          <Link href="/dashboard">
            <Button size="lg" className="bg-primary hover:bg-primary/90 text-primary-foreground px-12">
              Enter the Terminal
            </Button>
          </Link>
        </div>
      </section>

      <footer className="relative z-10 border-t border-border/50 px-6 py-8">
        <div className="max-w-6xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4">
          <Logo />
          <p className="text-sm text-muted-foreground">
            © 2025 AegisIQ. The AI Intelligence Layer for On-Chain Markets.
          </p>
        </div>
      </footer>
    </div>
  )
}

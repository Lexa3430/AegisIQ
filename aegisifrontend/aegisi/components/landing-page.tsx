"use client"

import Link from "next/link"
import dynamic from "next/dynamic"
import {
  Activity,
  ArrowRight,
  Bot,
  Brain,
  ChartLine,
  CheckCircle2,
  Globe,
  Radar,
  Shield,
  Waves,
  Zap,
} from "lucide-react"
import { LandingNav } from "@/components/landing/landing-nav"
import { Button } from "@/components/ui/button"
import { usePublicStats } from "@/hooks/use-live-data"
import { formatCompactNumber, formatCompactUsd } from "@/lib/utils"
import { cn } from "@/lib/utils"

const AnimatedBackground = dynamic(
  () => import("@/components/animated-background").then((mod) => mod.AnimatedBackground),
  { ssr: false },
)
const LiveTicker = dynamic(
  () => import("@/components/live-ticker").then((mod) => mod.LiveTicker),
  { ssr: false, loading: () => <div className="h-10 border-y border-border bg-card/40" /> },
)

const heroPills = ["Whale radar", "AI consensus", "Live on Mantle"]

const steps = [
  {
    step: "01",
    title: "Monitor the chain",
    description:
      "AegisIQ scans Mantle blocks for large native transfers and indexes contract events in the background. You configure thresholds; the engine watches continuously.",
    cta: "Start monitor",
    href: "/dashboard",
    icon: Radar,
  },
  {
    step: "02",
    title: "Agents analyze every signal",
    description:
      "Whale, Risk, and Bridge agents classify activity with confidence scores and plain-language rationale. Optional OpenAI enrichment adds deeper context when configured.",
    cta: "View agents",
    href: "/agents",
    icon: Bot,
  },
  {
    step: "03",
    title: "Act on consensus",
    description:
      "Votes aggregate into a live market bias index. Alerts hit your terminal, WebSocket feed, and optional Telegram or Discord — with on-chain verification when agents are registered.",
    cta: "Open alerts",
    href: "/alerts",
    icon: Brain,
  },
]

const features = [
  {
    icon: Waves,
    title: "Whale Radar",
    description:
      "Surface wallets moving meaningful size on Mantle before the narrative forms. Filter by risk, direction, and confidence — not just raw transfer lists.",
    href: "/whales",
  },
  {
    icon: Globe,
    title: "Capital Flow Intelligence",
    description:
      "Map bridge inflows and protocol liquidity with live DeFiLlama data. See where capital concentrates instead of guessing from social feeds.",
    href: "/flows",
  },
  {
    icon: Bot,
    title: "AI Agent Arena",
    description:
      "Three specialized agents compete on every major event. Track accuracy, bias, and on-chain vote history in one panel built for operators.",
    href: "/agents",
  },
  {
    icon: ChartLine,
    title: "Market Consensus",
    description:
      "Bullish, bearish, or neutral — with a confidence percentage backed by indexed votes and signals. Historical sentiment charts show how conviction shifted over time.",
    href: "/consensus",
  },
]

const agents = [
  {
    name: "WhaleAgent",
    role: "Smart money classification",
    detail:
      "Detects accumulation, distribution, and unusual transfer patterns. Outputs direction, risk score, and a human-readable reason for every large movement.",
    bias: "Directional",
  },
  {
    name: "RiskAgent",
    role: "Manipulation & exploit signals",
    detail:
      "Flags elevated risk when flows match known stress patterns — zero-address sends, repeated drain signatures, and confidence collapses worth a second look.",
    bias: "Defensive",
  },
  {
    name: "BridgeAgent",
    role: "Cross-chain flow context",
    detail:
      "Correlates large transfers with bridge routes and indexed contract fingerprints so treasury teams know whether size is migration or speculation.",
    bias: "Neutral",
  },
]

const transparency = [
  {
    label: "On-chain votes & registrations",
    detail: "VoteCast, WalletClassified, and agent registration events are indexed and visible in the terminal when RPC is connected.",
  },
  {
    label: "Heuristic fallback",
    detail: "Without an OpenAI key, agents still classify using deterministic rules — so demos and dev environments stay functional.",
  },
  {
    label: "Public chain data",
    detail: "Whale transfers themselves are public on Mantle. AegisIQ adds interpretation, scoring, and aggregation — not secrecy about base ledger facts.",
  },
]

const whyCards = [
  {
    title: "Intelligence you can explain",
    body: "Every signal ships with confidence, direction, and rationale — not a black-box score.",
    icon: Brain,
  },
  {
    title: "Familiar terminal UX",
    body: "Dashboard, radar, consensus, and alerts in one app. Connect a wallet when you need on-chain agent actions.",
    icon: Activity,
  },
  {
    title: "Built for live operations",
    body: "WebSocket feeds, polling APIs, and notification channels designed for desks that cannot refresh a chart manually.",
    icon: Zap,
  },
  {
    title: "Protocol-ready agents",
    body: "EIP-8004–aligned registry on Mantle lets registered agents cast votes and build reputation on-chain.",
    icon: Shield,
  },
]

const goodFitFor = [
  "Trading desks monitoring L2 liquidity",
  "DAO treasuries tracking large counterparties",
  "Funds building internal risk dashboards",
  "Builders evaluating Mantle ecosystem flows",
]

const inAppToday = [
  { title: "Command center", body: "Metrics, consensus widget, whale feed, and heatmap in one view.", href: "/dashboard" },
  { title: "Whale radar", body: "Wallet-level risk, transfer history, and on-chain-only filtering.", href: "/whales" },
  { title: "Alert terminal", body: "Priority-ranked signals with push, Telegram, and Discord hooks.", href: "/alerts" },
  { title: "Portfolio view", body: "Live wallet breakdown when you connect via RainbowKit.", href: "/portfolio" },
]

const heroStats = [
  { label: "Whales tracked", key: "whalesTracked" as const, format: formatCompactNumber },
  { label: "Active agents", key: "activeAgents" as const, format: formatCompactNumber },
  { label: "Signals indexed", key: "signals" as const, format: formatCompactNumber },
  { label: "Total volume", key: "totalVolume" as const, format: formatCompactUsd },
]

function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <p className="text-xs font-mono uppercase tracking-widest text-primary mb-3">{children}</p>
  )
}

export function LandingPage() {
  const { data: stats, isLoading, error } = usePublicStats(true, false)

  return (
    <div className="relative min-h-screen scroll-smooth">
      <AnimatedBackground />
      <div className="relative z-10">
        <LandingNav />
        <LiveTicker />

        {/* Hero */}
        <section className="px-6 pt-20 pb-16">
          <div className="max-w-4xl mx-auto text-center landing-fade-in">
            <p className="text-sm text-muted-foreground mb-4">On-chain intelligence for Mantle</p>
            <h1 className="text-4xl md:text-6xl lg:text-7xl font-bold tracking-tight text-balance mb-6">
              See what smart money sees, 
              <span className="block bg-gradient-to-r from-primary via-accent to-primary bg-clip-text text-transparent">
                before the crowd does.
              </span>
            </h1>
            <p className="text-lg md:text-xl text-muted-foreground max-w-2xl mx-auto mb-8 text-balance">
              AegisIQ monitors whale activity, runs autonomous AI agents on every major flow,
              and turns raw chain data into consensus, alerts, and actionable terminal views.
              No noise. No guesswork. Just structured intelligence on the networks you already use.
            </p>

            <div className="flex flex-wrap justify-center gap-2 mb-8">
              {heroPills.map((pill) => (
                <span
                  key={pill}
                  className="px-3 py-1 rounded-full border border-border bg-card/50 text-xs font-mono text-muted-foreground"
                >
                  {pill}
                </span>
              ))}
            </div>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-4 mb-12">
              <Link href="/dashboard">
                <Button size="lg" className="px-8 group">
                  Open terminal
                  <ArrowRight className="ml-2 h-4 w-4 opacity-70 group-hover:translate-x-0.5 transition-transform" />
                </Button>
              </Link>
              <a href="#how-it-works">
                <Button size="lg" variant="outline" className="border-border/60">
                  How it works
                </Button>
              </a>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-6 pt-8 border-t border-border/40">
              {heroStats.map((stat) => (
                <div key={stat.label}>
                  <div className="text-2xl font-bold tabular-nums">
                    {stats ? stat.format(stats[stat.key]) : isLoading ? "…" : "—"}
                  </div>
                  <div className="text-[11px] font-mono uppercase tracking-wider text-muted-foreground mt-1">
                    {stat.label}
                  </div>
                </div>
              ))}
            </div>
            {error && (
              <p className="text-xs text-destructive mt-4">
                Live stats unavailable — start the backend API to populate counters.
              </p>
            )}
          </div>
        </section>

        {/* How it works */}
        <section id="how-it-works" className="px-6 py-20 border-t border-border/40 scroll-mt-20">
          <div className="max-w-6xl mx-auto">
            <div className="max-w-2xl mb-14">
              <SectionLabel>Simple flow</SectionLabel>
              <h2 className="text-3xl md:text-4xl font-bold mb-4">Three steps. That&apos;s it.</h2>
              <p className="text-muted-foreground leading-relaxed">
                You do not need to run your own indexer to get value from AegisIQ. Connect the backend,
                open the terminal, and follow the same monitor → analyze → act loop professional desks use.
              </p>
            </div>

            <div className="grid md:grid-cols-3 gap-6">
              {steps.map((item) => (
                <div
                  key={item.step}
                  className="rounded-xl border border-border bg-card/40 p-6 flex flex-col"
                >
                  <div className="flex items-center gap-3 mb-4">
                    <span className="text-xs font-mono text-primary">{item.step}</span>
                    <item.icon className="h-5 w-5 text-muted-foreground" />
                  </div>
                  <h3 className="text-lg font-semibold mb-2">{item.title}</h3>
                  <p className="text-sm text-muted-foreground leading-relaxed flex-1">{item.description}</p>
                  <Link href={item.href} className="mt-6 inline-flex items-center text-sm text-primary hover:underline">
                    {item.cta}
                    <ArrowRight className="ml-1 h-3.5 w-3.5" />
                  </Link>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Features */}
        <section id="features" className="px-6 py-20 border-t border-border/40 scroll-mt-20">
          <div className="max-w-6xl mx-auto">
            <div className="text-center max-w-2xl mx-auto mb-14">
              <SectionLabel>Product</SectionLabel>
              <h2 className="text-3xl md:text-4xl font-bold mb-4">Intelligence infrastructure</h2>
              <p className="text-muted-foreground">
                Everything in the terminal is designed for operators who need speed, context, and auditability —
                not another static analytics dashboard.
              </p>
            </div>

            <div className="grid md:grid-cols-2 gap-6">
              {features.map((feature) => (
                <Link
                  key={feature.title}
                  href={feature.href}
                  className="group rounded-xl border border-border bg-card/40 p-6 hover:border-primary/40 transition-colors"
                >
                  <feature.icon className="h-8 w-8 text-primary mb-4" />
                  <h3 className="text-xl font-semibold mb-2 group-hover:text-primary transition-colors">
                    {feature.title}
                  </h3>
                  <p className="text-sm text-muted-foreground leading-relaxed">{feature.description}</p>
                  <span className="inline-flex items-center mt-4 text-sm text-primary">
                    Explore
                    <ArrowRight className="ml-1 h-3.5 w-3.5 group-hover:translate-x-0.5 transition-transform" />
                  </span>
                </Link>
              ))}
            </div>
          </div>
        </section>

        {/* Agents */}
        <section id="agents" className="px-6 py-20 border-t border-border/40 scroll-mt-20">
          <div className="max-w-6xl mx-auto">
            <div className="grid lg:grid-cols-2 gap-12 items-start">
              <div>
                <SectionLabel>AI Agent Arena</SectionLabel>
                <h2 className="text-3xl md:text-4xl font-bold mb-4">Specialists, not one generic model</h2>
                <p className="text-muted-foreground leading-relaxed mb-6">
                  Each agent owns a slice of market behavior. They run in parallel on whale events,
                  publish structured signals, and can register on-chain to cast votes that feed the consensus index.
                </p>
                <Link href="/agents">
                  <Button variant="outline">Open agent arena</Button>
                </Link>
              </div>

              <div className="space-y-4">
                {agents.map((agent) => (
                  <div key={agent.name} className="rounded-xl border border-border bg-card/40 p-5">
                    <div className="flex items-center justify-between mb-2">
                      <h3 className="font-semibold font-mono text-primary">{agent.name}</h3>
                      <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded bg-muted/30 text-muted-foreground">
                        {agent.bias}
                      </span>
                    </div>
                    <p className="text-sm font-medium text-foreground mb-1">{agent.role}</p>
                    <p className="text-sm text-muted-foreground leading-relaxed">{agent.detail}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* About / transparency */}
        <section id="about" className="px-6 py-20 border-t border-border/40 scroll-mt-20">
          <div className="max-w-6xl mx-auto">
            <div className="grid lg:grid-cols-2 gap-12">
              <div>
                <SectionLabel>Trust &amp; transparency</SectionLabel>
                <h2 className="text-3xl md:text-4xl font-bold mb-4">Honest about what we track</h2>
                <p className="text-muted-foreground leading-relaxed">
                  Privacy-first products should be explicit. AegisIQ is an intelligence layer on public chain data —
                  we add interpretation and alerts, and we label what comes from heuristics, LLMs, or on-chain registries.
                </p>
              </div>

              <ul className="space-y-4">
                {transparency.map((item) => (
                  <li key={item.label} className="flex gap-3 rounded-lg border border-border bg-card/30 p-4">
                    <CheckCircle2 className="h-5 w-5 text-accent shrink-0 mt-0.5" />
                    <div>
                      <p className="font-medium text-sm">{item.label}</p>
                      <p className="text-sm text-muted-foreground mt-1 leading-relaxed">{item.detail}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        {/* Why */}
        <section className="px-6 py-20 border-t border-border/40">
          <div className="max-w-6xl mx-auto">
            <div className="text-center max-w-2xl mx-auto mb-14">
              <SectionLabel>Why AegisIQ</SectionLabel>
              <h2 className="text-3xl md:text-4xl font-bold mb-4">Built for people who move size on-chain</h2>
              <p className="text-muted-foreground">
                Whether you run a desk, a DAO treasury, or an ecosystem fund, AegisIQ gives you structured
                signal without asking you to leave Mantle.
              </p>
            </div>

            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-12">
              {whyCards.map((card) => (
                <div key={card.title} className="rounded-xl border border-border bg-card/40 p-5">
                  <card.icon className="h-6 w-6 text-primary mb-3" />
                  <h3 className="font-semibold text-sm mb-2">{card.title}</h3>
                  <p className="text-xs text-muted-foreground leading-relaxed">{card.body}</p>
                </div>
              ))}
            </div>

            <div className="rounded-xl border border-border bg-muted/10 p-6">
              <p className="text-xs font-mono uppercase tracking-wider text-muted-foreground mb-3">Good fit for</p>
              <ul className="grid sm:grid-cols-2 gap-2">
                {goodFitFor.map((item) => (
                  <li key={item} className="flex items-center gap-2 text-sm text-muted-foreground">
                    <span className="h-1.5 w-1.5 rounded-full bg-accent" />
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        {/* In the app */}
        <section className="px-6 py-20 border-t border-border/40">
          <div className="max-w-6xl mx-auto">
            <div className="mb-12">
              <SectionLabel>In the app today</SectionLabel>
              <h2 className="text-3xl md:text-4xl font-bold">Everything you need to try it</h2>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              {inAppToday.map((item) => (
                <Link
                  key={item.title}
                  href={item.href}
                  className="group flex flex-col rounded-xl border border-border bg-card/40 p-6 hover:border-primary/30 transition-colors"
                >
                  <h3 className="font-semibold mb-2 group-hover:text-primary transition-colors">{item.title}</h3>
                  <p className="text-sm text-muted-foreground flex-1">{item.body}</p>
                  <span className="mt-4 text-sm text-primary inline-flex items-center">
                    Open
                    <ArrowRight className="ml-1 h-3.5 w-3.5" />
                  </span>
                </Link>
              ))}
            </div>
          </div>
        </section>

        {/* Docs */}
        <section id="docs" className="px-6 py-20 border-t border-border/40 scroll-mt-20">
          <div className="max-w-6xl mx-auto grid lg:grid-cols-2 gap-10">
            <div>
              <SectionLabel>Documentation</SectionLabel>
              <h2 className="text-3xl font-bold mb-4">Run it locally in minutes</h2>
              <p className="text-muted-foreground mb-6 leading-relaxed">
                The stack is a FastAPI backend plus a Next.js terminal. Point the frontend at your API,
                optionally connect OpenAI and a Mantle RPC, and you have a full intelligence loop on testnet.
              </p>
              <div className="flex flex-wrap gap-3">
                <a
                  href="https://github.com/Lexa3430/AegisIQ"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <Button variant="outline">View on GitHub</Button>
                </a>
                <Link href="/dashboard">
                  <Button>Open terminal</Button>
                </Link>
              </div>
            </div>

            <div className="rounded-xl border border-border bg-black/30 p-5 font-mono text-xs overflow-x-auto space-y-4">
              <div>
                <p className="text-muted-foreground mb-2"># Backend</p>
                <pre className="text-foreground/90 whitespace-pre-wrap">{`cd aegisiq/backend
python3 -m venv venv && source venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
uvicorn main:app --reload`}</pre>
              </div>
              <div>
                <p className="text-muted-foreground mb-2"># Frontend</p>
                <pre className="text-foreground/90 whitespace-pre-wrap">{`cd aegisifrontend/aegisi
yarn install && yarn dev`}</pre>
              </div>
              <div>
                <p className="text-muted-foreground mb-2"># Demo signal</p>
                <pre className="text-foreground/90 whitespace-pre-wrap">{`curl -X POST http://127.0.0.1:8000/simulate/whale`}</pre>
              </div>
            </div>
          </div>
        </section>

        {/* Live CTA */}
        <section className="px-6 py-20 border-t border-border/40">
          <div className="max-w-4xl mx-auto text-center rounded-2xl border border-primary/20 bg-gradient-to-br from-primary/5 to-accent/5 p-10 md:p-14">
            <SectionLabel>Try it now</SectionLabel>
            <h2 className="text-3xl md:text-4xl font-bold mb-4">Live on Mantle Sepolia today</h2>
            <p className="text-muted-foreground max-w-lg mx-auto mb-8 leading-relaxed">
              Connect your wallet, start the monitor, and simulate a whale event — or wait for real flow to hit your threshold.
              Mainnet expansion and additional L2 connectors are on the roadmap.
            </p>
            <ul className="flex flex-wrap justify-center gap-3 mb-8">
              {["Mantle Sepolia", "WebSocket feeds", "On-chain agent registry"].map((tag) => (
                <li
                  key={tag}
                  className={cn(
                    "px-3 py-1 rounded-full text-xs font-mono border",
                    tag === "Mantle Sepolia" ? "border-primary/40 text-primary bg-primary/10" : "border-border text-muted-foreground",
                  )}
                >
                  {tag}
                </li>
              ))}
            </ul>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
              <Link href="/dashboard">
                <Button size="lg" className="px-10">Start your first session</Button>
              </Link>
              <Link href="/alerts">
                <Button size="lg" variant="outline">View live signals</Button>
              </Link>
            </div>
          </div>
        </section>

        {/* Footer */}
        <footer className="border-t border-border/50 px-6 py-12">
          <div className="max-w-6xl mx-auto grid md:grid-cols-4 gap-8">
            <div className="md:col-span-2">
              <p className="font-bold text-lg mb-2">
                Aegis<span className="text-primary">IQ</span>
              </p>
              <p className="text-sm text-muted-foreground max-w-sm leading-relaxed">
                The AI intelligence layer for on-chain markets. Whale radar, agent consensus, and live alerts —
                on the networks you already build on.
              </p>
            </div>

            <div>
              <p className="text-xs font-mono uppercase tracking-wider text-muted-foreground mb-3">Explore</p>
              <ul className="space-y-2 text-sm">
                <li><a href="#how-it-works" className="text-muted-foreground hover:text-foreground">How it works</a></li>
                <li><a href="#features" className="text-muted-foreground hover:text-foreground">Features</a></li>
                <li><a href="#agents" className="text-muted-foreground hover:text-foreground">Agents</a></li>
                <li><a href="#about" className="text-muted-foreground hover:text-foreground">About</a></li>
                <li><a href="#docs" className="text-muted-foreground hover:text-foreground">Documentation</a></li>
              </ul>
            </div>

            <div>
              <p className="text-xs font-mono uppercase tracking-wider text-muted-foreground mb-3">In the app</p>
              <ul className="space-y-2 text-sm">
                <li><Link href="/dashboard" className="text-muted-foreground hover:text-foreground">Dashboard</Link></li>
                <li><Link href="/whales" className="text-muted-foreground hover:text-foreground">Whale radar</Link></li>
                <li><Link href="/consensus" className="text-muted-foreground hover:text-foreground">Consensus</Link></li>
                <li><Link href="/settings" className="text-muted-foreground hover:text-foreground">Settings</Link></li>
              </ul>
            </div>
          </div>

          <p className="max-w-6xl mx-auto mt-10 pt-8 border-t border-border/40 text-center text-xs text-muted-foreground">
            © {new Date().getFullYear()} AegisIQ. Built for operators who need on-chain intelligence without the noise.
          </p>
        </footer>
      </div>
    </div>
  )
}

"use client"

import { memo } from "react"
import { cn } from "@/lib/utils"
import { useAegisStore } from "@/lib/store"
import { useMetricsOverview } from "@/hooks/use-live-data"

interface MetricCardProps {
  title: string
  value: number
  suffix?: string
  prefix?: string
  change?: number | string
  icon: React.ReactNode
  color: "primary" | "accent" | "destructive" | "blue"
}

const MetricCard = memo(function MetricCard({
  title,
  value,
  suffix = "",
  prefix = "",
  change,
  icon,
  color,
}: MetricCardProps) {
  const colorClasses = {
    primary: "from-primary/20 to-primary/5 border-primary/30 text-primary",
    accent: "from-accent/20 to-accent/5 border-accent/30 text-accent",
    destructive: "from-destructive/20 to-destructive/5 border-destructive/30 text-destructive",
    blue: "from-blue-500/20 to-blue-500/5 border-blue-500/30 text-blue-400",
  }

  const iconColorClasses = {
    primary: "bg-primary/20 text-primary",
    accent: "bg-accent/20 text-accent",
    destructive: "bg-destructive/20 text-destructive",
    blue: "bg-blue-500/20 text-blue-400",
  }

  return (
    <div
      className={cn(
        "relative p-4 rounded-xl border bg-gradient-to-br overflow-hidden",
        colorClasses[color],
      )}
    >
      <div className="relative z-10">
        <div className="flex items-center justify-between mb-3">
          <span className="text-xs text-muted-foreground">{title}</span>
          <div className={cn("w-8 h-8 rounded-lg flex items-center justify-center", iconColorClasses[color])}>
            {icon}
          </div>
        </div>

        <div className="flex items-end gap-1">
          <span className="text-2xl font-bold font-mono tabular-nums">
            {prefix}{value.toLocaleString()}{suffix}
          </span>
        </div>

        {change !== undefined && (
          <div className="mt-2 flex items-center gap-1">
            <span className="text-xs font-mono text-muted-foreground">{change}</span>
          </div>
        )}
      </div>
    </div>
  )
})

export function MetricsOverview() {
  const { data: metrics } = useMetricsOverview()
  const alertsCount = useAegisStore((state) => state.alerts.length)
  const highPriorityAlerts = useAegisStore(
    (state) => state.alerts.reduce((count, alert) => (
      alert.priority === "critical" || alert.priority === "high" ? count + 1 : count
    ), 0),
  )
  const whaleCount = useAegisStore((state) => state.whaleTransactions.length)
  const agentsLength = useAegisStore((state) => state.agents.length)
  const marketConfidence = useAegisStore((state) => state.marketConfidence)
  const whaleTransactions = useAegisStore((state) => state.whaleTransactions)
  const averageRisk = metrics?.averageRisk ?? (whaleTransactions.length
    ? Math.round(whaleTransactions.reduce((total, tx) => total + tx.riskScore, 0) / whaleTransactions.length)
    : 0)

  return (
    <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
      <MetricCard
        title="Total Agents"
        value={agentsLength}
        color="primary"
        icon={
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
        }
      />
      <MetricCard
        title="Latest Signals"
        value={metrics?.signals ?? alertsCount}
        change={
          alertsCount
            ? `${highPriorityAlerts} high priority`
            : undefined
        }
        color="blue"
        icon={
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7.5 21L3 16.5m0 0L7.5 12M3 16.5h13.5m0-13.5L21 7.5m0 0L16.5 12M21 7.5H7.5" />
          </svg>
        }
      />
      <MetricCard
        title="Whale Wallets"
        value={metrics?.whales ?? whaleCount}
        color="accent"
        icon={
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
          </svg>
        }
      />
      <MetricCard
        title="Risk Score"
        value={averageRisk}
        suffix="/100"
        color="primary"
        icon={
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
          </svg>
        }
      />
      <MetricCard
        title="Consensus Index"
        value={marketConfidence}
        suffix="%"
        color="destructive"
        icon={
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
          </svg>
        }
      />
    </div>
  )
}

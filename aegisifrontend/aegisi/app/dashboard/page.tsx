"use client"

import { AppShell } from "@/components/layout/app-shell"
import { AIConsensusWidget } from "@/components/dashboard/ai-consensus-widget"
import { LiveWhaleFeed } from "@/components/dashboard/live-whale-feed"
import { AgentStatusPanel } from "@/components/dashboard/agent-status-panel"
import { MetricsOverview } from "@/components/dashboard/metrics-overview"
import { motion } from "framer-motion"
import { Activity, Play, Waves } from "lucide-react"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import { startMonitor } from "@/lib/api"
import { useHealth, useSimulateWhale } from "@/hooks/use-backend-api"
import dynamic from "next/dynamic"

const CapitalFlowVisualization = dynamic(
  () => import("@/components/dashboard/capital-flow-visualization").then((mod) => mod.CapitalFlowVisualization),
  { loading: () => <div className="h-[360px] rounded-xl border border-border bg-card/30 animate-pulse" /> },
)
const MarketHeatmap = dynamic(
  () => import("@/components/dashboard/market-heatmap").then((mod) => mod.MarketHeatmap),
  { loading: () => <div className="h-[280px] rounded-xl border border-border bg-card/30 animate-pulse" /> },
)

export default function DashboardPage() {
  const { health } = useHealth()
  const { trigger: triggerWhale, isPending: isSimulating } = useSimulateWhale()
  const [isStarting, setIsStarting] = useState(false)
  const [actionError, setActionError] = useState<string | null>(null)

  const handleStartMonitor = async () => {
    setIsStarting(true)
    setActionError(null)
    try {
      await startMonitor()
    } catch (error) {
      setActionError(error instanceof Error ? error.message : "Unable to start monitor")
    } finally {
      setIsStarting(false)
    }
  }

  const handleSimulateWhale = async () => {
    setActionError(null)
    try {
      await triggerWhale()
    } catch (error) {
      setActionError(error instanceof Error ? error.message : "Unable to simulate whale")
    }
  }

  return (
    <AppShell>
      <div className="p-4 lg:p-6 space-y-6">
        {/* Page Header */}
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex items-center justify-between"
        >
          <div>
            <h1 className="text-2xl font-bold text-foreground">Command Center</h1>
            <p className="text-sm text-muted-foreground">Real-time on-chain intelligence overview</p>
          </div>
          <div className="flex items-center gap-2">
            <div className="hidden sm:flex items-center gap-2 px-2.5 py-1.5 rounded-md border border-border bg-card/40">
              <Activity className={health?.ok ? "h-3.5 w-3.5 text-accent" : "h-3.5 w-3.5 text-destructive"} />
              <span className="text-[11px] font-mono text-muted-foreground">
                {health?.chain_connected ? `Block ${health.latest_block ?? "-"}` : health?.ok ? "API Online" : "API Offline"}
              </span>
            </div>
            <Button size="sm" variant="outline" onClick={handleStartMonitor} disabled={isStarting}>
              <Play className="h-4 w-4" />
              {isStarting ? "Starting" : "Start Monitor"}
            </Button>
            <Button size="sm" onClick={handleSimulateWhale} disabled={isSimulating}>
              <Waves className="h-4 w-4" />
              {isSimulating ? "Simulating" : "Simulate Whale"}
            </Button>
          </div>
        </motion.div>

        {actionError && (
          <div className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
            {actionError}
          </div>
        )}

        {/* Metrics Overview Cards */}
        <MetricsOverview />

        {/* Main Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left Column - AI Consensus */}
          <div className="lg:col-span-1">
            <AIConsensusWidget />
          </div>

          {/* Middle Column - Capital Flow */}
          <div className="lg:col-span-2">
            <CapitalFlowVisualization />
          </div>
        </div>

        {/* Second Row */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Live Whale Feed */}
          <LiveWhaleFeed />

          {/* Agent Status Panel */}
          <AgentStatusPanel />
        </div>

        {/* Market Heatmap */}
        <MarketHeatmap />
      </div>
    </AppShell>
  )
}

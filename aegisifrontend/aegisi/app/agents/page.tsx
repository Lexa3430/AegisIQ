"use client"

import { AppShell } from "@/components/layout/app-shell"
import { motion } from "framer-motion"
import { useMemo, useState } from "react"
import dynamic from "next/dynamic"
import { cn } from "@/lib/utils"
import { useAegisStore } from "@/lib/store"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  useAegisIQAgentRegistry,
  useAegisIQConsensus,
  useCastAegisVote,
  useRegisterAgent,
} from "@/hooks/use-aegisiq-contract"
import { useAgentPerformance, useConsensusHistory, useConsensusVotes } from "@/hooks/use-live-data"
import { syncAgentsOnchain } from "@/lib/api"
import { findVoteForAgent } from "@/hooks/use-sync-live-state"
import type { VoteDirection } from "@/lib/aegisiq-contract"
import Link from "next/link"

const AgentsSentimentChart = dynamic(
  () => import("@/components/charts/agents-sentiment-chart").then((mod) => mod.AgentsSentimentChart),
  { ssr: false },
)
const AgentsActivityChart = dynamic(
  () => import("@/components/charts/agents-activity-chart").then((mod) => mod.AgentsActivityChart),
  { ssr: false },
)

type Timeframe = "7d" | "30d" | "90d"

function filterByTimeframe<T extends { date: string }>(rows: T[], timeframe: Timeframe): T[] {
  const days = timeframe === "7d" ? 7 : timeframe === "30d" ? 30 : 90
  const cutoff = new Date()
  cutoff.setDate(cutoff.getDate() - days)
  return rows.filter((row) => {
    const parsed = new Date(row.date)
    return !Number.isNaN(parsed.getTime()) && parsed >= cutoff
  })
}

export default function AgentsPage() {
  const agents = useAegisStore((state) => state.agents)
  const consensusVotes = useAegisStore((state) => state.consensusVotes)
  const alerts = useAegisStore((state) => state.alerts)
  const registry = useAegisIQAgentRegistry()
  const onchainConsensus = useAegisIQConsensus()
  const registerAgent = useRegisterAgent()
  const castVote = useCastAegisVote()
  const {
    data: liveAgentPerformance,
    isLoading: isPerformanceLoading,
    error: performanceError,
    refresh: refreshPerformance,
  } = useAgentPerformance()
  const { data: consensusHistory, refresh: refreshHistory } = useConsensusHistory()
  const { data: onchainVotes, refresh: refreshVotes } = useConsensusVotes()
  const [selectedAgent, setSelectedAgent] = useState<(typeof agents)[0] | null>(null)
  const [timeframe, setTimeframe] = useState<Timeframe>("7d")
  const [agentUri, setAgentUri] = useState("")
  const [voteAgentId, setVoteAgentId] = useState("")
  const [voteDirection, setVoteDirection] = useState<VoteDirection>("bullish")
  const [voteConfidence, setVoteConfidence] = useState("75")
  const [voteRationale, setVoteRationale] = useState("")
  const [isSyncingOnchain, setIsSyncingOnchain] = useState(false)
  const [syncMessage, setSyncMessage] = useState<string | null>(null)

  const hasOnchainVotes = (onchainVotes ?? []).some((vote) => vote.source === "onchain")
  const hasLiveVotes = (onchainVotes?.length ?? 0) > 0
  const dataSource = hasOnchainVotes
    ? "onchain"
    : hasLiveVotes
      ? "signals"
      : liveAgentPerformance?.[0]?.source ?? "signals"

  const latestReasonByAgent = useMemo(() => {
    const map = new Map<string, string>()
    for (const alert of alerts) {
      const message = alert.message ?? ""
      const split = message.split(":")
      const agentName = split[0]?.trim()
      if (agentName && !map.has(agentName)) {
        map.set(agentName, alert.details ?? message)
      }
    }
    return map
  }, [alerts])

  const displayAgents = useMemo(
    () =>
      agents.map((agent) => ({
        ...agent,
        thinking: latestReasonByAgent.get(agent.name) ?? agent.thinking,
      })),
    [agents, latestReasonByAgent],
  )

  const thinkingStream = alerts.slice(0, 20).map((alert) => {
    const message = alert.message ?? ""
    const split = message.split(":")
    const agentName = split[0]?.trim() || "Agent"
    return `[${agentName}] ${alert.details ?? message}`
  })

  const sentimentData = useMemo(
    () =>
      filterByTimeframe(consensusHistory ?? [], timeframe).map((row) => ({
        day: row.date,
        bullish: row.bullish,
        bearish: row.bearish,
        neutral: row.neutral,
      })),
    [consensusHistory, timeframe],
  )

  const agentBarData = useMemo(
    () =>
      (liveAgentPerformance ?? []).map((agent) => ({
        name: agent.name.replace(/Agent$/, ""),
        signals: agent.signals,
        confidence: Math.round(agent.averageConfidence),
      })),
    [liveAgentPerformance],
  )

  const votesForBars = hasOnchainVotes
    ? consensusVotes
    : (liveAgentPerformance ?? []).map((agent) => ({
        vote: agent.bias,
        confidence: agent.averageConfidence,
      }))

  const bullishVotes = votesForBars.filter((v) => v.vote === "bullish").length
  const bearishVotes = votesForBars.filter((v) => v.vote === "bearish").length
  const neutralVotes = votesForBars.filter((v) => v.vote === "neutral").length
  const totalConfidence = votesForBars.length
    ? votesForBars.reduce((acc, v) => acc + ("confidence" in v ? v.confidence : 0), 0) / votesForBars.length
    : 0
  const voteCount = Math.max(1, votesForBars.length)

  const onchainOnlyIds = registry.agentIds.filter(
    (id) => !displayAgents.some((a) => a.id === String(id)),
  )

  return (
    <AppShell>
      <div className="p-4 lg:p-6 space-y-6">
        <motion.div initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }}>
          <h1 className="text-2xl font-bold text-foreground">Agent Arena</h1>
          <p className="text-sm text-muted-foreground">
            Signal agents from the whale monitor and on-chain agents from AIWhaleTracker
          </p>
        </motion.div>

        <div className="rounded-md border border-border bg-muted/10 px-3 py-2 text-xs text-muted-foreground">
          Data source:{" "}
          <span className="font-mono text-foreground">
            {hasOnchainVotes
              ? "on-chain VoteCast events"
              : hasLiveVotes
                ? `live ${dataSource} votes (whale monitor)`
                : `${dataSource} — waiting for whale activity`}
          </span>
          <Button
            variant="outline"
            size="sm"
            className="ml-3 h-7 text-[10px]"
            disabled={isSyncingOnchain}
            onClick={async () => {
              setIsSyncingOnchain(true)
              setSyncMessage(null)
              try {
                await syncAgentsOnchain()
                await Promise.all([refreshPerformance(), refreshVotes(), refreshHistory()])
                setSyncMessage("Arena synced. On-chain votes appear when PRIVATE_KEY is set.")
              } catch (err) {
                setSyncMessage(err instanceof Error ? err.message : "Sync failed")
              } finally {
                setIsSyncingOnchain(false)
              }
            }}
          >
            {isSyncingOnchain ? "Syncing…" : "Sync On-Chain"}
          </Button>
          {syncMessage && <span className="ml-2">{syncMessage}</span>}
          {isPerformanceLoading && <span className="ml-2 text-primary">Refreshing…</span>}
          {performanceError && (
            <span className="ml-2 text-destructive">{performanceError.message}</span>
          )}
        </div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-card/50 backdrop-blur-sm border border-border rounded-xl p-4"
        >
          <div className="grid grid-cols-1 lg:grid-cols-[1fr_1.2fr] gap-4 items-end">
            <div className="grid grid-cols-3 gap-3">
              <div className="p-3 rounded-lg border border-border bg-muted/10">
                <div className="text-xs text-muted-foreground">Contract Agents</div>
                <div className="text-xl font-bold font-mono">{registry.totalAgents}</div>
              </div>
              <div className="p-3 rounded-lg border border-border bg-muted/10">
                <div className="text-xs text-muted-foreground">Your Agents</div>
                <div className="text-xl font-bold font-mono">{registry.agentIds.length}</div>
              </div>
              <div className="p-3 rounded-lg border border-border bg-muted/10">
                <div className="text-xs text-muted-foreground">Epoch</div>
                <div className="text-xl font-bold font-mono">{onchainConsensus.currentEpoch}</div>
              </div>
            </div>
            <div className="flex flex-col sm:flex-row gap-2">
              <Input
                value={agentUri}
                onChange={(event) => setAgentUri(event.target.value)}
                placeholder="Agent URI, IPFS URI, or metadata URL"
                className="font-mono text-xs"
              />
              <Button
                onClick={() => registerAgent.registerAgent(agentUri)}
                disabled={registerAgent.isPending || registerAgent.isLoading || !agentUri.trim()}
                className="shrink-0"
              >
                {registerAgent.isPending || registerAgent.isLoading ? "Registering" : "Register Agent"}
              </Button>
            </div>
          </div>
          <div className="mt-3 flex flex-wrap gap-2 text-xs text-muted-foreground">
            <span>Contract: {registry.address}</span>
            {registry.agentIds.length > 0 && <span>Owned IDs: {registry.agentIds.join(", ")}</span>}
            {(registry.error || registerAgent.error) && (
              <span className="text-destructive">
                {registry.error?.message ?? registerAgent.error?.message}
              </span>
            )}
            {registerAgent.isSuccess && (
              <span className="text-accent">Registration transaction confirmed.</span>
            )}
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-card/50 backdrop-blur-sm border border-border rounded-xl p-4"
        >
          <h3 className="text-sm font-semibold mb-3">Cast On-Chain Vote</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2">
            <Input
              value={voteAgentId}
              onChange={(e) => setVoteAgentId(e.target.value)}
              placeholder="Agent ID"
              className="font-mono text-xs"
            />
            <div className="flex rounded-md border border-border overflow-hidden">
              {(["bullish", "neutral", "bearish"] as const).map((option) => (
                <button
                  key={option}
                  type="button"
                  onClick={() => setVoteDirection(option)}
                  className={cn(
                    "flex-1 px-2 py-2 text-[10px] font-mono capitalize",
                    voteDirection === option ? "bg-primary/20 text-primary" : "text-muted-foreground",
                  )}
                >
                  {option}
                </button>
              ))}
            </div>
            <Input
              value={voteConfidence}
              onChange={(e) => setVoteConfidence(e.target.value)}
              type="number"
              min={0}
              max={100}
              placeholder="Confidence"
              className="font-mono text-xs"
            />
            <Input
              value={voteRationale}
              onChange={(e) => setVoteRationale(e.target.value)}
              placeholder="Rationale"
              className="font-mono text-xs"
            />
            <Button
              onClick={() =>
                castVote.castVote(
                  Number(voteAgentId),
                  voteDirection,
                  Number(voteConfidence),
                  undefined,
                  voteRationale,
                )
              }
              disabled={!voteAgentId || castVote.isPending || castVote.isLoading}
            >
              {castVote.isPending || castVote.isLoading ? "Voting" : "Cast Vote"}
            </Button>
          </div>
          {castVote.error && (
            <p className="mt-2 text-xs text-destructive">{castVote.error.message}</p>
          )}
          {castVote.isSuccess && (
            <p className="mt-2 text-xs text-accent">Vote submitted — indexer will pick it up shortly.</p>
          )}
          <p className="mt-2 text-[10px] text-muted-foreground">
            Use an agent ID you own. Full consensus tools on{" "}
            <Link href="/consensus" className="text-primary hover:underline">
              Consensus
            </Link>
            .
          </p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-card/50 backdrop-blur-sm border border-border rounded-xl p-6"
        >
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-semibold">Agent Bias Summary</h3>
              <p className="text-[10px] text-muted-foreground mt-0.5">
                {hasOnchainVotes
                  ? "Weighted from on-chain VoteCast events"
                  : "Per-agent latest bias from indexed signals (not market-wide consensus)"}
              </p>
            </div>
            <div
              className={cn(
                "flex items-center gap-2 px-3 py-1 rounded-full border",
                hasOnchainVotes
                  ? "bg-primary/10 border-primary/30"
                  : "bg-muted/20 border-border",
              )}
            >
              <span
                className={cn(
                  "h-2 w-2 rounded-full",
                  hasOnchainVotes ? "bg-primary animate-pulse" : "bg-muted-foreground",
                )}
              />
              <span className="text-xs font-mono text-muted-foreground">
                {hasOnchainVotes ? "ON-CHAIN" : "SIGNAL-BACKED"}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="md:col-span-3 space-y-4">
              {(
                [
                  { label: "BULLISH", count: bullishVotes, textClass: "text-accent", barClass: "bg-gradient-to-r from-accent/80 to-accent" },
                  { label: "NEUTRAL", count: neutralVotes, textClass: "text-muted-foreground", barClass: "bg-gradient-to-r from-muted-foreground/80 to-muted-foreground" },
                  { label: "BEARISH", count: bearishVotes, textClass: "text-destructive", barClass: "bg-gradient-to-r from-destructive/80 to-destructive" },
                ] as const
              ).map(({ label, count, textClass, barClass }, index) => (
                <div key={label} className="flex-1">
                  <div className="flex items-center justify-between mb-1">
                    <span className={cn("text-xs font-bold", textClass)}>{label}</span>
                    <span className="text-xs font-mono">{count} agents</span>
                  </div>
                  <div className="h-8 bg-muted/20 rounded-full overflow-hidden">
                    <motion.div
                      className={cn(
                        "h-full rounded-full flex items-center justify-end pr-3",
                        barClass,
                      )}
                      initial={{ width: 0 }}
                      animate={{ width: `${(count / voteCount) * 100}%` }}
                      transition={{ duration: 1, delay: index * 0.1 }}
                    >
                      <span className="text-xs font-bold text-white">
                        {Math.round((count / voteCount) * 100)}%
                      </span>
                    </motion.div>
                  </div>
                </div>
              ))}
            </div>

            <div className="flex flex-col items-center justify-center p-4 bg-muted/10 rounded-lg border border-border">
              <span className="text-xs text-muted-foreground mb-2">Avg Confidence</span>
              <span className="text-4xl font-bold text-primary font-mono">
                {Math.round(totalConfidence)}%
              </span>
              <span className="text-[10px] text-muted-foreground mt-1">across active agents</span>
            </div>
          </div>
        </motion.div>

        {onchainOnlyIds.length > 0 && (
          <div className="rounded-xl border border-primary/20 bg-primary/5 p-4">
            <h3 className="text-sm font-semibold mb-2">On-Chain Registry (not in signal feed)</h3>
            <p className="text-xs text-muted-foreground mb-2">
              These agent IDs are registered on-chain but have no backend signal rows yet.
            </p>
            <div className="flex flex-wrap gap-2">
              {onchainOnlyIds.map((id) => (
                <span
                  key={id}
                  className="rounded-md border border-border bg-card/50 px-2 py-1 font-mono text-xs"
                >
                  Agent #{id}
                </span>
              ))}
            </div>
          </div>
        )}

        {!isPerformanceLoading && displayAgents.length === 0 && (
          <div className="rounded-xl border border-border bg-card/50 p-8 text-center text-sm text-muted-foreground">
            No agent activity yet. Start the whale monitor, simulate a whale, or register and vote on-chain.
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {displayAgents.map((agent, index) => {
            const vote = findVoteForAgent(agent, consensusVotes)
            return (
              <motion.div
                key={agent.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.1 }}
                onClick={() => setSelectedAgent(agent)}
                className={cn(
                  "p-4 rounded-xl border cursor-pointer transition-all hover:scale-[1.02]",
                  "bg-card/50 backdrop-blur-sm",
                  agent.bias === "bullish"
                    ? "border-accent/30 hover:border-accent/50"
                    : agent.bias === "bearish"
                      ? "border-destructive/30 hover:border-destructive/50"
                      : "border-primary/30 hover:border-primary/50",
                )}
              >
                <div className="flex items-start justify-between mb-3">
                  <div className="flex items-center gap-3">
                    <div
                      className={cn(
                        "w-12 h-12 rounded-lg flex items-center justify-center text-xl font-bold",
                        agent.bias === "bullish"
                          ? "bg-accent/20 text-accent"
                          : agent.bias === "bearish"
                            ? "bg-destructive/20 text-destructive"
                            : "bg-primary/20 text-primary",
                      )}
                    >
                      {agent.avatar}
                    </div>
                    <div>
                      <h4 className="font-semibold">{agent.name}</h4>
                      <span
                        className={cn(
                          "text-[10px] font-mono uppercase",
                          agent.status === "active" ? "text-accent" : "text-muted-foreground",
                        )}
                      >
                        {agent.status}
                      </span>
                    </div>
                  </div>
                  <div
                    className={cn(
                      "px-2 py-1 rounded text-[10px] font-bold uppercase",
                      agent.bias === "bullish"
                        ? "bg-accent/20 text-accent"
                        : agent.bias === "bearish"
                          ? "bg-destructive/20 text-destructive"
                          : "bg-muted/20 text-muted-foreground",
                    )}
                  >
                    {agent.bias}
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 mb-3">
                  <div className="text-center p-2 rounded bg-muted/10">
                    <div className="text-lg font-bold text-accent">{agent.accuracy}%</div>
                    <div className="text-[9px] text-muted-foreground">Confidence</div>
                  </div>
                  <div className="text-center p-2 rounded bg-muted/10">
                    <div className="text-lg font-bold">{agent.signalsToday}</div>
                    <div className="text-[9px] text-muted-foreground">Signals</div>
                  </div>
                  <div className="text-center p-2 rounded bg-muted/10">
                    <div className="text-lg font-bold text-primary">{agent.totalPredictions}</div>
                    <div className="text-[9px] text-muted-foreground">Indexed</div>
                  </div>
                </div>

                <div className="p-2 rounded bg-muted/5 border border-border">
                  <p className="text-[11px] text-muted-foreground font-mono line-clamp-2">
                    <span className="text-primary">{">"}</span> {agent.thinking}
                  </p>
                </div>

                {vote && (
                  <div className="mt-3 p-2 rounded bg-primary/5 border border-primary/20">
                    <div className="text-[9px] text-primary uppercase mb-1">Vote / Signal Reasoning</div>
                    <p className="text-[10px] text-muted-foreground line-clamp-2">{vote.reasoning}</p>
                  </div>
                )}
              </motion.div>
            )
          })}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <motion.div
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            className="bg-card/50 backdrop-blur-sm border border-border rounded-xl p-6"
          >
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-sm font-semibold">Daily Signal Sentiment</h3>
                <p className="text-[10px] text-muted-foreground">Bullish / bearish / neutral signal counts per day</p>
              </div>
              <div className="flex gap-1">
                {(["7d", "30d", "90d"] as const).map((tf) => (
                  <button
                    key={tf}
                    type="button"
                    onClick={() => setTimeframe(tf)}
                    className={cn(
                      "px-2 py-1 rounded text-[10px] font-mono transition-colors",
                      timeframe === tf ? "bg-primary/20 text-primary" : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {tf}
                  </button>
                ))}
              </div>
            </div>

            <div className="h-[250px]">
              {sentimentData.length === 0 ? (
                <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
                  No history in this range. Run monitor or cast on-chain votes.
                </div>
              ) : (
                <AgentsSentimentChart data={sentimentData} />
              )}
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, x: 0 }}
            animate={{ opacity: 1, x: 0 }}
            className="bg-card/50 backdrop-blur-sm border border-border rounded-xl p-6"
          >
            <h3 className="text-sm font-semibold mb-1">Agent Activity</h3>
            <p className="text-[10px] text-muted-foreground mb-4">Signals and avg confidence per agent</p>
            <div className="h-[250px]">
              {agentBarData.length === 0 ? (
                <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
                  No agent performance rows yet.
                </div>
              ) : (
                <AgentsActivityChart data={agentBarData} />
              )}
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            className="bg-card/50 backdrop-blur-sm border border-border rounded-xl p-6 lg:col-span-2"
          >
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-semibold">AI Thinking Stream</h3>
              <span className="text-[10px] text-muted-foreground font-mono">
                {alerts.length > 0 ? "LIVE /signals" : "IDLE"}
              </span>
            </div>

            <div className="h-[220px] overflow-y-auto font-mono text-xs space-y-1 bg-black/20 rounded-lg p-3">
              {thinkingStream.length === 0 ? (
                <div className="flex h-full items-center justify-center text-center text-muted-foreground">
                  Start the whale monitor or simulate a whale to populate the trace stream.
                </div>
              ) : (
                thinkingStream.map((msg, i) => (
                  <div
                    key={`${msg}-${i}`}
                    className={cn(
                      "py-1 border-l-2 pl-2",
                      i === 0 ? "border-primary text-foreground" : "border-muted text-muted-foreground",
                    )}
                  >
                    <span className="text-primary/50">{">"}</span> {msg}
                  </div>
                ))
              )}
            </div>
          </motion.div>
        </div>

        <Dialog open={!!selectedAgent} onOpenChange={() => setSelectedAgent(null)}>
          <DialogContent className="bg-card border-border max-w-lg">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-3">
                <div
                  className={cn(
                    "w-12 h-12 rounded-lg flex items-center justify-center text-xl font-bold",
                    selectedAgent?.bias === "bullish"
                      ? "bg-accent/20 text-accent"
                      : selectedAgent?.bias === "bearish"
                        ? "bg-destructive/20 text-destructive"
                        : "bg-primary/20 text-primary",
                  )}
                >
                  {selectedAgent?.avatar}
                </div>
                <div>
                  <div>{selectedAgent?.name}</div>
                  <div className="text-xs text-muted-foreground font-normal capitalize">
                    {selectedAgent?.status}
                  </div>
                </div>
              </DialogTitle>
            </DialogHeader>
            {selectedAgent && (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <div className="p-3 rounded bg-muted/10 border border-border">
                    <div className="text-xs text-muted-foreground">Avg Confidence</div>
                    <div className="text-2xl font-bold text-accent">{selectedAgent.accuracy}%</div>
                  </div>
                  <div className="p-3 rounded bg-muted/10 border border-border">
                    <div className="text-xs text-muted-foreground">Signals</div>
                    <div className="text-2xl font-bold">{selectedAgent.signalsToday}</div>
                  </div>
                </div>
                <div className="p-3 rounded bg-muted/10 border border-border">
                  <div className="text-xs text-muted-foreground mb-2">Latest Analysis</div>
                  <div className="font-mono text-sm text-primary">{">"} {selectedAgent.thinking}</div>
                </div>
                {findVoteForAgent(selectedAgent, consensusVotes) && (
                  <div className="p-3 rounded bg-primary/5 border border-primary/20 text-xs text-muted-foreground">
                    {findVoteForAgent(selectedAgent, consensusVotes)?.reasoning}
                  </div>
                )}
              </div>
            )}
          </DialogContent>
        </Dialog>
      </div>
    </AppShell>
  )
}

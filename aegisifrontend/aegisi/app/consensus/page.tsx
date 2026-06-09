"use client"

import { AppShell } from "@/components/layout/app-shell"
import { motion } from "framer-motion"
import { useState, useMemo } from "react"
import dynamic from "next/dynamic"
import { cn } from "@/lib/utils"
import { useAegisStore } from "@/lib/store"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  useAegisIQAgentRegistry,
  useAegisIQConsensus,
  useCastAegisVote,
  useFinaliseEpoch,
} from "@/hooks/use-aegisiq-contract"
import { useConsensusHistory, useConsensusPredictions, useConsensusVotes } from "@/hooks/use-live-data"
import type { VoteDirection } from "@/lib/aegisiq-contract"

const ConsensusHistoryChart = dynamic(
  () => import("@/components/charts/consensus-history-chart").then((mod) => mod.ConsensusHistoryChart),
  { ssr: false },
)

type ConsensusTimeframe = "1M" | "3M" | "6M" | "1Y"

function filterConsensusHistory<T extends { date: string }>(
  rows: T[],
  timeframe: ConsensusTimeframe,
): T[] {
  const days = timeframe === "1M" ? 30 : timeframe === "3M" ? 90 : timeframe === "6M" ? 180 : 365
  const cutoff = new Date()
  cutoff.setDate(cutoff.getDate() - days)
  return rows.filter((row) => {
    const parsed = new Date(row.date)
    return !Number.isNaN(parsed.getTime()) && parsed >= cutoff
  })
}

type PastPrediction = {
  id: number
  date: string
  prediction: "bullish" | "bearish" | "neutral"
  confidence: number
  priceTarget: string
  actualPrice: string
  accurate: boolean
}

export default function ConsensusPage() {
  const marketBias = useAegisStore((state) => state.marketBias)
  const marketConfidence = useAegisStore((state) => state.marketConfidence)
  const consensusVotes = useAegisStore((state) => state.consensusVotes)
  const agents = useAegisStore((state) => state.agents)
  const registry = useAegisIQAgentRegistry()
  const onchainConsensus = useAegisIQConsensus()
  const { data: sentimentHistory } = useConsensusHistory()
  const { data: indexedPredictions } = useConsensusPredictions()
  const { data: liveVotes } = useConsensusVotes()
  const hasOnchainVotes = (liveVotes ?? []).some((vote) => vote.source === "onchain")
  const historySource = sentimentHistory?.[0]?.source ?? "signals"
  const predictionsSource = indexedPredictions?.[0]?.source ?? "signals"
  const hasLivePredictions = (indexedPredictions?.length ?? 0) > 0
  const pastPredictions: PastPrediction[] = (indexedPredictions ?? []).map((row) => ({
    id: row.id,
    date: row.date,
    prediction: row.prediction,
    confidence: row.confidence,
    priceTarget: row.priceTarget,
    actualPrice: row.actualPrice,
    accurate: row.accurate,
  }))
  const castVote = useCastAegisVote()
  const finaliseEpoch = useFinaliseEpoch()
  const [timeframe, setTimeframe] = useState<"1M" | "3M" | "6M" | "1Y">("3M")
  const [expandedAgent, setExpandedAgent] = useState<string | null>(null)
  const [agentId, setAgentId] = useState("")
  const [direction, setDirection] = useState<VoteDirection>("bullish")
  const [confidence, setConfidence] = useState("75")
  const [rationale, setRationale] = useState("")

  // Calculate vote counts
  const bullishCount = consensusVotes.filter(v => v.vote === "bullish").length
  const bearishCount = consensusVotes.filter(v => v.vote === "bearish").length
  const neutralCount = consensusVotes.filter(v => v.vote === "neutral").length
  const totalVotes = consensusVotes.length

  // Calculate accuracy
  const accuratePredictions = pastPredictions.filter((p) => p.accurate).length
  const overallAccuracy = pastPredictions.length
    ? Math.round((accuratePredictions / pastPredictions.length) * 100)
    : 0
  const alignedCount = pastPredictions.filter((p) => p.accurate).length
  const undercalledCount = pastPredictions.filter(
    (p) => !p.accurate && p.prediction === "neutral",
  ).length

  // Gauge calculation
  const gaugeValue = marketBias === "bullish" ? 50 + (marketConfidence / 2) :
    marketBias === "bearish" ? 50 - (marketConfidence / 2) : 50
  const gaugeRotation = (gaugeValue / 100) * 180 - 90

  const filteredSentimentHistory = useMemo(
    () => filterConsensusHistory(sentimentHistory ?? [], timeframe),
    [sentimentHistory, timeframe],
  )

  return (
    <AppShell>
      <div className="p-4 lg:p-6 space-y-6">
        {/* Page Header */}
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
        >
          <h1 className="text-2xl font-bold text-foreground">AI Consensus</h1>
          <p className="text-sm text-muted-foreground">Aggregated market sentiment from all AI agents</p>
        </motion.div>

        <div className="rounded-md border border-border bg-muted/10 px-3 py-2 text-xs text-muted-foreground">
          Agent votes &amp; bias:{" "}
          <span className="font-mono text-foreground">
            {hasOnchainVotes ? "on-chain VoteCast" : "live whale-monitor signals"}
          </span>
          {" · "}
          History chart: <span className="font-mono text-foreground">{historySource}</span>
          {" · "}
          Predictions:{" "}
          <span className="font-mono text-foreground">
            {hasLivePredictions
              ? predictionsSource === "onchain"
                ? "on-chain epochs"
                : "live per-whale consensus"
              : "waiting for whale events"}
          </span>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-card/50 backdrop-blur-sm border border-border rounded-xl p-4"
        >
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
            <div className="p-3 rounded-lg bg-muted/10 border border-border">
              <div className="text-xs text-muted-foreground">On-chain Epoch</div>
              <div className="text-xl font-bold font-mono">{onchainConsensus.currentEpoch}</div>
            </div>
            <div className="p-3 rounded-lg bg-muted/10 border border-border">
              <div className="text-xs text-muted-foreground">Live CI</div>
              <div className={cn(
                "text-xl font-bold font-mono",
                onchainConsensus.liveConsensusPercent >= 0 ? "text-accent" : "text-destructive"
              )}>
                {onchainConsensus.liveConsensusPercent}%
              </div>
            </div>
            <div className="p-3 rounded-lg bg-muted/10 border border-border">
              <div className="text-xs text-muted-foreground">On-chain Voters</div>
              <div className="text-xl font-bold font-mono">{onchainConsensus.voterCount}</div>
            </div>
            <div className="p-3 rounded-lg bg-muted/10 border border-border">
              <div className="text-xs text-muted-foreground">Owned Agent IDs</div>
              <div className="text-xl font-bold font-mono truncate">
                {registry.agentIds.length ? registry.agentIds.join(",") : "-"}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-[120px_220px_120px_1fr_auto_auto] gap-2">
            <Input
              value={agentId}
              onChange={(event) => setAgentId(event.target.value)}
              placeholder="Agent ID"
              className="font-mono text-xs"
            />
            <div className="flex rounded-md border border-border overflow-hidden">
              {(["bullish", "neutral", "bearish"] as const).map((option) => (
                <button
                  key={option}
                  onClick={() => setDirection(option)}
                  className={cn(
                    "flex-1 px-3 py-2 text-xs font-mono capitalize",
                    direction === option ? "bg-primary/20 text-primary" : "bg-muted/10 text-muted-foreground"
                  )}
                >
                  {option}
                </button>
              ))}
            </div>
            <Input
              value={confidence}
              onChange={(event) => setConfidence(event.target.value)}
              type="number"
              min={0}
              max={100}
              placeholder="0-100"
              className="font-mono text-xs"
            />
            <Input
              value={rationale}
              onChange={(event) => setRationale(event.target.value)}
              placeholder="Rationale or IPFS URI"
              className="font-mono text-xs"
            />
            <Button
              onClick={() => castVote.castVote(Number(agentId), direction, Number(confidence), undefined, rationale)}
              disabled={!agentId || castVote.isPending || castVote.isLoading}
            >
              {castVote.isPending || castVote.isLoading ? "Voting" : "Cast Vote"}
            </Button>
            <Button
              variant="outline"
              onClick={() => finaliseEpoch.finaliseEpoch(onchainConsensus.currentEpoch - 1)}
              disabled={onchainConsensus.currentEpoch <= 0 || finaliseEpoch.isPending || finaliseEpoch.isLoading}
            >
              {finaliseEpoch.isPending || finaliseEpoch.isLoading ? "Finalising" : "Finalise Previous"}
            </Button>
          </div>

          {(onchainConsensus.error || castVote.error || finaliseEpoch.error) && (
            <div className="mt-3 text-xs text-destructive">
              {onchainConsensus.error?.message ?? castVote.error?.message ?? finaliseEpoch.error?.message}
            </div>
          )}
        </motion.div>

        {/* Main Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Global Market Bias Meter */}
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="lg:col-span-1 bg-card/50 backdrop-blur-sm border border-border rounded-xl p-6"
          >
            <div className="text-center">
              <h2 className="text-sm font-medium text-muted-foreground mb-4">Global Market Bias</h2>
              
              {/* Gauge */}
              <div className="relative w-48 h-24 mx-auto mb-4">
                <svg viewBox="0 0 200 100" className="w-full h-full">
                  {/* Background arc */}
                  <path
                    d="M 20 100 A 80 80 0 0 1 180 100"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="12"
                    className="text-muted/20"
                  />
                  {/* Colored sections */}
                  <path
                    d="M 20 100 A 80 80 0 0 1 60 35"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="12"
                    className="text-destructive/50"
                  />
                  <path
                    d="M 60 35 A 80 80 0 0 1 140 35"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="12"
                    className="text-yellow-500/50"
                  />
                  <path
                    d="M 140 35 A 80 80 0 0 1 180 100"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="12"
                    className="text-accent/50"
                  />
                  {/* Needle */}
                  <g transform={`rotate(${gaugeRotation}, 100, 100)`}>
                    <line
                      x1="100"
                      y1="100"
                      x2="100"
                      y2="30"
                      stroke="currentColor"
                      strokeWidth="3"
                      className="text-foreground"
                    />
                    <circle cx="100" cy="100" r="8" fill="currentColor" className="text-foreground" />
                  </g>
                </svg>
                
                {/* Labels */}
                <div className="absolute bottom-0 left-2 text-[10px] text-destructive font-medium">BEARISH</div>
                <div className="absolute bottom-0 right-2 text-[10px] text-accent font-medium">BULLISH</div>
              </div>

              {/* Current Status */}
              <div className={cn(
                "inline-flex items-center gap-2 px-4 py-2 rounded-full mb-4",
                marketBias === "bullish" ? "bg-accent/20 text-accent" :
                marketBias === "bearish" ? "bg-destructive/20 text-destructive" :
                "bg-muted text-muted-foreground"
              )}>
                <motion.div
                  className={cn(
                    "w-2 h-2 rounded-full",
                    marketBias === "bullish" ? "bg-accent" :
                    marketBias === "bearish" ? "bg-destructive" :
                    "bg-muted-foreground"
                  )}
                  animate={{ scale: [1, 1.2, 1] }}
                  transition={{ duration: 1.5, repeat: Infinity }}
                />
                <span className="font-bold uppercase">{marketBias}</span>
              </div>

              {/* Confidence Score */}
              <div className="text-4xl font-bold text-foreground mb-2">{marketConfidence}%</div>
              <div className="text-xs text-muted-foreground">Confidence Score</div>

              {/* Vote Breakdown */}
              <div className="mt-6 grid grid-cols-3 gap-2 text-center">
                <div className="p-2 rounded bg-accent/10 border border-accent/20">
                  <div className="text-lg font-bold text-accent">{bullishCount}</div>
                  <div className="text-[10px] text-muted-foreground">Bullish</div>
                </div>
                <div className="p-2 rounded bg-muted/10 border border-border">
                  <div className="text-lg font-bold text-muted-foreground">{neutralCount}</div>
                  <div className="text-[10px] text-muted-foreground">Neutral</div>
                </div>
                <div className="p-2 rounded bg-destructive/10 border border-destructive/20">
                  <div className="text-lg font-bold text-destructive">{bearishCount}</div>
                  <div className="text-[10px] text-muted-foreground">Bearish</div>
                </div>
              </div>
            </div>
          </motion.div>

          {/* Agent Vote Breakdown */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="lg:col-span-2 bg-card/50 backdrop-blur-sm border border-border rounded-xl p-6"
          >
            <h2 className="text-sm font-medium text-muted-foreground mb-4">Agent Vote Breakdown</h2>
            
            <div className="space-y-3">
              {consensusVotes.length === 0 && (
                <div className="rounded-lg border border-border bg-muted/10 p-6 text-center text-sm text-muted-foreground">
                  No indexed votes yet. Cast an on-chain vote or run the monitor to generate backend signals.
                </div>
              )}
              {consensusVotes.map((vote, index) => {
                const agent = agents.find(a => a.id === vote.agentId)
                const isExpanded = expandedAgent === vote.agentId
                
                return (
                  <motion.div
                    key={vote.agentId}
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: index * 0.05 }}
                    className={cn(
                      "border rounded-lg transition-all cursor-pointer",
                      vote.vote === "bullish" ? "border-accent/30 bg-accent/5" :
                      vote.vote === "bearish" ? "border-destructive/30 bg-destructive/5" :
                      "border-border bg-muted/5"
                    )}
                    onClick={() => setExpandedAgent(isExpanded ? null : vote.agentId)}
                  >
                    <div className="p-4 flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className={cn(
                          "w-10 h-10 rounded-lg flex items-center justify-center font-bold",
                          vote.vote === "bullish" ? "bg-accent/20 text-accent" :
                          vote.vote === "bearish" ? "bg-destructive/20 text-destructive" :
                          "bg-muted/20 text-muted-foreground"
                        )}>
                          {vote.agentName[0]}
                        </div>
                        <div>
                          <div className="font-medium text-sm">{vote.agentName}</div>
                          <div className="text-xs text-muted-foreground">
                            {agent?.signalsToday} signals · {agent?.accuracy}% avg confidence
                          </div>
                        </div>
                      </div>
                      
                      <div className="flex items-center gap-4">
                        <div className="text-right">
                          <div className={cn(
                            "text-sm font-bold uppercase",
                            vote.vote === "bullish" ? "text-accent" :
                            vote.vote === "bearish" ? "text-destructive" :
                            "text-muted-foreground"
                          )}>
                            {vote.vote}
                          </div>
                          <div className="text-xs text-muted-foreground">{vote.confidence}% confidence</div>
                        </div>
                        
                        <svg
                          className={cn(
                            "w-5 h-5 text-muted-foreground transition-transform",
                            isExpanded && "rotate-180"
                          )}
                          fill="none"
                          viewBox="0 0 24 24"
                          stroke="currentColor"
                        >
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                        </svg>
                      </div>
                    </div>
                    
                    {isExpanded && (
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: "auto" }}
                        exit={{ opacity: 0, height: 0 }}
                        className="px-4 pb-4 border-t border-border/50"
                      >
                        <div className="pt-3 space-y-3">
                          <div>
                            <div className="text-xs text-muted-foreground mb-1">Reasoning</div>
                            <p className="text-sm">{vote.reasoning}</p>
                          </div>
                          <div className="flex gap-4 text-xs">
                            <div>
                              <span className="text-muted-foreground">Total Predictions: </span>
                              <span className="font-mono">{agent?.totalPredictions?.toLocaleString()}</span>
                            </div>
                            <div>
                              <span className="text-muted-foreground">Signals Today: </span>
                              <span className="font-mono">{agent?.signalsToday}</span>
                            </div>
                          </div>
                        </div>
                      </motion.div>
                    )}
                  </motion.div>
                )
              })}
            </div>
          </motion.div>
        </div>

        {/* Historical Chart & Predictions */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Historical Sentiment Chart */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="bg-card/50 backdrop-blur-sm border border-border rounded-xl p-6"
          >
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-sm font-medium text-muted-foreground">Historical Sentiment</h2>
              <div className="flex gap-1">
                {(["1M", "3M", "6M", "1Y"] as const).map((tf) => (
                  <Button
                    key={tf}
                    variant={timeframe === tf ? "default" : "ghost"}
                    size="sm"
                    onClick={() => setTimeframe(tf)}
                    className="h-7 px-2 text-xs"
                  >
                    {tf}
                  </Button>
                ))}
              </div>
            </div>

            <div className="h-64">
              {filteredSentimentHistory.length === 0 ? (
                <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
                  No historical sentiment in this range.
                </div>
              ) : (
                <ConsensusHistoryChart data={filteredSentimentHistory} />
              )}
            </div>

            <div className="flex justify-center gap-6 mt-4 text-xs">
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 rounded bg-accent" />
                <span className="text-muted-foreground">Bullish %</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 rounded bg-destructive" />
                <span className="text-muted-foreground">Bearish %</span>
              </div>
            </div>
          </motion.div>

          {/* Prediction Accuracy Tracker */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
            className="bg-card/50 backdrop-blur-sm border border-border rounded-xl p-6"
          >
            <div className="flex items-center justify-between mb-2">
              <h2 className="text-sm font-medium text-muted-foreground">Prediction Accuracy</h2>
              <div className="flex items-center gap-2 px-3 py-1 rounded-full bg-accent/10 border border-accent/20">
                <span className="text-xs text-muted-foreground">Aligned:</span>
                <span className="text-sm font-bold text-accent">{overallAccuracy}%</span>
              </div>
            </div>
            <p className="text-[10px] text-muted-foreground mb-4">
              Weighted CI (Whale 2×) vs WhaleAgent call · {alignedCount} aligned
              {undercalledCount > 0 ? ` · ${undercalledCount} under-called` : ""}
            </p>

            <div className="space-y-2 max-h-64 overflow-y-auto">
              {pastPredictions.length === 0 && (
                <div className="rounded-lg border border-border bg-muted/10 p-6 text-center text-sm text-muted-foreground">
                  No whale events indexed yet. Start the monitor or simulate a whale to build prediction history.
                </div>
              )}
              {pastPredictions.map((pred) => (
                <div
                  key={pred.id}
                  className={cn(
                    "p-3 rounded-lg border flex items-center justify-between",
                    pred.accurate
                      ? "border-accent/20 bg-accent/5"
                      : "border-destructive/20 bg-destructive/5"
                  )}
                >
                  <div className="flex items-center gap-3">
                    <div className={cn(
                      "w-8 h-8 rounded-full flex items-center justify-center",
                      pred.accurate ? "bg-accent/20" : "bg-destructive/20"
                    )}>
                      {pred.accurate ? (
                        <svg className="w-4 h-4 text-accent" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                        </svg>
                      ) : (
                        <svg className="w-4 h-4 text-destructive" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                        </svg>
                      )}
                    </div>
                    <div>
                      <div className="text-xs text-muted-foreground">{pred.date}</div>
                      <div className="flex items-center gap-2">
                        <span className={cn(
                          "text-xs font-bold uppercase",
                          pred.prediction === "bullish" ? "text-accent" :
                          pred.prediction === "bearish" ? "text-destructive" :
                          "text-muted-foreground"
                        )}>
                          {pred.prediction}
                        </span>
                        <span className="text-xs text-muted-foreground">@ {pred.confidence}%</span>
                      </div>
                    </div>
                  </div>
                  
                  <div className="text-right max-w-[45%]">
                    <div className="text-xs text-muted-foreground truncate" title={pred.priceTarget}>
                      {pred.priceTarget}
                    </div>
                    <div className="text-xs font-mono text-muted-foreground truncate" title={pred.actualPrice}>
                      {pred.actualPrice}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </motion.div>
        </div>
      </div>
    </AppShell>
  )
}

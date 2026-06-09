"use client"

import { memo, useMemo } from "react"
import { useShallow } from "zustand/react/shallow"
import { useConsensusHistory } from "@/hooks/use-live-data"
import { useAegisStore } from "@/lib/store"
import { cn } from "@/lib/utils"

export const AIConsensusWidget = memo(function AIConsensusWidget() {
  const { marketBias, marketConfidence, consensusVotes } = useAegisStore(
    useShallow((state) => ({
      marketBias: state.marketBias,
      marketConfidence: state.marketConfidence,
      consensusVotes: state.consensusVotes,
    })),
  )
  const { data: history } = useConsensusHistory()

  const bullishVotes = consensusVotes.filter((v) => v.vote === "bullish").length
  const bearishVotes = consensusVotes.filter((v) => v.vote === "bearish").length
  const neutralVotes = consensusVotes.filter((v) => v.vote === "neutral").length

  const trendBars = useMemo(() => {
    const rows = (history ?? []).slice(-14)
    if (!rows.length) return []
    const max = Math.max(...rows.map((r) => r.bullish + r.bearish + r.neutral), 1)
    return rows.map((row) => {
      const total = row.bullish + row.bearish + row.neutral
      const bullishShare = total ? (row.bullish / total) * 100 : 0
      return {
        height: Math.max(12, (total / max) * 100),
        bullishShare,
      }
    })
  }, [history])

  const radius = 80
  const circumference = 2 * Math.PI * radius
  const strokeDashoffset = circumference * (1 - marketConfidence / 100)

  return (
    <div className="bg-card/50 border border-border rounded-xl p-6">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-sm font-semibold text-foreground">AI Consensus Index</h3>
        <div
          className={cn(
            "px-2 py-0.5 rounded text-[10px] font-mono uppercase animate-pulse-dot",
            marketBias === "bullish"
              ? "bg-accent/20 text-accent"
              : marketBias === "bearish"
                ? "bg-destructive/20 text-destructive"
                : "bg-muted/20 text-muted-foreground",
          )}
        >
          {marketBias}
        </div>
      </div>

      <div className="flex items-center justify-center relative">
        <div className="absolute w-48 h-48 rounded-full border border-dashed border-primary/20 animate-slow-spin" />

        <svg width="200" height="200" className="transform -rotate-90">
          <circle
            cx="100"
            cy="100"
            r={radius}
            fill="none"
            stroke="currentColor"
            strokeWidth="8"
            className="text-muted/20"
          />
          <circle
            cx="100"
            cy="100"
            r={radius}
            fill="none"
            stroke="url(#consensusGradient)"
            strokeWidth="8"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={strokeDashoffset}
            className="transition-[stroke-dashoffset] duration-700 ease-out"
          />
          <defs>
            <linearGradient id="consensusGradient" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop
                offset="0%"
                stopColor={
                  marketBias === "bullish"
                    ? "#4ADE80"
                    : marketBias === "bearish"
                      ? "#EF4444"
                      : "#64748B"
                }
              />
              <stop
                offset="100%"
                stopColor={
                  marketBias === "bullish"
                    ? "#22D3EE"
                    : marketBias === "bearish"
                      ? "#F97316"
                      : "#94A3B8"
                }
              />
            </linearGradient>
          </defs>
        </svg>

        <div className="absolute flex flex-col items-center justify-center">
          <span
            className={cn(
              "text-4xl font-bold font-mono tabular-nums",
              marketBias === "bullish"
                ? "text-accent"
                : marketBias === "bearish"
                  ? "text-destructive"
                  : "text-muted-foreground",
            )}
          >
            {marketConfidence}%
          </span>
          <span className="text-xs text-muted-foreground">Confidence</span>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-3 gap-2 text-center">
        <div className="p-2 rounded bg-accent/10 border border-accent/20">
          <div className="text-lg font-bold text-accent">{bullishVotes}</div>
          <div className="text-[10px] text-muted-foreground uppercase">Bullish</div>
        </div>
        <div className="p-2 rounded bg-muted/10 border border-muted/20">
          <div className="text-lg font-bold text-muted-foreground">{neutralVotes}</div>
          <div className="text-[10px] text-muted-foreground uppercase">Neutral</div>
        </div>
        <div className="p-2 rounded bg-destructive/10 border border-destructive/20">
          <div className="text-lg font-bold text-destructive">{bearishVotes}</div>
          <div className="text-[10px] text-muted-foreground uppercase">Bearish</div>
        </div>
      </div>

      <div className="mt-4 flex items-end justify-between h-8 gap-1">
        {trendBars.length === 0 ? (
          <div className="flex-1 text-center text-[10px] text-muted-foreground py-2">
            Sentiment history appears after signals or on-chain votes
          </div>
        ) : (
          trendBars.map((bar, i) => (
            <div
              key={i}
              className={cn(
                "flex-1 rounded-t transition-[height] duration-300",
                bar.bullishShare >= 50
                  ? "bg-accent/50"
                  : bar.bullishShare < 35
                    ? "bg-destructive/50"
                    : "bg-muted/50",
              )}
              style={{ height: `${bar.height}%` }}
            />
          ))
        )}
      </div>
      <div className="flex justify-between text-[10px] text-muted-foreground mt-1">
        <span>{trendBars.length ? "Older" : ""}</span>
        <span>{trendBars.length ? "Recent" : ""}</span>
      </div>
    </div>
  )
})

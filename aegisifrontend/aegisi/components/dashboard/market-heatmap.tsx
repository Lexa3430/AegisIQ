"use client"

import { cn } from "@/lib/utils"
import { useMemo, useState } from "react"
import { useMarketHeatmap } from "@/hooks/use-live-data"

interface Token {
  symbol: string
  name: string
  accumulation: number // -100 to 100 (negative = dump risk)
  volume24h: number
  priceChange: number
}

type SortBy = "accumulation" | "volume" | "change"

export function MarketHeatmap() {
  const { data, isLoading, error } = useMarketHeatmap()
  const [sortBy, setSortBy] = useState<SortBy>("accumulation")
  const [hoveredToken, setHoveredToken] = useState<string | null>(null)
  const tokens = (data?.tokens ?? []) as Token[]

  const sortedTokens = useMemo(() => {
    return [...tokens].sort((a, b) => {
      if (sortBy === "accumulation") return b.accumulation - a.accumulation
      if (sortBy === "volume") return b.volume24h - a.volume24h
      return b.priceChange - a.priceChange
    })
  }, [tokens, sortBy])

  const getColor = (accumulation: number) => {
    if (accumulation > 60) return "bg-accent/80 hover:bg-accent"
    if (accumulation > 30) return "bg-accent/50 hover:bg-accent/70"
    if (accumulation > 0) return "bg-accent/30 hover:bg-accent/50"
    if (accumulation > -30) return "bg-destructive/30 hover:bg-destructive/50"
    if (accumulation > -60) return "bg-destructive/50 hover:bg-destructive/70"
    return "bg-destructive/80 hover:bg-destructive"
  }

  const formatVolume = (vol: number) => {
    if (vol >= 1e9) return `$${(vol / 1e9).toFixed(1)}B`
    return `$${(vol / 1e6).toFixed(0)}M`
  }

  return (
    <div className="bg-card/50 border border-border rounded-xl p-6">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h3 className="text-sm font-semibold text-foreground">Market Heatmap</h3>
          <div className="text-[10px] text-muted-foreground">
            {data?.source ? `Source: ${data.source}` : isLoading ? "Loading live market data" : "No provider data loaded"}
          </div>
        </div>
        <div className="flex gap-1">
          {(["accumulation", "volume", "change"] as const).map(s => (
            <button
              key={s}
              onClick={() => setSortBy(s)}
              className={cn(
                "px-2 py-1 rounded text-[10px] font-mono uppercase transition-colors",
                sortBy === s 
                  ? "bg-primary/20 text-primary border border-primary/30" 
                  : "bg-muted/10 text-muted-foreground hover:bg-muted/20"
              )}
            >
              {s === "accumulation" ? "Smart $" : s === "volume" ? "Vol" : "%Chg"}
            </button>
          ))}
        </div>
      </div>

      {(error || data?.provider_error) && (
        <div className="mb-3 rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
          {error?.message ?? data?.provider_error}
        </div>
      )}

      {!isLoading && sortedTokens.length === 0 ? (
        <div className="rounded-lg border border-border bg-muted/10 py-10 text-center text-sm text-muted-foreground">
          No live market tokens available.
        </div>
      ) : (
      <div className="grid grid-cols-4 gap-1.5">
        {sortedTokens.map((token) => (
          <div
            key={token.symbol}
            onMouseEnter={() => setHoveredToken(token.symbol)}
            onMouseLeave={() => setHoveredToken(null)}
            className={cn(
              "relative p-2 rounded-lg cursor-pointer transition-colors",
              getColor(token.accumulation),
              hoveredToken === token.symbol && "ring-2 ring-white/20 z-10"
            )}
          >
            <div className="text-xs font-bold text-white">{token.symbol}</div>
            <div className={cn(
              "text-[10px] font-mono",
              token.priceChange >= 0 ? "text-white/80" : "text-white/80"
            )}>
              {token.priceChange >= 0 ? "+" : ""}{token.priceChange}%
            </div>

            {hoveredToken === token.symbol && (
              <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 p-2 rounded bg-card border border-border shadow-xl z-20 w-36">
                <div className="text-xs font-bold text-foreground">{token.name}</div>
                <div className="text-[10px] text-muted-foreground mt-1">
                  Vol: {formatVolume(token.volume24h)}
                </div>
                <div className="text-[10px] mt-1">
                  <span className="text-muted-foreground">Smart Money: </span>
                  <span className={cn(
                    "font-bold",
                    token.accumulation > 0 ? "text-accent" : "text-destructive"
                  )}>
                    {token.accumulation > 0 ? "+" : ""}{token.accumulation}%
                  </span>
                </div>
                <div className="text-[9px] text-muted-foreground mt-1">
                  {token.accumulation > 50 ? "Strong Accumulation" :
                   token.accumulation > 0 ? "Mild Accumulation" :
                   token.accumulation > -50 ? "Distribution" : "Dump Risk"}
                </div>
              </div>
            )}
          </div>
        ))}
      </div>
      )}

      {/* Legend */}
      <div className="mt-4 flex items-center justify-center gap-4">
        <div className="flex items-center gap-1.5">
          <div className="w-3 h-3 rounded bg-accent" />
          <span className="text-[10px] text-muted-foreground">Accumulation</span>
        </div>
        <div className="flex items-center gap-1.5">
          <div className="w-3 h-3 rounded bg-destructive" />
          <span className="text-[10px] text-muted-foreground">Distribution</span>
        </div>
      </div>
    </div>
  )
}

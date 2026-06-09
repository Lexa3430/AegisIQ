"use client"

import { AppShell } from "@/components/layout/app-shell"
import { useFlowIntelligence } from "@/hooks/use-live-data"
import { cn } from "@/lib/utils"
import { motion } from "framer-motion"
import { Button } from "@/components/ui/button"

export default function FlowsPage() {
  const { data, isLoading, error, refresh } = useFlowIntelligence()
  const protocols = data?.protocols ?? []
  const bridges = data?.bridges ?? []
  const exchanges = data?.exchanges ?? []
  const bridgeFlowStatus = data?.bridge_flow_status ?? "unavailable"
  const bridgeVolumeAvailable =
    bridgeFlowStatus === "volume" && typeof data?.summary.bridgeVolume24h === "number"
  const bridgeLiquidityAvailable =
    bridgeFlowStatus === "liquidity_proxy" && typeof data?.summary.bridgeLiquidityTvl === "number"
  const exchangeFlowAvailable =
    data?.exchange_flow_status === "available" && typeof data?.summary.exchangeFlow24h === "number"
  const exchangeNetInflow = data?.summary.exchangeFlow24h ?? 0
  const providerNotes = data?.provider_notes ?? []

  const formatValue = (value: number) => {
    if (value >= 1e9) return `$${(value / 1e9).toFixed(1)}B`
    if (value >= 1e6) return `$${(value / 1e6).toFixed(1)}M`
    if (value >= 1e3) return `$${(value / 1e3).toFixed(0)}K`
    return `$${Math.round(value)}`
  }

  return (
    <AppShell>
      <div className="p-4 lg:p-6 space-y-6">
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
        >
          <div>
            <h1 className="text-2xl font-bold text-foreground">Flow Intelligence</h1>
            <p className="text-sm text-muted-foreground">
              {data?.source ? `Live provider: ${data.source}` : isLoading ? "Loading live liquidity data" : "No live provider data loaded"}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button size="sm" variant="outline" onClick={() => refresh()} disabled={isLoading}>
              {isLoading ? "Loading…" : "Refresh"}
            </Button>
            <div className="flex items-center gap-2 rounded-md border border-border bg-card/40 px-3 py-1.5">
              <span className={cn("h-2 w-2 rounded-full", data ? "bg-accent" : "bg-muted-foreground")} />
              <span className="text-[10px] font-mono text-muted-foreground">
                {data ? "LIVE DATA ONLY" : isLoading ? "LOADING" : "OFFLINE"}
              </span>
            </div>
          </div>
        </motion.div>

        {!isLoading && !data && !error && (
          <div className="rounded-md border border-border bg-muted/10 px-3 py-2 text-xs text-muted-foreground">
            No flow data loaded yet. Start the Python backend, then refresh.
          </div>
        )}

        {error && (
          <div className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive space-y-2">
            <p>{error.message}</p>
            <p className="text-muted-foreground">
              Run: <span className="font-mono">cd aegisiq/backend && source venv/bin/activate && uvicorn main:app --reload</span>
            </p>
          </div>
        )}

        {providerNotes.length > 0 && (
          <div className="rounded-md border border-primary/30 bg-primary/10 px-3 py-2 text-xs text-primary">
            {providerNotes.join(" ")}
          </div>
        )}

        {(data?.provider_errors?.length ?? 0) > 0 && (
          <div className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
            {data?.provider_errors?.join(" | ")}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className="rounded-xl border border-border bg-card/50 p-4">
            <div className="text-xs text-muted-foreground">Protocol TVL</div>
            <div className="text-2xl font-bold font-mono">
              {isLoading && !data ? "…" : formatValue(data?.summary?.protocolTvl ?? 0)}
            </div>
          </div>
          <div className="rounded-xl border border-border bg-card/50 p-4">
            <div className="text-xs text-muted-foreground">
              {bridgeVolumeAvailable ? "Bridge Volume 24h" : bridgeLiquidityAvailable ? "Bridge Liquidity (TVL)" : "Bridge Flow 24h"}
            </div>
            <div className="text-2xl font-bold font-mono">
              {bridgeVolumeAvailable
                ? formatValue(data?.summary.bridgeVolume24h ?? 0)
                : bridgeLiquidityAvailable
                  ? formatValue(data?.summary.bridgeLiquidityTvl ?? 0)
                  : "Unavailable"}
            </div>
            {bridgeLiquidityAvailable && (
              <div className="text-[10px] text-muted-foreground mt-1">TVL proxy — set DEFILLAMA_PRO_API_KEY for real volume</div>
            )}
          </div>
          <div className="rounded-xl border border-border bg-card/50 p-4">
            <div className="text-xs text-muted-foreground">CEX Net Inflows 24h</div>
            <div
              className={cn(
                "text-2xl font-bold font-mono",
                exchangeFlowAvailable && exchangeNetInflow >= 0 ? "text-accent" : "",
                exchangeFlowAvailable && exchangeNetInflow < 0 ? "text-destructive" : ""
              )}
            >
              {exchangeFlowAvailable
                ? `${exchangeNetInflow >= 0 ? "+" : "-"}${formatValue(Math.abs(exchangeNetInflow))}`
                : "Unavailable"}
            </div>
            {exchangeFlowAvailable ? (
              <div className="text-[10px] text-muted-foreground mt-1">DeFiLlama CEX reserve flows (all tracked exchanges)</div>
            ) : (
              <div className="text-[10px] text-muted-foreground mt-1">CEX provider unreachable</div>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <section className="rounded-xl border border-border bg-card/50 p-6">
            <h2 className="text-sm font-semibold mb-4">Top Protocol Liquidity</h2>
            {!isLoading && protocols.length === 0 ? (
              <div className="rounded-lg border border-border bg-muted/10 p-8 text-center text-sm text-muted-foreground">
                No protocol liquidity rows available from the provider.
              </div>
            ) : (
              <div className="space-y-3">
                {protocols.map((protocol) => (
                  <div key={protocol.id} className="rounded-lg border border-border bg-muted/10 p-3">
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <div className="text-sm font-medium">{protocol.label}</div>
                        <div className="text-[10px] text-muted-foreground">DeFiLlama protocol TVL</div>
                      </div>
                      <div className="text-right">
                        <div className="font-mono text-sm font-bold">{formatValue(protocol.volume)}</div>
                        <div className={cn("text-[10px] font-mono", protocol.change24h >= 0 ? "text-accent" : "text-destructive")}>
                          {protocol.change24h >= 0 ? "+" : ""}{protocol.change24h.toFixed(2)}%
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="rounded-xl border border-border bg-card/50 p-6">
            <h2 className="text-sm font-semibold mb-4">
              {bridgeLiquidityAvailable ? "Bridge Liquidity" : "Bridge Activity"}
            </h2>
            {!isLoading && bridges.length === 0 ? (
              <div className="rounded-lg border border-border bg-muted/10 p-8 text-center text-sm text-muted-foreground">
                No bridge data available from the provider.
              </div>
            ) : (
              <div className="space-y-3">
                {bridges.map((bridge) => (
                  <div key={bridge.id} className="rounded-lg border border-border bg-muted/10 p-3">
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <div className="text-sm font-medium">{bridge.name}</div>
                        <div className="text-[10px] text-muted-foreground">
                          {bridge.metric === "tvl" ? "Bridge TVL (free API)" : "24h bridge volume"}
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="font-mono text-sm font-bold">
                          {bridge.metric === "tvl"
                            ? formatValue(bridge.liquidityTvl ?? 0)
                            : formatValue(bridge.volume24h ?? 0)}
                        </div>
                        {bridge.metric === "tvl" && typeof bridge.change24h === "number" && (
                          <div className={cn("text-[10px] font-mono", bridge.change24h >= 0 ? "text-accent" : "text-destructive")}>
                            {bridge.change24h >= 0 ? "+" : ""}{bridge.change24h.toFixed(2)}%
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="rounded-xl border border-border bg-card/50 p-6">
            <h2 className="text-sm font-semibold mb-4">CEX Reserve Flows</h2>
            {!isLoading && exchanges.length === 0 ? (
              <div className="rounded-lg border border-border bg-muted/10 p-8 text-center text-sm text-muted-foreground">
                No CEX inflow rows available from the provider.
              </div>
            ) : (
              <div className="space-y-3">
                {exchanges.map((exchange) => (
                  <div key={exchange.id} className="rounded-lg border border-border bg-muted/10 p-3">
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <div className="text-sm font-medium">{exchange.name}</div>
                        <div className="text-[10px] text-muted-foreground">24h net reserve inflow</div>
                      </div>
                      <div className="text-right">
                        <div
                          className={cn(
                            "font-mono text-sm font-bold",
                            exchange.inflows24h >= 0 ? "text-accent" : "text-destructive"
                          )}
                        >
                          {exchange.inflows24h >= 0 ? "+" : "-"}
                          {formatValue(Math.abs(exchange.inflows24h))}
                        </div>
                        {exchange.spotVolume24h > 0 && (
                          <div className="text-[10px] text-muted-foreground font-mono">
                            spot {formatValue(exchange.spotVolume24h)}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </AppShell>
  )
}

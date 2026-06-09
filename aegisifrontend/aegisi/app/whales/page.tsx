"use client"

import { AppShell } from "@/components/layout/app-shell"
import { motion } from "framer-motion"
import { useMemo, useState } from "react"
import { cn } from "@/lib/utils"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { useWhaleRadar } from "@/hooks/use-live-data"
import type { BackendWhaleRadarRow } from "@/lib/api"
import { formatCompactUsd, shortAddress } from "@/lib/utils"

const EXPLORER_BASE = "https://sepolia.mantlescan.xyz"

function formatMnt(value: number | null | undefined) {
  if (value === null || value === undefined) return "—"
  if (Math.abs(value) >= 1e6) return `${(value / 1e6).toFixed(2)}M MNT`
  if (Math.abs(value) >= 1e3) return `${(value / 1e3).toFixed(1)}K MNT`
  return `${value.toLocaleString(undefined, { maximumFractionDigits: 2 })} MNT`
}

function sourceBadge(source: BackendWhaleRadarRow["source"]) {
  if (source === "onchain") return { label: "ON-CHAIN", className: "bg-accent/10 text-accent border-accent/30" }
  if (source === "simulated") return { label: "SIM", className: "bg-muted/20 text-muted-foreground border-border" }
  return { label: "MIXED", className: "bg-yellow-500/10 text-yellow-500 border-yellow-500/30" }
}

export default function WhaleRadarPage() {
  const [onchainOnly, setOnchainOnly] = useState(true)
  const { data, isLoading, error, refresh } = useWhaleRadar(onchainOnly)
  const [searchQuery, setSearchQuery] = useState("")
  const [sortBy, setSortBy] = useState<"balance" | "netFlow" | "volume" | "risk">("balance")
  const [selectedWhale, setSelectedWhale] = useState<BackendWhaleRadarRow | null>(null)

  const filteredWhales = useMemo(() => {
    return (data?.whales ?? [])
      .filter((whale) => {
        const q = searchQuery.toLowerCase()
        return (
          whale.wallet.toLowerCase().includes(q) ||
          whale.classification.toLowerCase().includes(q) ||
          whale.latest_tx_hash.toLowerCase().includes(q)
        )
      })
      .sort((a, b) => {
        if (sortBy === "balance") return (b.balance_mnt ?? 0) - (a.balance_mnt ?? 0)
        if (sortBy === "netFlow") return Math.abs(b.net_flow_mnt) - Math.abs(a.net_flow_mnt)
        if (sortBy === "volume") return b.volume_mnt - a.volume_mnt
        return b.risk_score - a.risk_score
      })
  }, [data?.whales, searchQuery, sortBy])

  return (
    <AppShell>
      <div className="p-4 lg:p-6 space-y-6">
        <motion.div initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }}>
          <h1 className="text-2xl font-bold text-foreground">Whale Radar</h1>
          <p className="text-sm text-muted-foreground">
            Live Mantle Sepolia balances (RPC) · indexed transfers (DB) · USD via CoinGecko
          </p>
        </motion.div>

        <div className="rounded-md border border-border bg-muted/10 px-3 py-2 text-xs text-muted-foreground flex flex-wrap gap-3 items-center">
          <span>
            MNT/USD:{" "}
            <span className="font-mono text-foreground">
              {data?.mnt_price_usd != null ? `$${data.mnt_price_usd.toFixed(4)}` : "unavailable"}
            </span>
          </span>
          <span>
            Chain:{" "}
            <span className={data?.chain_connected ? "text-accent" : "text-destructive"}>
              {data?.chain_connected ? `connected · block ${data.latest_block ?? "—"}` : "offline"}
            </span>
          </span>
          <span className="font-mono">source: {data?.source ?? "—"}</span>
          {isLoading && <span className="text-primary">Refreshing…</span>}
          {error && <span className="text-destructive">{error.message}</span>}
          <Button size="sm" variant="outline" className="h-7 ml-auto" onClick={() => refresh()}>
            Refresh
          </Button>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex flex-col sm:flex-row gap-3"
        >
          <div className="relative flex-1">
            <Input
              placeholder="Search wallet, classification, or tx hash..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
          <Button
            variant={onchainOnly ? "default" : "outline"}
            size="sm"
            onClick={() => setOnchainOnly(true)}
          >
            On-chain only
          </Button>
          <Button
            variant={!onchainOnly ? "default" : "outline"}
            size="sm"
            onClick={() => setOnchainOnly(false)}
          >
            Include simulated
          </Button>
        </motion.div>

        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="bg-card/50 backdrop-blur-sm border border-border rounded-xl overflow-hidden"
        >
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-border bg-muted/30">
                  <th className="text-left p-4 text-xs font-medium text-muted-foreground">Wallet</th>
                  <th
                    className="text-right p-4 text-xs font-medium text-muted-foreground cursor-pointer"
                    onClick={() => setSortBy("balance")}
                  >
                    Balance {sortBy === "balance" && "↓"}
                  </th>
                  <th
                    className="text-right p-4 text-xs font-medium text-muted-foreground cursor-pointer"
                    onClick={() => setSortBy("netFlow")}
                  >
                    Net flow {sortBy === "netFlow" && "↓"}
                  </th>
                  <th
                    className="text-right p-4 text-xs font-medium text-muted-foreground cursor-pointer"
                    onClick={() => setSortBy("volume")}
                  >
                    Volume {sortBy === "volume" && "↓"}
                  </th>
                  <th
                    className="text-right p-4 text-xs font-medium text-muted-foreground cursor-pointer"
                    onClick={() => setSortBy("risk")}
                  >
                    Risk {sortBy === "risk" && "↓"}
                  </th>
                  <th className="text-left p-4 text-xs font-medium text-muted-foreground">Class</th>
                  <th className="text-right p-4 text-xs font-medium text-muted-foreground">Activity</th>
                </tr>
              </thead>
              <tbody>
                {!isLoading && filteredWhales.length === 0 && (
                  <tr>
                    <td colSpan={7} className="p-12 text-center text-sm text-muted-foreground">
                      {onchainOnly
                        ? "No on-chain whales yet. Start the monitor on the dashboard."
                        : "No whales indexed yet."}
                    </td>
                  </tr>
                )}
                {filteredWhales.map((whale, index) => {
                  const badge = sourceBadge(whale.source)
                  return (
                    <motion.tr
                      key={whale.wallet}
                      initial={{ opacity: 0, x: -20 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: index * 0.03 }}
                      onClick={() => setSelectedWhale(whale)}
                      className="border-b border-border/50 hover:bg-muted/20 cursor-pointer"
                    >
                      <td className="p-4">
                        <div className="flex items-center gap-2">
                          <div>
                            <a
                              href={`${EXPLORER_BASE}/address/${whale.wallet}`}
                              target="_blank"
                              rel="noreferrer"
                              onClick={(e) => e.stopPropagation()}
                              className="font-mono text-sm text-primary hover:underline"
                              title={whale.wallet}
                            >
                              {shortAddress(whale.wallet)}
                            </a>
                            <div className="text-[10px] text-muted-foreground">{whale.chain}</div>
                          </div>
                          <span className={cn("text-[9px] px-1.5 py-0.5 rounded border font-mono", badge.className)}>
                            {badge.label}
                          </span>
                        </div>
                      </td>
                      <td className="p-4 text-right">
                        <div className="font-mono text-sm font-bold">{formatMnt(whale.balance_mnt)}</div>
                        <div className="text-[10px] text-muted-foreground font-mono">
                          {whale.balance_usd != null ? formatCompactUsd(whale.balance_usd) : "—"}
                        </div>
                      </td>
                      <td className="p-4 text-right">
                        <div
                          className={cn(
                            "font-mono text-sm font-bold",
                            whale.net_flow_mnt >= 0 ? "text-accent" : "text-destructive",
                          )}
                        >
                          {whale.net_flow_mnt >= 0 ? "+" : ""}
                          {formatMnt(whale.net_flow_mnt)}
                        </div>
                        <div className="text-[10px] text-muted-foreground font-mono">
                          {whale.net_flow_usd != null ? formatCompactUsd(whale.net_flow_usd) : "—"}
                        </div>
                      </td>
                      <td className="p-4 text-right">
                        <div className="font-mono text-sm">{formatMnt(whale.volume_mnt)}</div>
                        <div className="text-[10px] text-muted-foreground font-mono">
                          {whale.volume_usd != null ? formatCompactUsd(whale.volume_usd) : "—"}
                        </div>
                      </td>
                      <td className="p-4 text-right">
                        <span className="text-xs font-mono">{whale.risk_score}</span>
                      </td>
                      <td className="p-4">
                        <span className="text-xs px-2 py-1 rounded bg-primary/10 text-primary border border-primary/20">
                          {whale.classification}
                        </span>
                      </td>
                      <td className="p-4 text-right text-xs text-muted-foreground">
                        {whale.last_activity}
                        <div className="text-[10px] font-mono">{whale.onchain_tx_count} txs</div>
                      </td>
                    </motion.tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </motion.div>

        <Dialog open={!!selectedWhale} onOpenChange={() => setSelectedWhale(null)}>
          <DialogContent className="bg-card border-border max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="font-mono text-sm break-all">{selectedWhale?.wallet}</DialogTitle>
            </DialogHeader>
            {selectedWhale && (
              <div className="space-y-4 text-sm">
                <div className="grid grid-cols-2 gap-3">
                  <div className="p-3 rounded border border-border bg-muted/10">
                    <div className="text-xs text-muted-foreground">Balance</div>
                    <div className="font-mono font-bold">{formatMnt(selectedWhale.balance_mnt)}</div>
                    <div className="text-xs text-muted-foreground">
                      {selectedWhale.balance_usd != null ? formatCompactUsd(selectedWhale.balance_usd) : "—"}
                    </div>
                  </div>
                  <div className="p-3 rounded border border-border bg-muted/10">
                    <div className="text-xs text-muted-foreground">Net flow</div>
                    <div className="font-mono font-bold">{formatMnt(selectedWhale.net_flow_mnt)}</div>
                  </div>
                </div>
                {selectedWhale.latest_signal && (
                  <div className="p-3 rounded border border-primary/20 bg-primary/5 text-xs text-muted-foreground">
                    {selectedWhale.latest_signal}
                  </div>
                )}
                <div>
                  <div className="text-xs text-muted-foreground mb-2">Indexed transactions</div>
                  <div className="space-y-2 max-h-64 overflow-y-auto">
                    {selectedWhale.transactions.map((tx) => (
                      <div
                        key={tx.tx_hash}
                        className="flex justify-between gap-2 p-2 rounded border border-border bg-muted/5 text-xs font-mono"
                      >
                        <span className={tx.direction === "in" ? "text-accent" : "text-destructive"}>
                          {tx.direction === "in" ? "+" : "-"}
                          {tx.amount_mnt} {tx.token}
                        </span>
                        <a
                          href={`${EXPLORER_BASE}/tx/${tx.tx_hash}`}
                          target="_blank"
                          rel="noreferrer"
                          className="text-primary hover:underline shrink-0"
                        >
                          {tx.simulated ? "sim" : `block ${tx.block_number}`}
                        </a>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </DialogContent>
        </Dialog>
      </div>
    </AppShell>
  )
}

"use client"

import { memo } from "react"
import { useAegisStore } from "@/lib/store"
import { cn, shortAddress } from "@/lib/utils"
import { useState } from "react"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"

export const LiveWhaleFeed = memo(function LiveWhaleFeed() {
  const whaleTransactions = useAegisStore((state) => state.whaleTransactions)
  const [selectedWallet, setSelectedWallet] = useState<typeof whaleTransactions[0] | null>(null)

  return (
    <div className="bg-card/50 border border-border rounded-xl p-6 h-full">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-sm font-semibold text-foreground">Live Whale Feed</h3>
        <div className="flex items-center gap-1.5">
          <div className="w-2 h-2 rounded-full bg-accent animate-pulse-dot" />
          <span className="text-[10px] text-muted-foreground font-mono">
            {whaleTransactions.length > 0 ? "LIVE" : "IDLE"}
          </span>
        </div>
      </div>

      <div className="space-y-3 max-h-[400px] overflow-y-auto custom-scrollbar">
        {whaleTransactions.length === 0 && (
          <div className="rounded-lg border border-border bg-muted/10 p-6 text-center text-sm text-muted-foreground">
            No whale transfers indexed yet. Start the monitor or simulate a whale event.
          </div>
        )}
        {whaleTransactions.map((tx) => (
          <div
            key={tx.id}
            onClick={() => setSelectedWallet(tx)}
            className={cn(
              "p-3 rounded-lg border cursor-pointer transition-colors",
              tx.action === "buy" ? "bg-accent/5 border-accent/20 hover:border-accent/40" :
              tx.action === "sell" ? "bg-destructive/5 border-destructive/20 hover:border-destructive/40" :
              "bg-primary/5 border-primary/20 hover:border-primary/40"
            )}
          >
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                <div className={cn(
                  "w-8 h-8 rounded-lg flex items-center justify-center text-xs font-bold",
                  tx.action === "buy" ? "bg-accent/20 text-accent" :
                  tx.action === "sell" ? "bg-destructive/20 text-destructive" :
                  "bg-primary/20 text-primary"
                )}>
                  {tx.action === "buy" ? "B" : tx.action === "sell" ? "S" : "T"}
                </div>
                <div>
                  <div className="font-mono text-xs text-foreground">{shortAddress(tx.address)}</div>
                  <div className="text-[10px] text-muted-foreground">{tx.chain}</div>
                </div>
              </div>
              <div className="text-right">
                <div className={cn(
                  "font-bold text-sm",
                  tx.action === "buy" ? "text-accent" :
                  tx.action === "sell" ? "text-destructive" :
                  "text-primary"
                )}>
                  {tx.amount}
                </div>
                <div className="text-[10px] text-muted-foreground">{tx.token}</div>
              </div>
            </div>

            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-muted/50 text-muted-foreground">
                  {tx.classification}
                </span>
                <span className="text-[10px] text-muted-foreground">{tx.timestamp}</span>
              </div>
              <div className="flex items-center gap-1">
                <span className="text-[10px] text-muted-foreground">Confidence:</span>
                <div className="w-16 h-1.5 bg-muted/30 rounded-full overflow-hidden">
                  <div
                    className={cn(
                      "h-full rounded-full",
                      tx.confidence > 70 ? "bg-accent" :
                      tx.confidence > 50 ? "bg-primary" :
                      "bg-muted-foreground"
                    )}
                    style={{ width: `${tx.confidence}%` }}
                  />
                </div>
                <span className="text-[10px] font-mono text-muted-foreground">{tx.confidence}%</span>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Wallet Detail Modal */}
      <Dialog open={!!selectedWallet} onOpenChange={() => setSelectedWallet(null)}>
        <DialogContent className="bg-card border-border">
          <DialogHeader>
            <DialogTitle className="font-mono text-xs break-all">{selectedWallet?.address}</DialogTitle>
          </DialogHeader>
          {selectedWallet && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="p-3 rounded bg-muted/10 border border-border">
                  <div className="text-xs text-muted-foreground">Action</div>
                  <div className={cn(
                    "text-lg font-bold capitalize",
                    selectedWallet.action === "buy" ? "text-accent" :
                    selectedWallet.action === "sell" ? "text-destructive" :
                    "text-primary"
                  )}>
                    {selectedWallet.action}
                  </div>
                </div>
                <div className="p-3 rounded bg-muted/10 border border-border">
                  <div className="text-xs text-muted-foreground">Amount</div>
                  <div className="text-lg font-bold">{selectedWallet.amount}</div>
                </div>
                <div className="p-3 rounded bg-muted/10 border border-border">
                  <div className="text-xs text-muted-foreground">Token</div>
                  <div className="text-lg font-bold">{selectedWallet.token}</div>
                </div>
                <div className="p-3 rounded bg-muted/10 border border-border">
                  <div className="text-xs text-muted-foreground">Chain</div>
                  <div className="text-lg font-bold">{selectedWallet.chain}</div>
                </div>
              </div>
              <div className="p-3 rounded bg-muted/10 border border-border">
                <div className="text-xs text-muted-foreground mb-2">AI Classification</div>
                <div className="text-sm">{selectedWallet.classification}</div>
                <div className="mt-2 flex items-center gap-2">
                  <span className="text-xs text-muted-foreground">Confidence:</span>
                  <div className="flex-1 h-2 bg-muted/30 rounded-full overflow-hidden">
                    <div 
                      className="h-full bg-primary rounded-full"
                      style={{ width: `${selectedWallet.confidence}%` }}
                    />
                  </div>
                  <span className="text-xs font-mono">{selectedWallet.confidence}%</span>
                </div>
              </div>
              <div className="p-3 rounded bg-muted/10 border border-border">
                <div className="text-xs text-muted-foreground mb-2">Risk Score</div>
                <div className="flex items-center gap-2">
                  <div className="flex-1 h-2 bg-muted/30 rounded-full overflow-hidden">
                    <div 
                      className={cn(
                        "h-full rounded-full",
                        selectedWallet.riskScore > 60 ? "bg-destructive" :
                        selectedWallet.riskScore > 30 ? "bg-yellow-500" :
                        "bg-accent"
                      )}
                      style={{ width: `${selectedWallet.riskScore}%` }}
                    />
                  </div>
                  <span className="text-xs font-mono">{selectedWallet.riskScore}/100</span>
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
})

"use client"

import { motion } from "framer-motion"
import { useAegisStore } from "@/lib/store"
import { cn } from "@/lib/utils"
import { useState } from "react"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"

export function AgentStatusPanel() {
  const agents = useAegisStore((state) => state.agents)
  const [selectedAgent, setSelectedAgent] = useState<typeof agents[0] | null>(null)

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-card/50 border border-border rounded-xl p-6"
    >
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-sm font-semibold text-foreground">AI Agent Status</h3>
        <span className="text-[10px] text-muted-foreground font-mono">
          {agents.filter(a => a.status === "active" || a.status === "scanning").length}/{agents.length} ACTIVE
        </span>
      </div>

      <div className="space-y-3">
        {agents.length === 0 && (
          <div className="rounded-lg border border-border bg-muted/10 p-6 text-center text-sm text-muted-foreground">
            No live agent records yet.
          </div>
        )}
        {agents.map((agent) => (
          <div
            key={agent.id}
            onClick={() => setSelectedAgent(agent)}
            className="p-3 rounded-lg bg-muted/5 border border-border hover:border-primary/30 cursor-pointer transition-all hover:bg-muted/10"
          >
            <div className="flex items-center gap-3">
              {/* Avatar */}
              <div className={cn(
                "w-10 h-10 rounded-lg flex items-center justify-center text-lg font-bold",
                agent.bias === "bullish" ? "bg-accent/20 text-accent" :
                agent.bias === "bearish" ? "bg-destructive/20 text-destructive" :
                "bg-primary/20 text-primary"
              )}>
                {agent.avatar}
              </div>

              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between">
                  <span className="font-medium text-sm">{agent.name}</span>
                  <div className="flex items-center gap-1">
                    <div
                      className={cn(
                        "w-2 h-2 rounded-full",
                        agent.status === "active" ? "bg-accent" :
                        agent.status === "scanning" ? "bg-primary" :
                        "bg-muted-foreground"
                      )}
                    />
                    <span className={cn(
                      "text-[10px] font-mono uppercase",
                      agent.status === "active" ? "text-accent" :
                      agent.status === "scanning" ? "text-primary" :
                      "text-muted-foreground"
                    )}>
                      {agent.status}
                    </span>
                  </div>
                </div>

                {/* Thinking stream */}
                <div className="mt-1 overflow-hidden">
                  <p
                    key={agent.thinking}
                    className="text-[11px] text-muted-foreground truncate"
                  >
                    <span className="text-primary mr-1">{'>'}</span>
                    {agent.thinking}
                  </p>
                </div>

                {/* Stats row */}
                <div className="flex items-center gap-3 mt-2">
                  <span className="text-[10px] text-muted-foreground">
                    Accuracy: <span className="text-foreground font-mono">{agent.accuracy}%</span>
                  </span>
                  <span className="text-[10px] text-muted-foreground">
                    Signals: <span className="text-foreground font-mono">{agent.signalsToday}</span>
                  </span>
                  <span className={cn(
                    "text-[10px] px-1.5 py-0.5 rounded uppercase font-mono",
                    agent.bias === "bullish" ? "bg-accent/20 text-accent" :
                    agent.bias === "bearish" ? "bg-destructive/20 text-destructive" :
                    "bg-muted/20 text-muted-foreground"
                  )}>
                    {agent.bias}
                  </span>
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Agent Detail Modal */}
      <Dialog open={!!selectedAgent} onOpenChange={() => setSelectedAgent(null)}>
        <DialogContent className="bg-card border-border max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-3">
              <div className={cn(
                "w-10 h-10 rounded-lg flex items-center justify-center text-lg font-bold",
                selectedAgent?.bias === "bullish" ? "bg-accent/20 text-accent" :
                selectedAgent?.bias === "bearish" ? "bg-destructive/20 text-destructive" :
                "bg-primary/20 text-primary"
              )}>
                {selectedAgent?.avatar}
              </div>
              {selectedAgent?.name}
            </DialogTitle>
          </DialogHeader>
          {selectedAgent && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div className="p-3 rounded bg-muted/10 border border-border">
                  <div className="text-xs text-muted-foreground">Accuracy</div>
                  <div className="text-2xl font-bold text-accent">{selectedAgent.accuracy}%</div>
                </div>
                <div className="p-3 rounded bg-muted/10 border border-border">
                  <div className="text-xs text-muted-foreground">Win Rate</div>
                  <div className="text-2xl font-bold text-primary">{selectedAgent.winRate}%</div>
                </div>
                <div className="p-3 rounded bg-muted/10 border border-border">
                  <div className="text-xs text-muted-foreground">Signals Today</div>
                  <div className="text-2xl font-bold">{selectedAgent.signalsToday}</div>
                </div>
                <div className="p-3 rounded bg-muted/10 border border-border">
                  <div className="text-xs text-muted-foreground">Total Predictions</div>
                  <div className="text-2xl font-bold">{selectedAgent.totalPredictions.toLocaleString()}</div>
                </div>
              </div>

              <div className="p-3 rounded bg-muted/10 border border-border">
                <div className="text-xs text-muted-foreground mb-2">Current Analysis</div>
                <div className="font-mono text-sm text-primary">
                  {'>'} {selectedAgent.thinking}
                </div>
              </div>

              <div className="p-3 rounded bg-muted/10 border border-border">
                <div className="text-xs text-muted-foreground mb-2">Market Bias</div>
                <div className={cn(
                  "inline-flex items-center gap-2 px-3 py-1.5 rounded uppercase font-bold",
                  selectedAgent.bias === "bullish" ? "bg-accent/20 text-accent" :
                  selectedAgent.bias === "bearish" ? "bg-destructive/20 text-destructive" :
                  "bg-muted/20 text-muted-foreground"
                )}>
                  <motion.div
                    className={cn(
                      "w-2 h-2 rounded-full",
                      selectedAgent.bias === "bullish" ? "bg-accent" :
                      selectedAgent.bias === "bearish" ? "bg-destructive" :
                      "bg-muted-foreground"
                    )}
                    animate={{ scale: [1, 1.3, 1] }}
                    transition={{ duration: 1, repeat: Infinity }}
                  />
                  {selectedAgent.bias}
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </motion.div>
  )
}

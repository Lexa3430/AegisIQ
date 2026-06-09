"use client"

import { motion } from "framer-motion"

interface AgentCardProps {
  name: string
  status: "active" | "scanning" | "idle"
  accuracy: number
  signalsToday: number
  bias: "bullish" | "bearish" | "neutral"
  avatar: string
  thinking?: string
  delay?: number
}

export function AgentCard({ 
  name, 
  status, 
  accuracy, 
  signalsToday, 
  bias, 
  avatar,
  thinking,
  delay = 0 
}: AgentCardProps) {
  const statusColors = {
    active: "text-accent bg-accent/10 border-accent/30",
    scanning: "text-primary bg-primary/10 border-primary/30",
    idle: "text-muted-foreground bg-muted/10 border-muted/30"
  }

  const biasColors = {
    bullish: "text-accent",
    bearish: "text-destructive",
    neutral: "text-muted-foreground"
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay }}
      whileHover={{ scale: 1.02, y: -2 }}
      className="relative p-4 rounded-lg border border-border bg-card/50 backdrop-blur-sm overflow-hidden"
    >
      {/* Animated background pulse for active agents */}
      {status === "active" && (
        <motion.div
          className="absolute inset-0 bg-accent/5"
          animate={{ opacity: [0.05, 0.15, 0.05] }}
          transition={{ duration: 2, repeat: Infinity }}
        />
      )}

      <div className="relative z-10">
        {/* Header */}
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            {/* Avatar with pulse */}
            <div className="relative">
              <motion.div
                className="w-10 h-10 rounded-full bg-gradient-to-br from-primary/20 to-accent/20 flex items-center justify-center text-xl border border-primary/30"
                animate={status === "active" ? { 
                  boxShadow: [
                    "0 0 10px rgba(56, 189, 248, 0.3)",
                    "0 0 20px rgba(56, 189, 248, 0.5)",
                    "0 0 10px rgba(56, 189, 248, 0.3)"
                  ]
                } : {}}
                transition={{ duration: 1.5, repeat: Infinity }}
              >
                {avatar}
              </motion.div>
              
              {/* Status indicator */}
              <motion.div
                className={`absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2 border-card ${
                  status === "active" ? "bg-accent" : status === "scanning" ? "bg-primary" : "bg-muted"
                }`}
                animate={status !== "idle" ? { scale: [1, 1.2, 1] } : {}}
                transition={{ duration: 1, repeat: Infinity }}
              />
            </div>

            <div>
              <h3 className="font-semibold text-foreground">{name}</h3>
              <span className={`text-xs font-mono uppercase ${statusColors[status].split(" ")[0]}`}>
                {status}
              </span>
            </div>
          </div>

          {/* Bias indicator */}
          <div className={`px-2 py-1 rounded text-xs font-bold uppercase ${biasColors[bias]}`}>
            {bias}
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 gap-3 mb-3">
          <div className="p-2 rounded bg-secondary/30">
            <div className="text-xs text-muted-foreground mb-1">Accuracy</div>
            <div className="flex items-center gap-2">
              <span className="text-lg font-bold text-accent">{accuracy}%</span>
              <div className="flex-1 h-1 bg-secondary rounded-full overflow-hidden">
                <motion.div
                  className="h-full bg-accent rounded-full"
                  initial={{ width: 0 }}
                  animate={{ width: `${accuracy}%` }}
                  transition={{ duration: 1, delay: delay + 0.2 }}
                />
              </div>
            </div>
          </div>

          <div className="p-2 rounded bg-secondary/30">
            <div className="text-xs text-muted-foreground mb-1">Signals Today</div>
            <span className="text-lg font-bold text-primary">{signalsToday}</span>
          </div>
        </div>

        {/* AI thinking stream */}
        {thinking && status !== "idle" && (
          <motion.div 
            className="p-2 rounded bg-background/50 border border-border"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: delay + 0.5 }}
          >
            <div className="flex items-center gap-2 text-xs">
              <motion.span
                animate={{ opacity: [0.5, 1, 0.5] }}
                transition={{ duration: 1.5, repeat: Infinity }}
                className="text-primary"
              >
                ●
              </motion.span>
              <span className="text-muted-foreground font-mono truncate">{thinking}</span>
            </div>
          </motion.div>
        )}
      </div>
    </motion.div>
  )
}

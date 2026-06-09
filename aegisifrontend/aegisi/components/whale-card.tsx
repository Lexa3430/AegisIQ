"use client"

import { motion } from "framer-motion"

interface WhaleCardProps {
  address: string
  amount: string
  action: "buy" | "sell" | "transfer"
  token: string
  confidence: number
  classification: string
  timestamp: string
  delay?: number
}

export function WhaleCard({ 
  address, 
  amount, 
  action, 
  token, 
  confidence, 
  classification,
  timestamp,
  delay = 0 
}: WhaleCardProps) {
  const actionColors = {
    buy: "text-accent border-accent/30 bg-accent/5",
    sell: "text-destructive border-destructive/30 bg-destructive/5",
    transfer: "text-primary border-primary/30 bg-primary/5"
  }

  const actionIcons = {
    buy: "↑",
    sell: "↓",
    transfer: "→"
  }

  return (
    <motion.div
      initial={{ opacity: 0, x: 50, scale: 0.95 }}
      animate={{ opacity: 1, x: 0, scale: 1 }}
      transition={{ duration: 0.5, delay }}
      whileHover={{ scale: 1.02, x: 5 }}
      className={`relative p-4 rounded-lg border backdrop-blur-sm ${actionColors[action]}`}
    >
      {/* Animated border glow */}
      <motion.div
        className="absolute inset-0 rounded-lg opacity-50"
        animate={{
          boxShadow: action === "buy" 
            ? ["0 0 10px rgba(74, 222, 128, 0.2)", "0 0 20px rgba(74, 222, 128, 0.4)", "0 0 10px rgba(74, 222, 128, 0.2)"]
            : action === "sell"
            ? ["0 0 10px rgba(248, 113, 113, 0.2)", "0 0 20px rgba(248, 113, 113, 0.4)", "0 0 10px rgba(248, 113, 113, 0.2)"]
            : ["0 0 10px rgba(56, 189, 248, 0.2)", "0 0 20px rgba(56, 189, 248, 0.4)", "0 0 10px rgba(56, 189, 248, 0.2)"]
        }}
        transition={{ duration: 2, repeat: Infinity }}
      />

      <div className="relative z-10">
        {/* Header row */}
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <motion.span 
              className="text-2xl"
              animate={{ scale: [1, 1.2, 1] }}
              transition={{ duration: 2, repeat: Infinity }}
            >
              🐋
            </motion.span>
            <span className="font-mono text-sm text-foreground">{address}</span>
          </div>
          <span className="text-xs font-mono text-muted-foreground">{timestamp}</span>
        </div>

        {/* Amount */}
        <div className="flex items-center gap-2 mb-3">
          <span className="text-2xl font-bold">{actionIcons[action]}</span>
          <span className="text-xl font-bold">{amount}</span>
          <span className="text-lg font-medium text-muted-foreground">{token}</span>
        </div>

        {/* Footer stats */}
        <div className="flex items-center justify-between text-xs">
          <div className="flex items-center gap-4">
            <div>
              <span className="text-muted-foreground">Confidence: </span>
              <span className="font-medium">{confidence}%</span>
            </div>
            <div>
              <span className="text-muted-foreground">Type: </span>
              <span className="font-medium">{classification}</span>
            </div>
          </div>
          
          {/* Confidence bar */}
          <div className="w-20 h-1.5 bg-secondary rounded-full overflow-hidden">
            <motion.div
              className={`h-full rounded-full ${
                action === "buy" ? "bg-accent" : action === "sell" ? "bg-destructive" : "bg-primary"
              }`}
              initial={{ width: 0 }}
              animate={{ width: `${confidence}%` }}
              transition={{ duration: 1, delay: delay + 0.3 }}
            />
          </div>
        </div>
      </div>
    </motion.div>
  )
}

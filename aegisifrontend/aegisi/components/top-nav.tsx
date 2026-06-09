"use client"

import { motion } from "framer-motion"
import { Button } from "@/components/ui/button"
import { useState, useEffect } from "react"

interface TopNavProps {
  marketBias: "bullish" | "bearish" | "neutral"
  confidence: number
}

export function TopNav({ marketBias, confidence }: TopNavProps) {
  const [mounted, setMounted] = useState(false)
  const [dateStr, setDateStr] = useState("")

  useEffect(() => {
    setMounted(true)
    setDateStr(new Date().toLocaleDateString("en-US", { 
      weekday: "short", 
      month: "short", 
      day: "numeric" 
    }))
  }, [])

  const biasColors = {
    bullish: "text-accent bg-accent/10 border-accent/30",
    bearish: "text-destructive bg-destructive/10 border-destructive/30",
    neutral: "text-muted-foreground bg-muted/10 border-muted/30"
  }

  return (
    <motion.header
      initial={{ y: -20, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.5 }}
      className="fixed top-0 left-64 right-0 h-16 bg-background/80 backdrop-blur-sm border-b border-border z-30 flex items-center justify-between px-6"
    >
      {/* Left section - breadcrumb / title */}
      <div className="flex items-center gap-4">
        <h1 className="text-lg font-semibold text-foreground">Command Center</h1>
        <div className="h-4 w-px bg-border" />
        <span className="text-sm text-muted-foreground font-mono min-w-[100px]">
          {mounted ? dateStr : "---"}
        </span>
      </div>

      {/* Center section - AI Market Bias */}
      <motion.div
        className={`flex items-center gap-3 px-4 py-2 rounded-full border ${biasColors[marketBias]}`}
        animate={{ 
          boxShadow: marketBias === "bullish" 
            ? ["0 0 10px rgba(74, 222, 128, 0.2)", "0 0 20px rgba(74, 222, 128, 0.3)", "0 0 10px rgba(74, 222, 128, 0.2)"]
            : marketBias === "bearish"
            ? ["0 0 10px rgba(248, 113, 113, 0.2)", "0 0 20px rgba(248, 113, 113, 0.3)", "0 0 10px rgba(248, 113, 113, 0.2)"]
            : []
        }}
        transition={{ duration: 2, repeat: Infinity }}
      >
        <span className="text-xs font-mono uppercase tracking-wider">AI Market Bias</span>
        <div className="flex items-center gap-2">
          <motion.div
            className={`w-2 h-2 rounded-full ${
              marketBias === "bullish" ? "bg-accent" : marketBias === "bearish" ? "bg-destructive" : "bg-muted"
            }`}
            animate={{ scale: [1, 1.3, 1] }}
            transition={{ duration: 1, repeat: Infinity }}
          />
          <span className="font-bold uppercase">{marketBias}</span>
          <span className="font-mono">{confidence}%</span>
        </div>
      </motion.div>

      {/* Right section - Actions */}
      <div className="flex items-center gap-3">
        {/* Notification bell */}
        <Button variant="ghost" size="icon" className="relative">
          <span className="text-lg">🔔</span>
          <motion.span
            className="absolute top-1 right-1 w-2 h-2 rounded-full bg-destructive"
            animate={{ scale: [1, 1.2, 1] }}
            transition={{ duration: 1, repeat: Infinity }}
          />
        </Button>

        {/* Wallet connect */}
        <Button 
          variant="outline" 
          className="border-primary/30 text-primary hover:bg-primary/10"
        >
          <motion.span
            animate={{ rotate: [0, 360] }}
            transition={{ duration: 20, repeat: Infinity, ease: "linear" }}
            className="mr-2"
          >
            ◎
          </motion.span>
          Connect Wallet
        </Button>
      </div>
    </motion.header>
  )
}

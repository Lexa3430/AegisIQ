"use client"

import { motion } from "framer-motion"

interface StatCardProps {
  label: string
  value: string
  change?: string
  trend?: "up" | "down" | "neutral"
  icon?: string
  delay?: number
}

export function StatCard({ label, value, change, trend, icon, delay = 0 }: StatCardProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay }}
      whileHover={{ scale: 1.02, y: -2 }}
      className="relative p-4 rounded-lg border border-border bg-card/50 backdrop-blur-sm overflow-hidden group"
    >
      {/* Subtle gradient background on hover */}
      <motion.div
        className="absolute inset-0 bg-gradient-to-br from-primary/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity"
      />

      <div className="relative z-10">
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-mono text-muted-foreground uppercase tracking-wider">
            {label}
          </span>
          {icon && (
            <motion.span 
              className="text-lg"
              animate={{ scale: [1, 1.1, 1] }}
              transition={{ duration: 2, repeat: Infinity }}
            >
              {icon}
            </motion.span>
          )}
        </div>

        <div className="flex items-end gap-2">
          <motion.span 
            className="text-2xl font-bold text-foreground"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: delay + 0.2 }}
          >
            {value}
          </motion.span>

          {change && (
            <span className={`text-sm font-medium mb-0.5 ${
              trend === "up" ? "text-accent" :
              trend === "down" ? "text-destructive" :
              "text-muted-foreground"
            }`}>
              {trend === "up" && "↑"}
              {trend === "down" && "↓"}
              {change}
            </span>
          )}
        </div>
      </div>

      {/* Bottom accent line */}
      <motion.div
        className={`absolute bottom-0 left-0 h-0.5 ${
          trend === "up" ? "bg-accent" :
          trend === "down" ? "bg-destructive" :
          "bg-primary"
        }`}
        initial={{ width: 0 }}
        animate={{ width: "100%" }}
        transition={{ duration: 1, delay: delay + 0.3 }}
      />
    </motion.div>
  )
}

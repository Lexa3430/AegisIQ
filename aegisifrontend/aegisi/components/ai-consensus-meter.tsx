"use client"

import { motion } from "framer-motion"

interface AIConsensusMeterProps {
  bias: "bullish" | "bearish" | "neutral"
  confidence: number
  size?: "sm" | "md" | "lg"
}

export function AIConsensusMeter({ bias, confidence, size = "lg" }: AIConsensusMeterProps) {
  const sizeClasses = {
    sm: "w-24 h-24",
    md: "w-40 h-40", 
    lg: "w-56 h-56"
  }

  const textSizes = {
    sm: "text-xl",
    md: "text-3xl",
    lg: "text-5xl"
  }

  const biasColor = bias === "bullish" 
    ? "text-accent" 
    : bias === "bearish" 
    ? "text-destructive" 
    : "text-muted-foreground"

  const biasGlow = bias === "bullish"
    ? "rgba(74, 222, 128, 0.5)"
    : bias === "bearish"
    ? "rgba(248, 113, 113, 0.5)"
    : "rgba(156, 163, 175, 0.5)"

  return (
    <div className={`relative ${sizeClasses[size]}`}>
      {/* Outer rotating ring */}
      <motion.div
        className="absolute inset-0 rounded-full border-2 border-dashed border-primary/30"
        animate={{ rotate: 360 }}
        transition={{ duration: 30, repeat: Infinity, ease: "linear" }}
      />

      {/* Middle ring with gradient */}
      <motion.div
        className="absolute inset-2 rounded-full"
        style={{
          background: `conic-gradient(from 0deg, ${biasGlow}, transparent ${confidence}%, transparent)`,
        }}
        animate={{ rotate: -360 }}
        transition={{ duration: 20, repeat: Infinity, ease: "linear" }}
      />

      {/* Progress arc */}
      <svg className="absolute inset-2 w-[calc(100%-16px)] h-[calc(100%-16px)] -rotate-90">
        <circle
          cx="50%"
          cy="50%"
          r="45%"
          fill="none"
          stroke="currentColor"
          strokeWidth="3"
          className="text-secondary"
        />
        <motion.circle
          cx="50%"
          cy="50%"
          r="45%"
          fill="none"
          stroke="currentColor"
          strokeWidth="3"
          strokeLinecap="round"
          className={biasColor}
          strokeDasharray={`${2 * Math.PI * 45} ${2 * Math.PI * 45}`}
          initial={{ strokeDashoffset: 2 * Math.PI * 45 }}
          animate={{ 
            strokeDashoffset: 2 * Math.PI * 45 * (1 - confidence / 100)
          }}
          transition={{ duration: 2, ease: "easeOut" }}
        />
      </svg>

      {/* Inner content */}
      <motion.div 
        className="absolute inset-4 rounded-full bg-card/80 backdrop-blur-sm border border-border flex flex-col items-center justify-center"
        animate={{ 
          boxShadow: [
            `0 0 20px ${biasGlow}`,
            `0 0 40px ${biasGlow}`,
            `0 0 20px ${biasGlow}`
          ]
        }}
        transition={{ duration: 2, repeat: Infinity }}
      >
        <span className={`${textSizes[size]} font-bold ${biasColor}`}>
          {confidence}%
        </span>
        <span className={`text-xs font-mono uppercase tracking-wider ${biasColor}`}>
          {bias}
        </span>
      </motion.div>

      {/* Animated dots around the ring */}
      {[...Array(8)].map((_, i) => (
        <motion.div
          key={i}
          className={`absolute w-2 h-2 rounded-full ${
            bias === "bullish" ? "bg-accent" : bias === "bearish" ? "bg-destructive" : "bg-muted"
          }`}
          style={{
            top: "50%",
            left: "50%",
            transformOrigin: "0 0",
          }}
          animate={{
            rotate: 360,
            opacity: [0.3, 1, 0.3],
          }}
          transition={{
            rotate: { duration: 10, repeat: Infinity, ease: "linear", delay: i * 0.5 },
            opacity: { duration: 2, repeat: Infinity, delay: i * 0.25 },
          }}
        >
          <div 
            className="w-2 h-2 rounded-full"
            style={{ 
              transform: `rotate(${i * 45}deg) translateX(${
                size === "lg" ? "110px" : size === "md" ? "75px" : "45px"
              })` 
            }}
          />
        </motion.div>
      ))}
    </div>
  )
}

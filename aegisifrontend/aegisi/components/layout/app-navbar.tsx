"use client"

import { motion } from "framer-motion"
import { useAegisStore } from "@/lib/store"
import { Button } from "@/components/ui/button"
import { useAccount, useConnect, useDisconnect } from "wagmi"
import { useState, useEffect } from "react"
import { cn } from "@/lib/utils"

export function AppNavbar() {
  const marketBias = useAegisStore((state) => state.marketBias)
  const marketConfidence = useAegisStore((state) => state.marketConfidence)
  const sidebarOpen = useAegisStore((state) => state.sidebarOpen)
  const setSidebarOpen = useAegisStore((state) => state.setSidebarOpen)
  const unreadAlerts = useAegisStore(
    (state) => state.alerts.reduce((count, alert) => (
      alert.priority === "critical" || alert.priority === "high" ? count + 1 : count
    ), 0),
  )
  const { address, isConnected } = useAccount()
  const { connect, connectors } = useConnect()
  const { disconnect } = useDisconnect()
  const [mounted, setMounted] = useState(false)
  const [showWalletMenu, setShowWalletMenu] = useState(false)
  const [searchQuery, setSearchQuery] = useState("")
  const [dateStr, setDateStr] = useState("")
  const [timeStr, setTimeStr] = useState("")

  useEffect(() => {
    setMounted(true)
    const updateTime = () => {
      const now = new Date()
      setDateStr(now.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" }))
      setTimeStr(now.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" }))
    }
    updateTime()
    const interval = setInterval(updateTime, 60_000)
    return () => clearInterval(interval)
  }, [])

  return (
    <motion.header
      initial={{ y: -20, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.5 }}
      className="fixed top-0 left-0 lg:left-64 right-0 h-16 bg-background/80 backdrop-blur-md border-b border-border z-30 flex items-center justify-between px-4 lg:px-6"
    >
      {/* Mobile menu button */}
      <Button
        variant="ghost"
        size="icon"
        className="lg:hidden"
        onClick={() => setSidebarOpen(!sidebarOpen)}
      >
        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
        </svg>
      </Button>

      {/* Left section - Search & Date */}
      <div className="hidden md:flex items-center gap-4">
        {/* Global Search */}
        <div className="relative">
          <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
          <input
            type="text"
            placeholder="Search wallets, tokens, alerts..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-64 lg:w-80 pl-10 pr-4 py-2 bg-muted/50 border border-border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary transition-all"
          />
          <kbd className="absolute right-3 top-1/2 -translate-y-1/2 px-1.5 py-0.5 bg-muted rounded text-[10px] text-muted-foreground font-mono hidden lg:inline-block">
            /
          </kbd>
        </div>

        <div className="h-6 w-px bg-border" />

        <div className="text-sm text-muted-foreground font-mono">
          {mounted ? `${dateStr} ${timeStr}` : "---"}
        </div>
      </div>

      {/* Center - AI Market Bias */}
      <motion.div
        className={cn(
          "flex items-center gap-2 px-4 py-1.5 rounded-full border",
          marketBias === "bullish" ? "border-accent/30 bg-accent/10" :
          marketBias === "bearish" ? "border-destructive/30 bg-destructive/10" :
          "border-muted/30 bg-muted/10"
        )}
        animate={{ 
          boxShadow: marketBias === "bullish" 
            ? ["0 0 10px rgba(74, 222, 128, 0.1)", "0 0 20px rgba(74, 222, 128, 0.2)", "0 0 10px rgba(74, 222, 128, 0.1)"]
            : marketBias === "bearish"
            ? ["0 0 10px rgba(239, 68, 68, 0.1)", "0 0 20px rgba(239, 68, 68, 0.2)", "0 0 10px rgba(239, 68, 68, 0.1)"]
            : ["0 0 10px rgba(148, 163, 184, 0.1)", "0 0 20px rgba(148, 163, 184, 0.2)", "0 0 10px rgba(148, 163, 184, 0.1)"]
        }}
        transition={{ duration: 2, repeat: Infinity }}
      >
        <motion.div
          className={cn(
            "w-2 h-2 rounded-full",
            marketBias === "bullish" ? "bg-accent" :
            marketBias === "bearish" ? "bg-destructive" :
            "bg-muted-foreground"
          )}
          animate={{ scale: [1, 1.3, 1] }}
          transition={{ duration: 1, repeat: Infinity }}
        />
        <span className="text-xs font-mono uppercase hidden sm:inline">AI Consensus:</span>
        <span className={cn(
          "text-xs font-bold uppercase",
          marketBias === "bullish" ? "text-accent" :
          marketBias === "bearish" ? "text-destructive" :
          "text-muted-foreground"
        )}>
          {marketBias} {marketConfidence}%
        </span>
      </motion.div>

      {/* Right section - Notifications & Wallet */}
      <div className="flex items-center gap-2 lg:gap-4">
        {/* Live indicator */}
        <div className="hidden md:flex items-center gap-1.5 px-2 py-1 rounded bg-accent/10 border border-accent/30">
          <motion.div
            className="w-1.5 h-1.5 rounded-full bg-accent"
            animate={{ opacity: [1, 0.3, 1] }}
            transition={{ duration: 1, repeat: Infinity }}
          />
          <span className="text-[10px] font-mono text-accent">LIVE</span>
        </div>

        {/* Notifications */}
        <Button variant="ghost" size="icon" className="relative">
          <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M14.857 17.082a23.848 23.848 0 005.454-1.31A8.967 8.967 0 0118 9.75v-.7V9A6 6 0 006 9v.75a8.967 8.967 0 01-2.312 6.022c1.733.64 3.56 1.085 5.455 1.31m5.714 0a24.255 24.255 0 01-5.714 0m5.714 0a3 3 0 11-5.714 0" />
          </svg>
          {unreadAlerts > 0 && (
            <motion.span
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              className="absolute -top-1 -right-1 w-5 h-5 bg-destructive text-destructive-foreground text-[10px] font-bold rounded-full flex items-center justify-center"
            >
              {unreadAlerts > 9 ? "9+" : unreadAlerts}
            </motion.span>
          )}
        </Button>

        {/* Wallet Connect */}
        <div className="relative">
          {mounted && isConnected ? (
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowWalletMenu(!showWalletMenu)}
              className="font-mono text-xs border-primary/30 bg-primary/10 hover:bg-primary/20"
            >
              <span className="w-2 h-2 rounded-full bg-accent mr-2" />
              {address?.slice(0, 6)}...{address?.slice(-4)}
            </Button>
          ) : (
            <Button
              variant="default"
              size="sm"
              onClick={() => setShowWalletMenu(!showWalletMenu)}
              className="font-mono text-xs"
            >
              Connect Wallet
            </Button>
          )}

          {showWalletMenu && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="absolute right-0 top-full mt-2 w-56 bg-card border border-border rounded-lg shadow-xl p-2 z-50"
            >
              {isConnected ? (
                <>
                  <div className="px-3 py-2 border-b border-border mb-2">
                    <div className="text-xs text-muted-foreground">Connected</div>
                    <div className="font-mono text-sm truncate">{address}</div>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="w-full justify-start text-destructive hover:text-destructive hover:bg-destructive/10"
                    onClick={() => {
                      disconnect()
                      setShowWalletMenu(false)
                    }}
                  >
                    Disconnect
                  </Button>
                </>
              ) : (
                <>
                  <div className="px-3 py-2 text-xs text-muted-foreground border-b border-border mb-2">
                    Connect a wallet
                  </div>
                  {connectors.map((connector) => (
                    <Button
                      key={connector.id}
                      variant="ghost"
                      size="sm"
                      className="w-full justify-start"
                      onClick={() => {
                        connect({ connector })
                        setShowWalletMenu(false)
                      }}
                    >
                      {connector.name}
                    </Button>
                  ))}
                  <div className="border-t border-border mt-2 pt-2">
                    <Button
                      variant="ghost"
                      size="sm"
                      className="w-full justify-start text-muted-foreground"
                      onClick={() => setShowWalletMenu(false)}
                    >
                      Continue as Guest
                    </Button>
                  </div>
                </>
              )}
            </motion.div>
          )}
        </div>
      </div>
    </motion.header>
  )
}

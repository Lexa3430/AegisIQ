"use client"

import { memo, useMemo } from "react"
import { useAegisStore } from "@/lib/store"
import { cn } from "@/lib/utils"

export const BottomTicker = memo(function BottomTicker() {
  const alerts = useAegisStore((state) => state.alerts)

  const doubledAlerts = useMemo(() => {
    const tickerAlerts = alerts.slice(0, 10).map((alert) => ({
      icon: alert.type === "whale" ? "W" :
            alert.type === "bridge" ? "B" :
            alert.type === "bullish" ? "+" :
            alert.type === "bearish" ? "-" :
            alert.type === "exploit" ? "!" : "i",
      text: alert.message,
      type: alert.type,
    }))
    return tickerAlerts.length ? [...tickerAlerts, ...tickerAlerts] : []
  }, [alerts])

  return (
    <div className="fixed bottom-0 left-0 lg:left-64 right-0 h-10 bg-card/90 border-t border-border z-30 overflow-hidden">
      <div className="flex items-center h-full">
        <div className="flex items-center gap-2 px-4 bg-primary/10 h-full border-r border-border shrink-0">
          <div className="w-2 h-2 rounded-full bg-accent animate-pulse-dot" />
          <span className="text-xs font-mono text-accent">LIVE FEED</span>
        </div>

        <div className="flex-1 overflow-hidden">
          {doubledAlerts.length > 0 ? (
            <div className="flex items-center gap-8 whitespace-nowrap animate-ticker w-max">
              {doubledAlerts.map((alert, i) => (
                <div key={`${alert.text}-${i}`} className="flex items-center gap-2 px-4">
                  <span className={cn(
                    "w-5 h-5 rounded flex items-center justify-center text-[10px] font-bold",
                    alert.type === "whale" ? "bg-primary/20 text-primary" :
                    alert.type === "bridge" ? "bg-blue-500/20 text-blue-400" :
                    alert.type === "bullish" ? "bg-accent/20 text-accent" :
                    alert.type === "bearish" ? "bg-destructive/20 text-destructive" :
                    alert.type === "exploit" ? "bg-orange-500/20 text-orange-400" :
                    "bg-muted/20 text-muted-foreground",
                  )}>
                    {alert.icon}
                  </span>
                  <span className="text-xs text-muted-foreground">{alert.text}</span>
                </div>
              ))}
            </div>
          ) : (
            <div className="px-4 text-xs text-muted-foreground">No live alerts yet</div>
          )}
        </div>
      </div>
    </div>
  )
})

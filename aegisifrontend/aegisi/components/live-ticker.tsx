"use client"

import { memo, useEffect, useMemo, useState } from "react"
import { useRecentActivity } from "@/hooks/use-live-data"

const typeIcons: Record<string, string> = {
  votecast: "📊",
  vote: "📊",
  walletclassified: "🐋",
  epochfinalised: "◎",
  registered: "🤖",
  feedbackgiven: "★",
  validationrecorded: "✓",
  signal: "⚡",
  whale: "🐋",
  bridge: "◎",
  bullish: "📈",
  bearish: "🔴",
}

export const LiveTicker = memo(function LiveTicker() {
  const { data: activity, isLoading } = useRecentActivity(true, false)
  const [currentTime, setCurrentTime] = useState<string | null>(null)

  useEffect(() => {
    setCurrentTime(new Date().toLocaleTimeString())
    const timer = setInterval(() => setCurrentTime(new Date().toLocaleTimeString()), 60_000)
    return () => clearInterval(timer)
  }, [])

  const doubledAlerts = useMemo(() => {
    const alerts = (activity ?? []).map((item) => ({
      icon: typeIcons[item.type] ?? "⚡",
      text: item.message,
    }))

    const displayAlerts = alerts.length
      ? alerts
      : isLoading
        ? [{ icon: "◎", text: "Connecting to live intelligence feed..." }]
        : [{ icon: "◎", text: "No indexed activity yet — start the monitor or register an agent" }]

    return [...displayAlerts, ...displayAlerts]
  }, [activity, isLoading])

  return (
    <div className="w-full bg-card/90 border-y border-border overflow-hidden">
      <div className="flex items-center">
        <div className="flex items-center gap-2 px-4 py-2 bg-primary/10 border-r border-border shrink-0">
          <div className="w-2 h-2 rounded-full bg-accent animate-pulse-dot" />
          <span className="text-xs font-mono text-accent">LIVE</span>
          <span className="text-xs font-mono text-muted-foreground min-w-[70px]">
            {currentTime ?? "--:--:--"}
          </span>
        </div>

        <div className="flex-1 overflow-hidden">
          <div className="flex gap-8 whitespace-nowrap animate-ticker w-max">
            {doubledAlerts.map((alert, index) => (
              <div key={`${alert.text}-${index}`} className="flex items-center gap-2 px-4 py-2">
                <span>{alert.icon}</span>
                <span className="text-sm text-muted-foreground">{alert.text}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
})

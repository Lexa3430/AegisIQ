"use client"

import { AppShell } from "@/components/layout/app-shell"
import { motion } from "framer-motion"
import { useState, useEffect, useRef } from "react"
import { cn } from "@/lib/utils"
import { useAegisStore } from "@/lib/store"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"

const priorityColors = {
  critical: "bg-red-500/20 border-red-500/50 text-red-400",
  high: "bg-orange-500/20 border-orange-500/50 text-orange-400",
  medium: "bg-yellow-500/20 border-yellow-500/50 text-yellow-400",
  low: "bg-blue-500/20 border-blue-500/50 text-blue-400",
}

const typeIcons = {
  whale: "W",
  bridge: "B",
  bullish: "+",
  bearish: "-",
  exploit: "!",
  critical: "X",
}

const typeColors = {
  whale: "bg-primary/20 text-primary border-primary/30",
  bridge: "bg-blue-500/20 text-blue-400 border-blue-500/30",
  bullish: "bg-accent/20 text-accent border-accent/30",
  bearish: "bg-destructive/20 text-destructive border-destructive/30",
  exploit: "bg-orange-500/20 text-orange-400 border-orange-500/30",
  critical: "bg-red-500/20 text-red-400 border-red-500/30",
}

export default function AlertsPage() {
  const alerts = useAegisStore((state) => state.alerts)
  const alertSettings = useAegisStore((state) => state.alertSettings)
  const updateAlertSettings = useAegisStore((state) => state.updateAlertSettings)
  const [filter, setFilter] = useState<string>("all")
  const [priorityFilter, setPriorityFilter] = useState<string>("all")
  const [selectedAlert, setSelectedAlert] = useState<typeof alerts[0] | null>(null)
  const [soundEnabled, setSoundEnabled] = useState(alertSettings.sound)
  const alertContainerRef = useRef<HTMLDivElement>(null)
  const prevAlertsLength = useRef(alerts.length)

  // Auto-scroll to top on new alerts
  useEffect(() => {
    if (alerts.length > prevAlertsLength.current && alertContainerRef.current) {
      alertContainerRef.current.scrollTop = 0
    }
    prevAlertsLength.current = alerts.length
  }, [alerts.length])

  // Play sound on critical alerts
  useEffect(() => {
    if (soundEnabled && alerts[0]?.priority === "critical") {
      // Would play sound here if we had audio
    }
  }, [alerts, soundEnabled])

  const filteredAlerts = alerts.filter(alert => {
    const matchesType = filter === "all" || alert.type === filter
    const matchesPriority = priorityFilter === "all" || alert.priority === priorityFilter
    return matchesType && matchesPriority
  })

  const alertCounts = {
    total: alerts.length,
    critical: alerts.filter(a => a.priority === "critical").length,
    high: alerts.filter(a => a.priority === "high").length,
    whale: alerts.filter(a => a.type === "whale").length,
    bridge: alerts.filter(a => a.type === "bridge").length,
  }

  return (
    <AppShell>
      <div className="p-4 lg:p-6 space-y-6">
        {/* Page Header */}
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
        >
          <div>
            <h1 className="text-2xl font-bold text-foreground">Alert Terminal</h1>
            <p className="text-sm text-muted-foreground">Real-time intelligence alerts</p>
          </div>
          <div className="flex items-center gap-3">
            <Button
              variant={soundEnabled ? "default" : "outline"}
              size="sm"
              onClick={() => {
                setSoundEnabled(!soundEnabled)
                updateAlertSettings({ sound: !soundEnabled })
              }}
              className="text-xs"
            >
              {soundEnabled ? "Sound ON" : "Sound OFF"}
            </Button>
            <div className={cn(
              "flex items-center gap-2 px-3 py-1.5 rounded-lg border",
              alerts.length > 0 ? "bg-accent/10 border-accent/30" : "bg-muted/10 border-border",
            )}>
              <motion.div
                className={cn("w-2 h-2 rounded-full", alerts.length > 0 ? "bg-accent" : "bg-muted-foreground")}
                animate={alerts.length > 0 ? { opacity: [1, 0.3, 1] } : {}}
                transition={{ duration: 1, repeat: Infinity }}
              />
              <span className={cn("text-xs font-mono", alerts.length > 0 ? "text-accent" : "text-muted-foreground")}>
                {alerts.length > 0 ? "LIVE" : "WAITING"}
              </span>
            </div>
          </div>
        </motion.div>

        {/* Alert Stats */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="grid grid-cols-2 sm:grid-cols-5 gap-3"
        >
          <div className="p-3 rounded-lg bg-card/50 border border-border">
            <div className="text-2xl font-bold font-mono">{alertCounts.total}</div>
            <div className="text-xs text-muted-foreground">Total Alerts</div>
          </div>
          <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/30">
            <div className="text-2xl font-bold font-mono text-red-400">{alertCounts.critical}</div>
            <div className="text-xs text-red-400/70">Critical</div>
          </div>
          <div className="p-3 rounded-lg bg-orange-500/10 border border-orange-500/30">
            <div className="text-2xl font-bold font-mono text-orange-400">{alertCounts.high}</div>
            <div className="text-xs text-orange-400/70">High Priority</div>
          </div>
          <div className="p-3 rounded-lg bg-primary/10 border border-primary/30">
            <div className="text-2xl font-bold font-mono text-primary">{alertCounts.whale}</div>
            <div className="text-xs text-primary/70">Whale Alerts</div>
          </div>
          <div className="p-3 rounded-lg bg-blue-500/10 border border-blue-500/30">
            <div className="text-2xl font-bold font-mono text-blue-400">{alertCounts.bridge}</div>
            <div className="text-xs text-blue-400/70">Bridge Alerts</div>
          </div>
        </motion.div>

        {/* Filters */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="flex flex-col sm:flex-row gap-3"
        >
          {/* Type Filters */}
          <div className="flex flex-wrap gap-2">
            <span className="text-xs text-muted-foreground self-center mr-2">Type:</span>
            {["all", "whale", "bridge", "bullish", "bearish", "exploit"].map(type => (
              <button
                key={type}
                onClick={() => setFilter(type)}
                className={cn(
                  "px-3 py-1.5 rounded-lg text-xs font-mono capitalize transition-all",
                  filter === type
                    ? "bg-primary/20 text-primary border border-primary/30"
                    : "bg-muted/10 text-muted-foreground hover:bg-muted/20 border border-transparent"
                )}
              >
                {type}
              </button>
            ))}
          </div>

          {/* Priority Filters */}
          <div className="flex flex-wrap gap-2 sm:ml-auto">
            <span className="text-xs text-muted-foreground self-center mr-2">Priority:</span>
            {["all", "critical", "high", "medium", "low"].map(priority => (
              <button
                key={priority}
                onClick={() => setPriorityFilter(priority)}
                className={cn(
                  "px-3 py-1.5 rounded-lg text-xs font-mono capitalize transition-all",
                  priorityFilter === priority
                    ? priority === "critical" ? "bg-red-500/20 text-red-400 border border-red-500/30" :
                      priority === "high" ? "bg-orange-500/20 text-orange-400 border border-orange-500/30" :
                      priority === "medium" ? "bg-yellow-500/20 text-yellow-400 border border-yellow-500/30" :
                      priority === "low" ? "bg-blue-500/20 text-blue-400 border border-blue-500/30" :
                      "bg-primary/20 text-primary border border-primary/30"
                    : "bg-muted/10 text-muted-foreground hover:bg-muted/20 border border-transparent"
                )}
              >
                {priority}
              </button>
            ))}
          </div>
        </motion.div>

        {/* Alert Feed */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="bg-card/50 backdrop-blur-sm border border-border rounded-xl overflow-hidden"
        >
          {/* Terminal Header */}
          <div className="px-4 py-3 bg-muted/30 border-b border-border flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="flex gap-1.5">
                <div className="w-3 h-3 rounded-full bg-red-500" />
                <div className="w-3 h-3 rounded-full bg-yellow-500" />
                <div className="w-3 h-3 rounded-full bg-green-500" />
              </div>
              <span className="text-xs font-mono text-muted-foreground ml-2">aegis-terminal v1.0.0</span>
            </div>
            <span className="text-xs font-mono text-muted-foreground">{filteredAlerts.length} alerts</span>
          </div>

          {/* Alerts */}
          <div
            ref={alertContainerRef}
            className="max-h-[600px] overflow-y-auto p-4 space-y-2"
          >
            {filteredAlerts.map((alert, index) => (
                <div
                  key={alert.id}
                  onClick={() => setSelectedAlert(alert)}
                  className={cn(
                    "p-4 rounded-lg border cursor-pointer transition-colors",
                    priorityColors[alert.priority],
                    index === 0 && "ring-2 ring-primary/30"
                  )}
                >
                  <div className="flex items-start gap-3">
                    {/* Type Icon */}
                    <div className={cn(
                      "w-10 h-10 rounded-lg flex items-center justify-center text-sm font-bold shrink-0 border",
                      typeColors[alert.type]
                    )}>
                      {typeIcons[alert.type]}
                    </div>

                    {/* Content */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <span className={cn(
                          "text-[10px] px-1.5 py-0.5 rounded uppercase font-bold",
                          priorityColors[alert.priority]
                        )}>
                          {alert.priority}
                        </span>
                        <span className="text-[10px] text-muted-foreground font-mono">{alert.timestamp}</span>
                      </div>
                      <p className="text-sm font-medium text-foreground">{alert.message}</p>
                      {alert.details && (
                        <p className="text-xs text-muted-foreground mt-1 line-clamp-1">{alert.details}</p>
                      )}
                    </div>

                    {/* Confidence */}
                    <div className="text-right shrink-0">
                      <div className="text-xs text-muted-foreground">Confidence</div>
                      <div className="text-sm font-bold font-mono">{alert.confidence}%</div>
                    </div>
                  </div>
                </div>
              ))}

            {filteredAlerts.length === 0 && (
              <div className="text-center py-12 text-muted-foreground">
                <p className="text-sm">
                  {alerts.length === 0
                    ? "No alerts yet. Start the whale monitor on the dashboard."
                    : "No alerts match your filters"}
                </p>
              </div>
            )}
          </div>
        </motion.div>

        {/* Alert Detail Modal */}
        <Dialog open={!!selectedAlert} onOpenChange={() => setSelectedAlert(null)}>
          <DialogContent className="bg-card border-border max-w-lg">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-3">
                <div className={cn(
                  "w-10 h-10 rounded-lg flex items-center justify-center font-bold border",
                  selectedAlert && typeColors[selectedAlert.type]
                )}>
                  {selectedAlert && typeIcons[selectedAlert.type]}
                </div>
                <div>
                  <div className="capitalize">{selectedAlert?.type} Alert</div>
                  <div className="text-xs text-muted-foreground font-normal">{selectedAlert?.timestamp}</div>
                </div>
              </DialogTitle>
            </DialogHeader>
            {selectedAlert && (
              <div className="space-y-4">
                {/* Priority Badge */}
                <div className={cn(
                  "inline-flex items-center gap-2 px-3 py-1.5 rounded-lg uppercase text-xs font-bold",
                  priorityColors[selectedAlert.priority]
                )}>
                  <motion.div
                    className={cn(
                      "w-2 h-2 rounded-full",
                      selectedAlert.priority === "critical" ? "bg-red-400" :
                      selectedAlert.priority === "high" ? "bg-orange-400" :
                      selectedAlert.priority === "medium" ? "bg-yellow-400" :
                      "bg-blue-400"
                    )}
                    animate={selectedAlert.priority === "critical" ? { scale: [1, 1.3, 1] } : {}}
                    transition={{ duration: 0.5, repeat: Infinity }}
                  />
                  {selectedAlert.priority} priority
                </div>

                {/* Message */}
                <div className="p-4 rounded-lg bg-muted/10 border border-border">
                  <div className="text-xs text-muted-foreground mb-2">Alert Message</div>
                  <p className="text-sm">{selectedAlert.message}</p>
                </div>

                {/* Details */}
                {selectedAlert.details && (
                  <div className="p-4 rounded-lg bg-primary/5 border border-primary/20">
                    <div className="text-xs text-primary mb-2">AI Analysis</div>
                    <p className="text-sm text-muted-foreground">{selectedAlert.details}</p>
                  </div>
                )}

                {/* Confidence */}
                <div className="p-4 rounded-lg bg-muted/10 border border-border">
                  <div className="text-xs text-muted-foreground mb-2">Confidence Score</div>
                  <div className="flex items-center gap-3">
                    <div className="flex-1 h-3 bg-muted/30 rounded-full overflow-hidden">
                      <motion.div
                        className={cn(
                          "h-full rounded-full",
                          selectedAlert.confidence > 70 ? "bg-accent" :
                          selectedAlert.confidence > 50 ? "bg-primary" :
                          "bg-muted-foreground"
                        )}
                        initial={{ width: 0 }}
                        animate={{ width: `${selectedAlert.confidence}%` }}
                        transition={{ duration: 0.5 }}
                      />
                    </div>
                    <span className="text-lg font-bold font-mono">{selectedAlert.confidence}%</span>
                  </div>
                </div>

              </div>
            )}
          </DialogContent>
        </Dialog>
      </div>
    </AppShell>
  )
}

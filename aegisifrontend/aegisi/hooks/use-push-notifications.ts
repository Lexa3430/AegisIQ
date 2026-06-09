"use client"

import { useCallback } from "react"
import type { Alert } from "@/lib/store"

export function usePushNotifications(enabled: boolean) {
  const requestPermission = useCallback(async () => {
    if (!enabled || typeof window === "undefined" || !("Notification" in window)) {
      return "unsupported" as const
    }
    if (Notification.permission === "granted") return "granted" as const
    if (Notification.permission === "denied") return "denied" as const
    const result = await Notification.requestPermission()
    return result
  }, [enabled])

  const notify = useCallback(
    async (alert: Alert) => {
      if (!enabled || typeof window === "undefined" || !("Notification" in window)) return
      if (Notification.permission !== "granted") return

      new Notification(`AegisIQ · ${alert.type}`, {
        body: `${alert.message}\n${alert.details ?? ""}`.trim(),
        tag: alert.id,
      })
    },
    [enabled],
  )

  return { requestPermission, notify }
}

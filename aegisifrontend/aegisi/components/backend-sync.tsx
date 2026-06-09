"use client"

import { useEffect, useState } from "react"
import { usePathname } from "next/navigation"
import { useHealth, useSignals, useWhales } from "@/hooks/use-backend-api"
import { useAegisIQEvents } from "@/hooks/use-aegisiq-contract"
import { useSyncLiveState } from "@/hooks/use-sync-live-state"

export function BackendSync() {
  const pathname = usePathname()
  const [isVisible, setIsVisible] = useState(true)
  const syncEnabled = isVisible && pathname !== "/"

  useEffect(() => {
    const handleVisibility = () => {
      setIsVisible(document.visibilityState === "visible")
    }
    handleVisibility()
    document.addEventListener("visibilitychange", handleVisibility)
    return () => document.removeEventListener("visibilitychange", handleVisibility)
  }, [])

  const { refreshLiveData } = useSyncLiveState(syncEnabled)

  useHealth(syncEnabled)
  useSignals(syncEnabled, refreshLiveData)
  useWhales(syncEnabled)
  useAegisIQEvents(syncEnabled)

  return null
}

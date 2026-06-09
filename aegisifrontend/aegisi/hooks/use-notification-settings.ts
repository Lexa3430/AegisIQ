"use client"

import { useCallback, useEffect, useState } from "react"
import { getNotificationSettings, saveNotificationSettings, testNotificationChannel } from "@/lib/api"
import {
  DEFAULT_NOTIFICATION_SETTINGS,
  type NotificationSettings,
} from "@/lib/notification-settings"
import { useAegisStore } from "@/lib/store"

function mergeSettings(partial?: Partial<NotificationSettings>): NotificationSettings {
  const base = DEFAULT_NOTIFICATION_SETTINGS
  if (!partial) return base
  return {
    channels: { ...base.channels, ...partial.channels },
    categories: { ...base.categories, ...partial.categories },
    quietHours: { ...base.quietHours, ...partial.quietHours },
    aiSensitivity: { ...base.aiSensitivity, ...partial.aiSensitivity },
    thresholds: { ...base.thresholds, ...partial.thresholds },
  }
}

export function useNotificationSettings(clientId = "default") {
  const [settings, setSettings] = useState<NotificationSettings>(DEFAULT_NOTIFICATION_SETTINGS)
  const [telegramConfigured, setTelegramConfigured] = useState(false)
  const [isLoading, setIsLoading] = useState(true)
  const [isSaving, setIsSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const updateAlertSettings = useAegisStore((state) => state.updateAlertSettings)
  const updateAiSensitivity = useAegisStore((state) => state.updateAiSensitivity)

  const syncStore = useCallback(
    (next: NotificationSettings) => {
      updateAlertSettings({
        telegram: next.channels.telegram.enabled,
        discord: next.channels.discord.enabled,
        push: next.channels.push.enabled,
        sound: next.channels.sound.enabled,
      })
      updateAiSensitivity({
        alertFrequency: next.aiSensitivity.alertFrequency,
        confidenceThreshold: next.aiSensitivity.confidenceThreshold,
      })
    },
    [updateAiSensitivity, updateAlertSettings],
  )

  const refresh = useCallback(async () => {
    setIsLoading(true)
    try {
      const response = await getNotificationSettings(clientId)
      const merged = mergeSettings(response.settings)
      if (!merged.channels.telegram.chatId && response.defaultTelegramChatId) {
        merged.channels.telegram.chatId = response.defaultTelegramChatId
      }
      setSettings(merged)
      setTelegramConfigured(response.telegramConfigured)
      syncStore(merged)
      setError(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load notification settings")
    } finally {
      setIsLoading(false)
    }
  }, [clientId, syncStore])

  useEffect(() => {
    refresh()
  }, [refresh])

  const save = useCallback(async (override?: NotificationSettings) => {
    setIsSaving(true)
    const payload = override ?? settings
    try {
      const response = await saveNotificationSettings(payload, clientId)
      const merged = mergeSettings(response.settings)
      setSettings(merged)
      syncStore(merged)
      setError(null)
      return true
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to save settings")
      return false
    } finally {
      setIsSaving(false)
    }
  }, [clientId, settings, syncStore])

  const patchSettings = useCallback((patch: Partial<NotificationSettings>) => {
    setSettings((current) => mergeSettings({ ...current, ...patch }))
  }, [])

  const testChannel = useCallback(
    async (channel: "telegram" | "discord", extras?: { chatId?: string; webhookUrl?: string }) => {
      const result = await testNotificationChannel({
        channel,
        clientId,
        chatId: extras?.chatId ?? settings.channels.telegram.chatId,
        webhookUrl: extras?.webhookUrl ?? settings.channels.discord.webhookUrl,
      })
      if (!result.ok) {
        throw new Error(result.error ?? `Failed to reach ${channel}`)
      }
      return result
    },
    [clientId, settings.channels.discord.webhookUrl, settings.channels.telegram.chatId],
  )

  return {
    settings,
    setSettings,
    patchSettings,
    telegramConfigured,
    isLoading,
    isSaving,
    error,
    refresh,
    save,
    testChannel,
  }
}

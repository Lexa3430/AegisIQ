"use client"

import { AppShell } from "@/components/layout/app-shell"
import { motion } from "framer-motion"
import { useEffect, useMemo, useState } from "react"
import { cn } from "@/lib/utils"
import { useAegisStore } from "@/lib/store"
import { Button } from "@/components/ui/button"
import { Switch } from "@/components/ui/switch"
import { Slider } from "@/components/ui/slider"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog"
import { toast } from "sonner"
import { useAccount, useConnect, useDisconnect } from "wagmi"
import { useNotificationSettings } from "@/hooks/use-notification-settings"
import { usePushNotifications } from "@/hooks/use-push-notifications"
import type { NotificationSettings } from "@/lib/notification-settings"

type CategoryId = keyof NotificationSettings["categories"]

const CATEGORY_META: Record<
  CategoryId,
  { name: string; description: string; thresholdUnit: "$" | "%" | null }
> = {
  consensus: {
    name: "AI Consensus Shifts",
    description: "Get notified when market sentiment changes significantly",
    thresholdUnit: "%",
  },
  whale: {
    name: "Whale Activity",
    description: "Large wallet movements and accumulation patterns",
    thresholdUnit: "$",
  },
  price: {
    name: "Price Alerts",
    description: "Significant price movements on tracked assets",
    thresholdUnit: "%",
  },
  portfolio: {
    name: "Portfolio Alerts",
    description: "Changes to your portfolio value and risk score",
    thresholdUnit: "%",
  },
  exploit: {
    name: "Security Alerts",
    description: "Potential exploits and security threats",
    thresholdUnit: null,
  },
  bridge: {
    name: "Bridge Activity",
    description: "Large bridge transfers and unusual patterns",
    thresholdUnit: "$",
  },
}

function formatThreshold(id: CategoryId, value: number) {
  const unit = CATEGORY_META[id].thresholdUnit
  if (unit === "$") return `$${(value / 1_000_000).toFixed(1)}M`
  if (unit === "%") return `${value}%`
  return String(value)
}

export default function SettingsPage() {
  const walletAddress = useAegisStore((state) => state.walletAddress)
  const clientId = walletAddress ?? "default"
  const {
    settings,
    setSettings,
    telegramConfigured,
    isLoading,
    isSaving,
    error,
    save,
    testChannel,
  } = useNotificationSettings(clientId)

  const { address, isConnected } = useAccount()
  const { connect, connectors, isPending: isConnectPending } = useConnect()
  const { disconnect } = useDisconnect()
  const setConnected = useAegisStore((state) => state.setConnected)
  const { requestPermission } = usePushNotifications(settings.channels.push.enabled)

  const [telegramDialogOpen, setTelegramDialogOpen] = useState(false)
  const [discordDialogOpen, setDiscordDialogOpen] = useState(false)
  const [telegramChatId, setTelegramChatId] = useState("")
  const [discordWebhook, setDiscordWebhook] = useState("")
  const [testingChannel, setTestingChannel] = useState<string | null>(null)

  useEffect(() => {
    if (isConnected && address) setConnected(true, address)
  }, [address, isConnected, setConnected])

  const updateCategory = (id: CategoryId, patch: Partial<{ enabled: boolean; threshold: number }>) => {
    setSettings((current) => ({
      ...current,
      categories: {
        ...current.categories,
        [id]: { ...current.categories[id], ...patch },
      },
    }))
  }

  const handleSave = async () => {
    const ok = await save()
    if (ok) toast.success("Settings saved — alerts will use these preferences")
    else toast.error(error ?? "Failed to save settings")
  }

  const handleWalletConnect = () => {
    const connector = connectors[0]
    if (!connector) {
      toast.error("No wallet connector available")
      return
    }
    connect(
      { connector },
      {
        onSuccess: () => toast.success("Wallet connected"),
        onError: (err) => toast.error(err.message),
      },
    )
  }

  const handleWalletDisconnect = () => {
    disconnect()
    setConnected(false)
    toast.info("Wallet disconnected")
  }

  const handleTelegramConnect = async () => {
    if (!telegramChatId.trim()) {
      toast.error("Enter your Telegram chat ID")
      return
    }
    setTestingChannel("telegram")
    try {
      await testChannel("telegram", { chatId: telegramChatId.trim() })
      const nextSettings: NotificationSettings = {
        ...settings,
        channels: {
          ...settings.channels,
          telegram: { enabled: true, chatId: telegramChatId.trim() },
        },
      }
      setSettings(nextSettings)
      await save(nextSettings)
      setTelegramDialogOpen(false)
      toast.success("Telegram connected — test message sent")
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Telegram test failed")
    } finally {
      setTestingChannel(null)
    }
  }

  const handleDiscordConnect = async () => {
    const url = discordWebhook.trim()
    if (!url.startsWith("https://discord.com/api/webhooks/")) {
      toast.error("Paste a valid Discord webhook URL")
      return
    }
    setTestingChannel("discord")
    try {
      await testChannel("discord", { webhookUrl: url })
      const nextSettings: NotificationSettings = {
        ...settings,
        channels: {
          ...settings.channels,
          discord: { enabled: true, webhookUrl: url },
        },
      }
      setSettings(nextSettings)
      await save(nextSettings)
      setDiscordDialogOpen(false)
      toast.success("Discord connected — test message sent")
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Discord test failed")
    } finally {
      setTestingChannel(null)
    }
  }

  const handlePushToggle = async (enabled: boolean) => {
    if (enabled) {
      const permission = await requestPermission()
      if (permission !== "granted") {
        toast.error("Enable browser notifications in your OS/browser settings")
        return
      }
    }
    setSettings((current) => ({
      ...current,
      channels: { ...current.channels, push: { enabled } },
    }))
  }

  const channelCards = useMemo(
    () => [
      {
        id: "telegram" as const,
        name: "Telegram",
        connected: settings.channels.telegram.enabled && Boolean(settings.channels.telegram.chatId),
        detail: settings.channels.telegram.chatId
          ? `Chat ${settings.channels.telegram.chatId}`
          : telegramConfigured
            ? "Bot configured on server — add chat ID"
            : "Add TELEGRAM_BOT_TOKEN to backend .env",
        onConnect: () => {
          setTelegramChatId(settings.channels.telegram.chatId)
          setTelegramDialogOpen(true)
        },
        onDisconnect: () => {
          setSettings((current) => ({
            ...current,
            channels: { ...current.channels, telegram: { enabled: false, chatId: "" } },
          }))
          toast.info("Telegram disconnected")
        },
      },
      {
        id: "discord" as const,
        name: "Discord",
        connected: settings.channels.discord.enabled && Boolean(settings.channels.discord.webhookUrl),
        detail: settings.channels.discord.webhookUrl ? "Webhook configured" : "Paste channel webhook URL",
        onConnect: () => {
          setDiscordWebhook(settings.channels.discord.webhookUrl)
          setDiscordDialogOpen(true)
        },
        onDisconnect: () => {
          setSettings((current) => ({
            ...current,
            channels: { ...current.channels, discord: { enabled: false, webhookUrl: "" } },
          }))
          toast.info("Discord disconnected")
        },
      },
      {
        id: "wallet" as const,
        name: "Wallet",
        connected: isConnected,
        detail: isConnected ? `${address?.slice(0, 6)}…${address?.slice(-4)}` : "Connect for portfolio alerts",
        onConnect: handleWalletConnect,
        onDisconnect: handleWalletDisconnect,
      },
      {
        id: "push" as const,
        name: "Push Notifications",
        connected: settings.channels.push.enabled,
        detail: settings.channels.push.enabled ? "Browser notifications on" : "Off",
        onConnect: () => handlePushToggle(true),
        onDisconnect: () => handlePushToggle(false),
      },
    ],
    [
      address,
      isConnected,
      settings.channels.discord,
      settings.channels.push.enabled,
      settings.channels.telegram,
      telegramConfigured,
    ],
  )

  return (
    <AppShell>
      <div className="p-4 lg:p-6 space-y-6">
        <motion.div initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }}>
          <h1 className="text-2xl font-bold text-foreground">Settings</h1>
          <p className="text-sm text-muted-foreground">
            Configure alerts, Telegram, Discord, wallet, and notification preferences
          </p>
          {error && <p className="text-xs text-destructive mt-2">{error}</p>}
          {isLoading && <p className="text-xs text-primary mt-2">Loading saved preferences…</p>}
        </motion.div>

        <Tabs defaultValue="alerts" className="space-y-6">
          <TabsList className="bg-card/50 border border-border">
            <TabsTrigger value="alerts">Alert Preferences</TabsTrigger>
            <TabsTrigger value="notifications">Notification Channels</TabsTrigger>
            <TabsTrigger value="general">General Settings</TabsTrigger>
          </TabsList>

          <TabsContent value="alerts">
            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
              <div className="bg-card/50 backdrop-blur-sm border border-border rounded-xl p-6">
                <h2 className="font-medium mb-4">Alert Categories</h2>
                <div className="space-y-4">
                  {(Object.keys(CATEGORY_META) as CategoryId[]).map((categoryId, index) => {
                    const meta = CATEGORY_META[categoryId]
                    const category = settings.categories[categoryId]
                    return (
                      <motion.div
                        key={categoryId}
                        initial={{ opacity: 0, x: -20 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: index * 0.05 }}
                        className={cn(
                          "p-4 rounded-lg border transition-colors",
                          category.enabled ? "border-primary/30 bg-primary/5" : "border-border bg-muted/5",
                        )}
                      >
                        <div className="flex items-center justify-between gap-4">
                          <div>
                            <div className="font-medium text-sm">{meta.name}</div>
                            <div className="text-xs text-muted-foreground">{meta.description}</div>
                          </div>
                          <Switch
                            checked={category.enabled}
                            onCheckedChange={(enabled) => updateCategory(categoryId, { enabled })}
                          />
                        </div>
                        {category.enabled && meta.thresholdUnit && category.threshold !== undefined && (
                          <div className="mt-4 pt-4 border-t border-border/50 space-y-3">
                            <div className="flex justify-between text-sm">
                              <span className="text-muted-foreground">Threshold</span>
                              <span className="font-mono">{formatThreshold(categoryId, category.threshold)}</span>
                            </div>
                            <Slider
                              value={[category.threshold]}
                              onValueChange={([value]) => updateCategory(categoryId, { threshold: value })}
                              min={meta.thresholdUnit === "$" ? 100_000 : 1}
                              max={meta.thresholdUnit === "$" ? 10_000_000 : 25}
                              step={meta.thresholdUnit === "$" ? 100_000 : 1}
                            />
                          </div>
                        )}
                      </motion.div>
                    )
                  })}
                </div>
              </div>
              <div className="flex justify-end">
                <Button onClick={handleSave} disabled={isSaving || isLoading}>
                  {isSaving ? "Saving…" : "Save Settings"}
                </Button>
              </div>
            </motion.div>
          </TabsContent>

          <TabsContent value="notifications">
            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
              <div className="bg-card/50 backdrop-blur-sm border border-border rounded-xl p-6">
                <h2 className="font-medium mb-4">Notification Channels</h2>
                <div className="space-y-4">
                  {channelCards.map((channel) => (
                    <div
                      key={channel.id}
                      className={cn(
                        "p-4 rounded-lg border flex items-center justify-between gap-4",
                        channel.connected ? "border-accent/30 bg-accent/5" : "border-border bg-muted/5",
                      )}
                    >
                      <div>
                        <div className="font-medium text-sm">{channel.name}</div>
                        <div className="text-xs text-muted-foreground">{channel.detail}</div>
                      </div>
                      <Button
                        variant={channel.connected ? "outline" : "default"}
                        size="sm"
                        disabled={isConnectPending || testingChannel === channel.id}
                        onClick={channel.connected ? channel.onDisconnect : channel.onConnect}
                      >
                        {channel.connected ? "Disconnect" : "Connect"}
                      </Button>
                    </div>
                  ))}
                </div>
              </div>

              <div className="bg-card/50 backdrop-blur-sm border border-border rounded-xl p-6">
                <h2 className="font-medium mb-4">Sound Settings</h2>
                <div className="flex items-center justify-between p-4 rounded-lg border border-border bg-muted/5">
                  <div>
                    <div className="font-medium text-sm">Alert Sounds</div>
                    <div className="text-xs text-muted-foreground">Play sounds for critical alerts in the terminal</div>
                  </div>
                  <Switch
                    checked={settings.channels.sound.enabled}
                    onCheckedChange={(enabled) =>
                      setSettings((current) => ({
                        ...current,
                        channels: { ...current.channels, sound: { enabled } },
                      }))
                    }
                  />
                </div>
              </div>
              <div className="flex justify-end">
                <Button onClick={handleSave} disabled={isSaving || isLoading}>
                  {isSaving ? "Saving…" : "Save Settings"}
                </Button>
              </div>
            </motion.div>
          </TabsContent>

          <TabsContent value="general">
            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
              <div className="bg-card/50 backdrop-blur-sm border border-border rounded-xl p-6">
                <h2 className="font-medium mb-4">Alert Frequency</h2>
                <div className="flex gap-2">
                  {(["low", "medium", "high"] as const).map((freq) => (
                    <Button
                      key={freq}
                      variant={settings.aiSensitivity.alertFrequency === freq ? "default" : "outline"}
                      size="sm"
                      className="capitalize flex-1"
                      onClick={() =>
                        setSettings((current) => ({
                          ...current,
                          aiSensitivity: { ...current.aiSensitivity, alertFrequency: freq },
                        }))
                      }
                    >
                      {freq}
                    </Button>
                  ))}
                </div>
              </div>

              <div className="bg-card/50 backdrop-blur-sm border border-border rounded-xl p-6">
                <h2 className="font-medium mb-4">AI Confidence Threshold</h2>
                <div className="flex justify-between text-sm mb-2">
                  <span className="text-muted-foreground">Minimum confidence for outbound alerts</span>
                  <span className="font-mono">{settings.aiSensitivity.confidenceThreshold}%</span>
                </div>
                <Slider
                  value={[settings.aiSensitivity.confidenceThreshold]}
                  onValueChange={([value]) =>
                    setSettings((current) => ({
                      ...current,
                      aiSensitivity: { ...current.aiSensitivity, confidenceThreshold: value },
                    }))
                  }
                  min={30}
                  max={90}
                  step={5}
                />
              </div>

              <div className="bg-card/50 backdrop-blur-sm border border-border rounded-xl p-6">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="font-medium">Quiet Hours</h2>
                  <Switch
                    checked={settings.quietHours.enabled}
                    onCheckedChange={(enabled) =>
                      setSettings((current) => ({
                        ...current,
                        quietHours: { ...current.quietHours, enabled },
                      }))
                    }
                  />
                </div>
                {settings.quietHours.enabled && (
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>Start</Label>
                      <Input
                        type="time"
                        value={settings.quietHours.start}
                        onChange={(e) =>
                          setSettings((current) => ({
                            ...current,
                            quietHours: { ...current.quietHours, start: e.target.value },
                          }))
                        }
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>End</Label>
                      <Input
                        type="time"
                        value={settings.quietHours.end}
                        onChange={(e) =>
                          setSettings((current) => ({
                            ...current,
                            quietHours: { ...current.quietHours, end: e.target.value },
                          }))
                        }
                      />
                    </div>
                  </div>
                )}
              </div>

              <div className="bg-card/50 backdrop-blur-sm border border-border rounded-xl p-6">
                <h2 className="font-medium mb-4">Custom Thresholds</h2>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="space-y-2">
                    <Label>Min Whale (USD reference)</Label>
                    <Input
                      type="number"
                      value={settings.thresholds.whaleMin}
                      onChange={(e) =>
                        setSettings((current) => ({
                          ...current,
                          thresholds: { ...current.thresholds, whaleMin: Number(e.target.value) || 0 },
                        }))
                      }
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Price change %</Label>
                    <Input
                      type="number"
                      value={settings.thresholds.priceChange}
                      onChange={(e) =>
                        setSettings((current) => ({
                          ...current,
                          thresholds: { ...current.thresholds, priceChange: Number(e.target.value) || 0 },
                        }))
                      }
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Consensus shift %</Label>
                    <Input
                      type="number"
                      value={settings.thresholds.consensusShift}
                      onChange={(e) =>
                        setSettings((current) => ({
                          ...current,
                          thresholds: { ...current.thresholds, consensusShift: Number(e.target.value) || 0 },
                        }))
                      }
                    />
                  </div>
                </div>
              </div>

              <div className="flex justify-end">
                <Button onClick={handleSave} size="lg" disabled={isSaving || isLoading}>
                  {isSaving ? "Saving…" : "Save Settings"}
                </Button>
              </div>
            </motion.div>
          </TabsContent>
        </Tabs>

        <div className="flex justify-end lg:hidden">
          <Button onClick={handleSave} disabled={isSaving || isLoading}>
            {isSaving ? "Saving…" : "Save Settings"}
          </Button>
        </div>
      </div>

      <Dialog open={telegramDialogOpen} onOpenChange={setTelegramDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Connect Telegram</DialogTitle>
            <DialogDescription>
              Message your bot, then paste your chat ID. Requires TELEGRAM_BOT_TOKEN in backend .env.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <Label>Telegram Chat ID</Label>
            <Input
              value={telegramChatId}
              onChange={(e) => setTelegramChatId(e.target.value)}
              placeholder="e.g. 123456789"
              className="font-mono"
            />
            <Button onClick={handleTelegramConnect} disabled={testingChannel === "telegram"} className="w-full">
              {testingChannel === "telegram" ? "Sending test…" : "Test & Connect"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={discordDialogOpen} onOpenChange={setDiscordDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Connect Discord</DialogTitle>
            <DialogDescription>
              Create a webhook in your Discord channel settings and paste the URL below.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <Label>Webhook URL</Label>
            <Input
              value={discordWebhook}
              onChange={(e) => setDiscordWebhook(e.target.value)}
              placeholder="https://discord.com/api/webhooks/..."
              className="font-mono text-xs"
            />
            <Button onClick={handleDiscordConnect} disabled={testingChannel === "discord"} className="w-full">
              {testingChannel === "discord" ? "Sending test…" : "Test & Connect"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </AppShell>
  )
}

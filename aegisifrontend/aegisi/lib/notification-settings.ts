export type AlertFrequency = "low" | "medium" | "high"

export interface CategorySetting {
  enabled: boolean
  threshold?: number
}

export interface NotificationSettings {
  channels: {
    telegram: { enabled: boolean; chatId: string }
    discord: { enabled: boolean; webhookUrl: string }
    push: { enabled: boolean }
    sound: { enabled: boolean }
  }
  categories: {
    consensus: CategorySetting
    whale: CategorySetting
    price: CategorySetting
    portfolio: CategorySetting
    exploit: CategorySetting
    bridge: CategorySetting
  }
  quietHours: { enabled: boolean; start: string; end: string }
  aiSensitivity: { alertFrequency: AlertFrequency; confidenceThreshold: number }
  thresholds: { whaleMin: number; priceChange: number; consensusShift: number }
}

export const DEFAULT_NOTIFICATION_SETTINGS: NotificationSettings = {
  channels: {
    telegram: { enabled: false, chatId: "" },
    discord: { enabled: false, webhookUrl: "" },
    push: { enabled: true },
    sound: { enabled: true },
  },
  categories: {
    consensus: { enabled: true, threshold: 10 },
    whale: { enabled: true, threshold: 1_000_000 },
    price: { enabled: true, threshold: 5 },
    portfolio: { enabled: true, threshold: 10 },
    exploit: { enabled: true, threshold: 0 },
    bridge: { enabled: true, threshold: 5_000_000 },
  },
  quietHours: { enabled: false, start: "22:00", end: "08:00" },
  aiSensitivity: { alertFrequency: "medium", confidenceThreshold: 60 },
  thresholds: { whaleMin: 1_000_000, priceChange: 5, consensusShift: 10 },
}

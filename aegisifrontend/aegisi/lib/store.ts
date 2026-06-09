"use client"

import { create } from "zustand"

export type AlertType = "whale" | "bridge" | "bullish" | "bearish" | "exploit" | "critical"
export type AgentStatus = "active" | "scanning" | "idle" | "error"
export type MarketBias = "bullish" | "bearish" | "neutral"

export interface Alert {
  id: string
  timestamp: string
  type: AlertType
  message: string
  priority: "critical" | "high" | "medium" | "low"
  confidence: number
  details?: string
}

export interface WhaleTransaction {
  id: string
  address: string
  amount: string
  action: "buy" | "sell" | "transfer"
  token: string
  chain: string
  confidence: number
  classification: string
  timestamp: string
  usdValue: number
  riskScore: number
}

export interface Agent {
  id: string
  name: string
  status: AgentStatus
  accuracy: number
  signalsToday: number
  bias: MarketBias
  avatar: string
  thinking: string
  winRate: number
  totalPredictions: number
}

export interface ExchangeFlow {
  exchange: string
  inflow: number
  outflow: number
  netFlow: number
  change24h: number
}

export interface BridgeActivity {
  id: string
  fromChain: string
  toChain: string
  token: string
  amount: number
  timestamp: string
}

export interface ConsensusVote {
  agentId: string
  agentName: string
  vote: MarketBias
  confidence: number
  reasoning: string
}

interface AegisStore {
  // Auth
  isConnected: boolean
  walletAddress: string | null
  isGuestMode: boolean
  setConnected: (connected: boolean, address?: string) => void
  setGuestMode: (guest: boolean) => void

  // Global Market State
  marketBias: MarketBias
  marketConfidence: number
  setMarketState: (bias: MarketBias, confidence: number) => void

  // Alerts
  alerts: Alert[]
  setAlerts: (alerts: Alert[]) => void
  addAlert: (alert: Alert) => void
  clearAlerts: () => void

  // Whale Activity
  whaleTransactions: WhaleTransaction[]
  setWhaleTransactions: (transactions: WhaleTransaction[]) => void
  addWhaleTransaction: (tx: WhaleTransaction) => void

  // Agents
  agents: Agent[]
  setAgents: (agents: Agent[]) => void
  updateAgent: (id: string, updates: Partial<Agent>) => void
  consensusVotes: ConsensusVote[]
  updateConsensusVotes: (votes: ConsensusVote[]) => void

  // Exchange Flows
  exchangeFlows: ExchangeFlow[]
  updateExchangeFlows: (flows: ExchangeFlow[]) => void

  // Bridge Activity
  bridgeActivities: BridgeActivity[]
  addBridgeActivity: (activity: BridgeActivity) => void

  // UI State
  sidebarOpen: boolean
  setSidebarOpen: (open: boolean) => void
  activeTheme: "dark" | "neon" | "minimal"
  setTheme: (theme: "dark" | "neon" | "minimal") => void

  // Settings
  alertSettings: {
    telegram: boolean
    discord: boolean
    push: boolean
    sound: boolean
  }
  updateAlertSettings: (settings: Partial<AegisStore["alertSettings"]>) => void
  aiSensitivity: {
    alertFrequency: "low" | "medium" | "high"
    confidenceThreshold: number
  }
  updateAiSensitivity: (settings: Partial<AegisStore["aiSensitivity"]>) => void
}

export const useAegisStore = create<AegisStore>((set) => ({
  // Auth
  isConnected: false,
  walletAddress: null,
  isGuestMode: true,
  setConnected: (connected, address) => set({ isConnected: connected, walletAddress: address || null, isGuestMode: !connected }),
  setGuestMode: (guest) => set({ isGuestMode: guest, isConnected: !guest }),

  // Global Market State
  marketBias: "neutral",
  marketConfidence: 0,
  setMarketState: (bias, confidence) => set({ marketBias: bias, marketConfidence: confidence }),

  // Alerts
  alerts: [],
  setAlerts: (alerts) => set({ alerts }),
  addAlert: (alert) =>
    set((state) => {
      if (state.alerts.some((existing) => existing.id === alert.id)) return state
      return { alerts: [alert, ...state.alerts.slice(0, 99)] }
    }),
  clearAlerts: () => set({ alerts: [] }),

  // Whale Activity
  whaleTransactions: [],
  setWhaleTransactions: (transactions) => set({ whaleTransactions: transactions }),
  addWhaleTransaction: (tx) => set((state) => ({ whaleTransactions: [tx, ...state.whaleTransactions.slice(0, 49)] })),

  // Agents
  agents: [],
  setAgents: (agents) => set({ agents }),
  updateAgent: (id, updates) => set((state) => ({
    agents: state.agents.map((a) => (a.id === id ? { ...a, ...updates } : a)),
  })),
  consensusVotes: [],
  updateConsensusVotes: (votes) => set({ consensusVotes: votes }),

  // Exchange Flows
  exchangeFlows: [],
  updateExchangeFlows: (flows) => set({ exchangeFlows: flows }),

  // Bridge Activity
  bridgeActivities: [],
  addBridgeActivity: (activity) => set((state) => ({ bridgeActivities: [activity, ...state.bridgeActivities.slice(0, 49)] })),

  // UI State
  sidebarOpen: false,
  setSidebarOpen: (open) => set({ sidebarOpen: open }),
  activeTheme: "dark",
  setTheme: (theme) => set({ activeTheme: theme }),

  // Settings
  alertSettings: { telegram: false, discord: false, push: true, sound: true },
  updateAlertSettings: (settings) => set((state) => ({ alertSettings: { ...state.alertSettings, ...settings } })),
  aiSensitivity: { alertFrequency: "medium", confidenceThreshold: 60 },
  updateAiSensitivity: (settings) => set((state) => ({ aiSensitivity: { ...state.aiSensitivity, ...settings } })),
}))

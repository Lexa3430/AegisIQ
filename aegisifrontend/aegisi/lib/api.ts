import type { NotificationSettings } from "@/lib/notification-settings"

const DEFAULT_LOCAL_API = "http://127.0.0.1:8000"

export function getApiBaseUrl(): string {
  const envApiBase = (process.env.NEXT_PUBLIC_API_BASE_URL ?? "").trim()
  if (envApiBase.length > 0) return envApiBase.replace(/\/$/, "")
  if (typeof window !== "undefined") return "/api/backend"
  return DEFAULT_LOCAL_API
}

export function getWsUrl(): string {
  const envWs = (process.env.NEXT_PUBLIC_WS_URL ?? "").trim()
  if (envWs.length > 0) return envWs

  const base = getApiBaseUrl()
  if (base.startsWith("/")) {
    return (process.env.NEXT_PUBLIC_DEV_WS_URL ?? "ws://127.0.0.1:8000/ws").trim()
  }

  const wsBase = base.replace(/^https:/i, "wss:").replace(/^http:/i, "ws:")
  return `${wsBase.replace(/\/$/, "")}/ws`
}

/** @deprecated use getApiBaseUrl() */
export const API_BASE_URL = getApiBaseUrl()

/** @deprecated use getWsUrl() */
export const WS_URL = getWsUrl()

export interface BackendHealth {
  ok: boolean
  chain_connected?: boolean
  latest_block?: number | null
  contract_address?: string | null
  total_agents?: number | null
}

export interface BackendSignal {
  agent: string
  signal: string
  confidence: number
  reason: string
  wallet: string
  tx_hash: string
  direction?: "bullish" | "bearish" | "neutral"
  created_at?: string
}

export interface BackendWhale {
  wallet: string
  label: string
  risk_score: number
}

export interface BackendWhaleRadarTx {
  tx_hash: string
  amount_mnt: number
  token: string
  block_number: number
  direction: "in" | "out"
  from_wallet: string
  simulated: boolean
}

export interface BackendWhaleRadarRow {
  wallet: string
  classification: string
  risk_score: number
  balance_mnt: number | null
  balance_usd: number | null
  net_flow_mnt: number
  net_flow_usd: number | null
  volume_mnt: number
  volume_usd: number | null
  tx_count: number
  onchain_tx_count: number
  simulated_tx_count: number
  latest_block: number
  latest_tx_hash: string
  last_activity: string
  source: "onchain" | "simulated" | "mixed"
  chain: string
  latest_signal: string
  transactions: BackendWhaleRadarTx[]
}

export interface BackendWhaleRadar {
  whales: BackendWhaleRadarRow[]
  mnt_price_usd: number | null
  chain_connected: boolean
  latest_block: number | null
  source: string
  onchain_only: boolean
}

export interface BackendTransaction {
  wallet: string
  amount: number
  token: string
  tx_hash: string
  block_number: number
}

export interface BackendWsMessage {
  type?: string
  event?: string
  message?: string
  event?: {
    from?: string
    to?: string
    amount?: number
    token?: string
    tx_hash?: string
    block_number?: number
  }
  signals?: BackendSignal[]
  consensus?: {
    index?: number
    bullish?: number
    bearish?: number
    signal?: string
    confidence?: number
    direction?: "bullish" | "bearish" | "neutral"
  }
  onchain?: Record<string, unknown>
}

export interface BackendMetrics {
  whales: number
  transactions: number
  signals: number
  averageRisk: number
  totalVolume: number
  latestBlock?: number | null
}

export interface BackendMarketToken {
  symbol: string
  name: string
  price: number
  volume24h: number
  priceChange: number
  accumulation: number
  source: string
}

export interface BackendMarketHeatmap {
  tokens: BackendMarketToken[]
  source?: string
  provider_error?: string
}

export interface BackendFlowProtocol {
  id: string
  label: string
  type: "protocol"
  volume: number
  change24h: number
}

export interface BackendBridgeFlow {
  id: string
  name: string
  volume24h: number | null
  liquidityTvl?: number | null
  change24h?: number | null
  metric?: "volume24h" | "tvl"
  source: string
}

export interface BackendCexFlow {
  id: string
  name: string
  inflows24h: number
  spotVolume24h: number
  source: string
}

export interface BackendFlowIntelligence {
  protocols: BackendFlowProtocol[]
  bridges: BackendBridgeFlow[]
  exchanges?: BackendCexFlow[]
  summary: {
    protocolTvl: number
    bridgeVolume24h: number | null
    bridgeLiquidityTvl?: number | null
    exchangeFlow24h: number | null
  }
  source?: string
  bridge_flow_status?: "volume" | "liquidity_proxy" | "unavailable"
  exchange_flow_status?: "available" | "unavailable"
  provider_errors?: string[]
  provider_notes?: string[]
}

export interface BackendPortfolioHolding {
  symbol: string
  name: string
  amount: number
  chain: string
  price?: number | null
  value?: number | null
  source: string
}

export interface BackendPortfolio {
  wallet: string
  holdings: BackendPortfolioHolding[]
  source?: string
  updatedAt?: string
  provider_error?: string
}

export interface BackendAgentPerformance {
  name: string
  agentId?: string
  signals: number
  averageConfidence: number
  bias: "bullish" | "bearish" | "neutral"
  bullish: number
  bearish: number
  neutral: number
  source?: string
}

export interface BackendConsensusHistory {
  date: string
  bullish: number
  bearish: number
  neutral: number
  source?: string
  epoch?: number
  consensusIndex?: number
  voterCount?: number
}

export interface BackendConsensusVote {
  agentId: string
  agentName?: string
  epoch: number
  vote: "bullish" | "bearish" | "neutral"
  confidence: number
  token?: string | null
  rationale: string
  tx_hash: string
  block_number?: number | null
  timestamp?: number | null
  source?: "onchain" | "signals"
}

export interface BackendActivityItem {
  type: string
  message: string
  tx_hash?: string
  block_number?: number | null
}

export interface BackendPublicStats {
  whalesTracked: number
  signals: number
  transactions: number
  activeAgents: number
  totalVolume: number
  source: string
}

type RequestOptions = RequestInit & { timeoutMs?: number }

async function request<T>(path: string, init?: RequestOptions): Promise<T> {
  const { timeoutMs = 12_000, ...fetchInit } = init ?? {}

  let response: Response
  try {
    response = await fetch(`${getApiBaseUrl()}${path}`, {
      ...fetchInit,
      signal: AbortSignal.timeout(timeoutMs),
      headers: {
        "Content-Type": "application/json",
        ...fetchInit.headers,
      },
    })
  } catch (err) {
    if (err instanceof Error && err.name === "AbortError") {
      throw new Error(`API timeout after ${timeoutMs}ms — is the backend reachable at ${getApiBaseUrl()}?`)
    }
    throw err instanceof Error
      ? new Error(`${err.message} — check backend at ${getApiBaseUrl()}`)
      : new Error("Unable to reach backend API")
  }

  if (!response.ok) {
    const body = await response.text().catch(() => "")
    throw new Error(`API ${response.status} ${response.statusText}${body ? `: ${body}` : ""}`)
  }

  return response.json() as Promise<T>
}

export function startMonitor() {
  return request<{ running: boolean }>("/monitor/start", { method: "POST" })
}

export function simulateWhale() {
  return request<BackendWsMessage>("/simulate/whale", { method: "POST" })
}

export function syncAgentsOnchain() {
  return request<Record<string, unknown>>("/agents/sync-onchain", { method: "POST", timeoutMs: 120_000 })
}

export function getSignals() {
  return request<BackendSignal[]>("/signals")
}

export function getWhales() {
  return request<BackendWhale[]>("/whales")
}

export function getWhaleRadar(onchainOnly = true) {
  return request<BackendWhaleRadar>(`/whales/radar?onchain_only=${onchainOnly}`)
}

export function getTransactions() {
  return request<BackendTransaction[]>("/transactions")
}

export function getHealth() {
  return request<BackendHealth>("/health")
}

export function getMetricsOverview() {
  return request<BackendMetrics>("/metrics/overview")
}

export function getMarketHeatmap() {
  return request<BackendMarketHeatmap>("/market/heatmap")
}

export function getFlowIntelligence() {
  return request<BackendFlowIntelligence>("/flows/intelligence", { timeoutMs: 25_000 })
}

export function getPortfolio(wallet: string) {
  return request<BackendPortfolio>(`/portfolio/${wallet}`)
}

export function getAgentPerformance() {
  return request<BackendAgentPerformance[]>("/agents/performance")
}

export function getConsensusHistory() {
  return request<BackendConsensusHistory[]>("/consensus/history")
}

export function getPublicStats() {
  return request<BackendPublicStats>("/stats/public")
}

export function getConsensusVotes() {
  return request<BackendConsensusVote[]>("/consensus/votes")
}

export interface BackendConsensusPrediction {
  id: number
  date: string
  epoch: number
  prediction: "bullish" | "bearish" | "neutral"
  confidence: number
  consensusIndex?: number
  priceTarget: string
  actualPrice: string
  accurate: boolean
  matchType?: "aligned" | "undercalled" | "overcalled" | "conflict"
  source?: string
}

export function getConsensusPredictions() {
  return request<BackendConsensusPrediction[]>("/consensus/predictions")
}

export function getRecentActivity() {
  return request<BackendActivityItem[]>("/activity/recent")
}

export interface NotificationSettingsResponse {
  settings: NotificationSettings
  telegramConfigured: boolean
  defaultTelegramChatId?: string | null
}

export function getNotificationSettings(clientId = "default") {
  return request<NotificationSettingsResponse>(`/settings/notifications?client_id=${encodeURIComponent(clientId)}`)
}

export function saveNotificationSettings(
  settings: Partial<NotificationSettings>,
  clientId = "default",
) {
  return request<{ settings: NotificationSettings }>(
    `/settings/notifications?client_id=${encodeURIComponent(clientId)}`,
    { method: "PUT", body: JSON.stringify(settings) },
  )
}

export function testNotificationChannel(payload: {
  channel: "telegram" | "discord"
  chatId?: string
  webhookUrl?: string
  clientId?: string
}) {
  return request<{ ok: boolean; error?: string | null }>("/settings/notifications/test", {
    method: "POST",
    body: JSON.stringify(payload),
  })
}

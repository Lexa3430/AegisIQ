"use client"

import { useQuery } from "@tanstack/react-query"
import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import {
  getHealth,
  getSignals,
  getTransactions,
  getWhales,
  simulateWhale,
  getWsUrl,
  type BackendHealth,
  type BackendSignal,
  type BackendTransaction,
  type BackendWhale,
  type BackendWsMessage,
} from "@/lib/api"
import {
  useAegisStore,
  type Alert,
  type AlertType,
  type MarketBias,
  type WhaleTransaction,
} from "@/lib/store"
import { dedupeAgentsById } from "@/lib/agents"
import { FAST_POLL_MS, pollIntervalWhenVisible } from "@/lib/polling"
import { shortAddress } from "@/lib/utils"

function nowLabel() {
  return new Date().toLocaleTimeString([], { hour12: false })
}


function signalType(signal?: string): AlertType {
  const normalized = signal?.toLowerCase() ?? ""
  if (normalized.includes("risk") || normalized.includes("exploit")) return "exploit"
  if (normalized.includes("bear") || normalized.includes("sell")) return "bearish"
  if (normalized.includes("bull") || normalized.includes("buy") || normalized.includes("accum")) return "bullish"
  if (normalized.includes("bridge") || normalized.includes("transfer")) return "bridge"
  return "whale"
}

function signalBias(signal?: string): MarketBias {
  const normalized = signal?.toLowerCase() ?? ""
  if (normalized.includes("bear") || normalized.includes("sell") || normalized.includes("risk")) return "bearish"
  if (normalized.includes("neutral")) return "neutral"
  return "bullish"
}

const PANEL_AGENT_IDS: Record<string, string> = {
  WhaleAgent: "1",
  RiskAgent: "2",
  BridgeAgent: "3",
}

function biasFromSignal(signal: BackendSignal): MarketBias {
  const direction = signal.direction
  if (direction === "bullish" || direction === "bearish" || direction === "neutral") {
    return direction
  }
  if (signal.agent === "RiskAgent") {
    return signal.signal.toLowerCase().includes("risk") ? "bearish" : "neutral"
  }
  if (signal.agent === "BridgeAgent") return "neutral"
  return signalBias(signal.signal)
}

function alertTimestamp(signal: BackendSignal): string {
  if (signal.created_at) {
    const parsed = new Date(signal.created_at)
    if (!Number.isNaN(parsed.getTime())) {
      return parsed.toLocaleTimeString([], { hour12: false })
    }
  }
  return nowLabel()
}

function signalAlertId(signal: BackendSignal, index: number): string {
  return signal.tx_hash ? `${signal.tx_hash}-${signal.agent}` : `signal-${signal.agent}-${index}`
}

function signalsToAlerts(signals: BackendSignal[]): Alert[] {
  const seen = new Set<string>()
  const alerts: Alert[] = []
  for (const [index, signal] of signals.entries()) {
    const id = signalAlertId(signal, index)
    if (seen.has(id)) continue
    seen.add(id)
    alerts.push({
      id,
      timestamp: alertTimestamp(signal),
      type: signalType(signal.signal),
      message: `${signal.agent}: ${signal.signal} for ${shortAddress(signal.wallet)}`,
      priority:
        signal.confidence >= 85
          ? "critical"
          : signal.confidence >= 70
            ? "high"
            : signal.confidence >= 50
              ? "medium"
              : "low",
      confidence: Number(signal.confidence) || 0,
      details: signal.reason,
    })
  }
  return alerts
}

function signalToAlert(signal: BackendSignal, index: number): Alert {
  return {
    id: signalAlertId(signal, index),
    timestamp: alertTimestamp(signal),
    type: signalType(signal.signal),
    message: `${signal.agent}: ${signal.signal} for ${shortAddress(signal.wallet)}`,
    priority: signal.confidence >= 85 ? "critical" : signal.confidence >= 70 ? "high" : signal.confidence >= 50 ? "medium" : "low",
    confidence: Number(signal.confidence) || 0,
    details: signal.reason,
  }
}

function transactionToWhale(
  tx: BackendTransaction,
  whaleByWallet: Map<string, BackendWhale>,
): WhaleTransaction {
  const whale = whaleByWallet.get(tx.wallet)
  const riskScore = Math.round(Number(whale?.risk_score ?? 0))
  const amount = Number(tx.amount) || 0

  return {
    id: tx.tx_hash || `${tx.wallet}-${tx.block_number}`,
    address: tx.wallet,
    amount: `${amount.toLocaleString(undefined, { maximumFractionDigits: 2 })} ${tx.token}`,
    action: riskScore > 65 ? "sell" : "transfer",
    token: tx.token || "MNT",
    chain: "Mantle",
    confidence: Math.max(40, Math.min(99, 100 - riskScore)),
    classification: whale?.label || "Whale Transfer",
    timestamp: tx.block_number ? `Block ${tx.block_number}` : "Latest",
    usdValue: amount,
    riskScore,
  }
}

function websocketToWhale(message: BackendWsMessage): WhaleTransaction | null {
  const event = message.event
  if (!event) return null

  const primarySignal = message.signals?.[0]
  const riskScore = Number((primarySignal as BackendSignal & { risk_score?: number })?.risk_score ?? 0)
  const amount = Number(event.amount) || 0

  const wallet = event.to ?? event.from ?? ""
  return {
    id: event.tx_hash || `ws-${Date.now()}`,
    address: wallet,
    amount: `${amount.toLocaleString(undefined, { maximumFractionDigits: 2 })} ${event.token ?? "MNT"}`,
    action: "transfer",
    token: event.token ?? "MNT",
    chain: "Mantle",
    confidence: Number(primarySignal?.confidence ?? message.consensus?.confidence ?? 80),
    classification: primarySignal?.signal ?? "Whale Alert",
    timestamp: "Just now",
    usdValue: amount,
    riskScore: Math.round(riskScore),
  }
}

function signalsFingerprint(signals: BackendSignal[]) {
  return signals
    .map((signal) => `${signal.tx_hash}:${signal.agent}:${signal.confidence}:${signal.signal}`)
    .join("|")
}

function applyConsensus(signals: BackendSignal[], consensus?: BackendWsMessage["consensus"]) {
  const setMarketState = useAegisStore.getState().setMarketState
  const updateConsensusVotes = useAegisStore.getState().updateConsensusVotes
  const setAgents = useAegisStore.getState().setAgents
  const existingVotes = useAegisStore.getState().consensusVotes

  const signalVotes = signals.map((signal, index) => ({
    agentId: PANEL_AGENT_IDS[signal.agent] ?? signal.agent ?? `${signal.agent}-${index}`,
    agentName: signal.agent,
    vote: biasFromSignal(signal),
    confidence: Number(signal.confidence) || 0,
    reasoning: signal.reason,
  }))

  if (signalVotes.length) {
    const merged = new Map<string, (typeof signalVotes)[0]>()
    for (const vote of existingVotes) {
      merged.set(vote.agentId, {
        agentId: vote.agentId,
        agentName: vote.agentName,
        vote: vote.vote,
        confidence: vote.confidence,
        reasoning: vote.reasoning,
      })
    }
    for (const vote of signalVotes) {
      if (!merged.has(vote.agentId)) merged.set(vote.agentId, vote)
    }
    updateConsensusVotes(Array.from(merged.values()))
  }

  if (signals.length) {
    setAgents(
      dedupeAgentsById(
        signals.map((signal) => ({
          id: PANEL_AGENT_IDS[signal.agent] ?? signal.agent,
          name: signal.agent,
          status: "active" as const,
          accuracy: Number(signal.confidence) || 0,
          signalsToday: 1,
          bias: biasFromSignal(signal),
          avatar: signal.agent.replace(/[^A-Za-z0-9]/g, "").charAt(0).toUpperCase() || "A",
          thinking: signal.reason,
          winRate: Number(signal.confidence) || 0,
          totalPredictions: 1,
        })),
      ),
    )
  }

  const confidence = Math.round(
    Number(consensus?.confidence ?? consensus?.index ?? signals[0]?.confidence ?? 0),
  )
  const consensusDirection = consensus?.direction
  const signal = consensus?.signal ?? signals[0]?.signal
  if (confidence > 0 || signal || consensusDirection) {
    const bias =
      consensusDirection === "bullish" ||
      consensusDirection === "bearish" ||
      consensusDirection === "neutral"
        ? consensusDirection
        : signalBias(signal)
    setMarketState(bias, Math.max(0, Math.min(100, confidence || 50)))
  }
}

export function useSignals(enabled = true, onArenaUpdate?: () => void) {
  const setAlerts = useAegisStore((state) => state.setAlerts)
  const addAlert = useAegisStore((state) => state.addAlert)
  const addWhaleTransaction = useAegisStore((state) => state.addWhaleTransaction)
  const onArenaUpdateRef = useRef(onArenaUpdate)
  const lastFingerprint = useRef("")
  onArenaUpdateRef.current = onArenaUpdate

  const query = useQuery({
    queryKey: ["signals"],
    queryFn: getSignals,
    enabled,
    staleTime: FAST_POLL_MS / 2,
    refetchInterval: () => pollIntervalWhenVisible(FAST_POLL_MS),
    refetchOnWindowFocus: true,
  })
  const signals = query.data ?? []

  useEffect(() => {
    if (!query.data) return
    const fingerprint = signalsFingerprint(query.data)
    if (fingerprint === lastFingerprint.current) return
    lastFingerprint.current = fingerprint
    setAlerts(signalsToAlerts(query.data))
    applyConsensus(query.data)
  }, [query.data, setAlerts])

  useEffect(() => {
    if (!enabled) return
    let socket: WebSocket | null = null
    let reconnectTimer: number | undefined
    let closed = false

    const connect = () => {
      socket = new WebSocket(getWsUrl())

      socket.onmessage = (event) => {
        try {
          const message = JSON.parse(event.data) as BackendWsMessage
          const incomingSignals = message.signals ?? []

          if (incomingSignals.length) {
            incomingSignals
              .map(signalToAlert)
              .reverse()
              .forEach((alert) => {
                addAlert(alert)
                const pushEnabled = useAegisStore.getState().alertSettings.push
                if (
                  pushEnabled &&
                  typeof window !== "undefined" &&
                  "Notification" in window &&
                  Notification.permission === "granted"
                ) {
                  new Notification(`AegisIQ · ${alert.type}`, {
                    body: alert.message,
                    tag: alert.id,
                  })
                }
              })
            applyConsensus(incomingSignals, message.consensus)
            onArenaUpdateRef.current?.()
            void query.refetch()
          }

          if (message.type === "contract_event" && message.event === "VoteCast") {
            onArenaUpdateRef.current?.()
          }

          const whaleTx = websocketToWhale(message)
          if (whaleTx) addWhaleTransaction(whaleTx)
        } catch {
          // Ignore malformed websocket payloads
        }
      }

      socket.onclose = () => {
        if (!closed) {
          reconnectTimer = window.setTimeout(connect, 3000)
        }
      }

      socket.onerror = () => {
        socket?.close()
      }
    }

    connect()

    return () => {
      closed = true
      if (reconnectTimer) window.clearTimeout(reconnectTimer)
      socket?.close()
    }
  }, [addAlert, addWhaleTransaction, enabled, query.refetch])

  return {
    signals,
    isLoading: query.isLoading,
    error: query.error,
    refresh: query.refetch,
  }
}

async function loadWhaleData() {
  const [whales, transactions] = await Promise.all([getWhales(), getTransactions()])
  return { whales, transactions }
}

export function useWhales(enabled = true) {
  const setWhaleTransactions = useAegisStore((state) => state.setWhaleTransactions)
  const lastFingerprint = useRef("")

  const query = useQuery({
    queryKey: ["whales"],
    queryFn: loadWhaleData,
    enabled,
    staleTime: FAST_POLL_MS / 2,
    refetchInterval: () => pollIntervalWhenVisible(FAST_POLL_MS),
    refetchOnWindowFocus: true,
  })

  useEffect(() => {
    if (!query.data) return
    const fingerprint = query.data.transactions
      .map((tx) => `${tx.tx_hash}:${tx.block_number}`)
      .join("|")
    if (fingerprint === lastFingerprint.current) return
    lastFingerprint.current = fingerprint
    const whaleByWallet = new Map(query.data.whales.map((whale) => [whale.wallet, whale]))
    setWhaleTransactions(query.data.transactions.map((tx) => transactionToWhale(tx, whaleByWallet)))
  }, [query.data, setWhaleTransactions])

  return {
    whales: query.data?.whales ?? [],
    transactions: query.data?.transactions ?? [],
    isLoading: query.isLoading,
    error: query.error,
    refresh: query.refetch,
  }
}

export function useHealth(enabled = true) {
  const query = useQuery({
    queryKey: ["health"],
    queryFn: getHealth,
    enabled,
    staleTime: FAST_POLL_MS / 2,
    refetchInterval: () => pollIntervalWhenVisible(FAST_POLL_MS),
    refetchOnWindowFocus: true,
  })

  return {
    health: query.data ?? null,
    isLoading: query.isLoading,
    error: query.error,
    refresh: query.refetch,
  }
}

export function useSimulateWhale() {
  const [isPending, setIsPending] = useState(false)
  const [error, setError] = useState<Error | null>(null)
  const requestId = useRef(0)

  const trigger = useCallback(async () => {
    const id = requestId.current + 1
    requestId.current = id
    setIsPending(true)
    setError(null)

    try {
      return await simulateWhale()
    } catch (err) {
      const nextError = err instanceof Error ? err : new Error("Unable to simulate whale")
      setError(nextError)
      throw nextError
    } finally {
      if (requestId.current === id) setIsPending(false)
    }
  }, [])

  return useMemo(() => ({ trigger, isPending, error }), [trigger, isPending, error])
}

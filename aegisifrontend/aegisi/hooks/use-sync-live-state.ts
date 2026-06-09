"use client"

import { useEffect } from "react"
import { useAgentPerformance, useConsensusVotes, useInvalidateLiveData } from "@/hooks/use-live-data"
import { dedupeAgentsById } from "@/lib/agents"
import { useAegisStore, type Agent, type ConsensusVote, type MarketBias } from "@/lib/store"

function toAgent(row: {
  name: string
  agentId?: string
  signals: number
  averageConfidence: number
  bias: MarketBias
  source?: string
}): Agent {
  const id = row.agentId ?? row.name
  const label = row.name
  const isOnchain = row.source === "onchain" || label.startsWith("Agent #")
  return {
    id,
    name: label,
    status: row.signals > 0 ? "active" : "idle",
    accuracy: Math.round(row.averageConfidence),
    signalsToday: row.signals,
    bias: row.bias,
    avatar: label.replace(/[^A-Za-z0-9]/g, "").charAt(0).toUpperCase() || "A",
    thinking: row.signals > 0
      ? isOnchain
        ? "On-chain votes indexed"
        : "Awaiting latest signal trace"
      : "Waiting for votes or whale monitor signals",
    winRate: Math.round(row.averageConfidence),
    totalPredictions: row.signals,
  }
}

function toConsensusVote(
  row: {
    agentId: string
    agentName?: string
    vote: MarketBias
    confidence: number
    rationale: string
  },
  agentNameById?: Map<string, string>,
): ConsensusVote {
  const numericId = row.agentId.match(/^\d+$/)
  const displayName =
    row.agentName ??
    agentNameById?.get(row.agentId) ??
    (numericId ? `Agent #${row.agentId}` : row.agentId)
  return {
    agentId: row.agentId,
    agentName: displayName,
    vote: row.vote,
    confidence: row.confidence,
    reasoning: row.rationale || "On-chain vote",
  }
}

export function findVoteForAgent(
  agent: { id: string; name: string },
  votes: ConsensusVote[],
): ConsensusVote | undefined {
  return votes.find(
    (vote) =>
      vote.agentId === agent.id ||
      vote.agentName === agent.name ||
      vote.agentName === agent.id ||
      (vote.agentName.startsWith("Agent #") && agent.id === vote.agentId),
  )
}

export function useSyncLiveState(enabled = true) {
  const { data: agentPerformance } = useAgentPerformance(enabled)
  const { data: consensusVotes } = useConsensusVotes(enabled)
  const invalidateLiveData = useInvalidateLiveData()
  const setAgents = useAegisStore((state) => state.setAgents)
  const updateConsensusVotes = useAegisStore((state) => state.updateConsensusVotes)
  const setMarketState = useAegisStore((state) => state.setMarketState)

  useEffect(() => {
    if (agentPerformance?.length) {
      setAgents(dedupeAgentsById(agentPerformance.map((row) => toAgent(row))))
    }
  }, [agentPerformance, setAgents])

  useEffect(() => {
    const nameById = new Map(
      (agentPerformance ?? [])
        .filter((row) => row.agentId)
        .map((row) => [row.agentId!, row.name]),
    )

    if (consensusVotes?.length) {
      updateConsensusVotes(
        consensusVotes.map((row) =>
          toConsensusVote(
            {
              agentId: row.agentId,
              agentName: row.agentName,
              vote: row.vote,
              confidence: row.confidence,
              rationale: row.rationale,
            },
            nameById,
          ),
        ),
      )
    } else if (agentPerformance?.length) {
      updateConsensusVotes(
        agentPerformance.map((agent) => ({
          agentId: agent.agentId ?? agent.name,
          agentName: agent.name,
          vote: agent.bias,
          confidence: Math.round(agent.averageConfidence),
          reasoning: `Derived from ${agent.signals} indexed signals (${agent.source ?? "backend"})`,
        })),
      )
    }

    const votesForBias = consensusVotes?.length
      ? consensusVotes
      : (agentPerformance ?? []).map((agent) => ({
          vote: agent.bias,
          confidence: agent.averageConfidence,
        }))

    if (!votesForBias.length) return

    const bullish = votesForBias.filter((vote) => vote.vote === "bullish").length
    const bearish = votesForBias.filter((vote) => vote.vote === "bearish").length
    const neutral = votesForBias.filter((vote) => vote.vote === "neutral").length
    const bias: MarketBias =
      bullish > bearish && bullish >= neutral
        ? "bullish"
        : bearish > bullish && bearish >= neutral
          ? "bearish"
          : "neutral"
    const confidence = Math.round(
      votesForBias.reduce((total, vote) => total + vote.confidence, 0) / votesForBias.length,
    )
    setMarketState(bias, confidence)
  }, [agentPerformance, consensusVotes, setMarketState, updateConsensusVotes])

  return { refreshLiveData: invalidateLiveData }
}

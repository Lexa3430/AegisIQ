"use client"

import { useQuery, useQueryClient } from "@tanstack/react-query"
import { useAccount } from "wagmi"
import {
  getAgentPerformance,
  getConsensusHistory,
  getFlowIntelligence,
  getMarketHeatmap,
  getMetricsOverview,
  getPortfolio,
  getConsensusPredictions,
  getConsensusVotes,
  getPublicStats,
  getRecentActivity,
  getWhaleRadar,
  type BackendActivityItem,
  type BackendWhaleRadar,
  type BackendAgentPerformance,
  type BackendConsensusHistory,
  type BackendConsensusPrediction,
  type BackendConsensusVote,
  type BackendFlowIntelligence,
  type BackendMarketHeatmap,
  type BackendMetrics,
  type BackendPortfolio,
  type BackendPublicStats,
} from "@/lib/api"
import { LIVE_POLL_MS, LIVE_STALE_MS, pollIntervalWhenVisible } from "@/lib/polling"

function useLiveQuery<T>(
  key: readonly unknown[],
  loader: () => Promise<T>,
  enabled = true,
  poll = true,
) {
  return useQuery({
    queryKey: key,
    queryFn: loader,
    enabled,
    staleTime: poll ? LIVE_STALE_MS : 5 * 60_000,
    refetchInterval: poll ? () => pollIntervalWhenVisible(LIVE_POLL_MS) : false,
    refetchOnWindowFocus: poll,
  })
}

export function useMetricsOverview(enabled = true) {
  const query = useLiveQuery(["metrics-overview"], getMetricsOverview, enabled)
  return { data: query.data ?? null, isLoading: query.isLoading, error: query.error, refresh: query.refetch }
}

export function useMarketHeatmap(enabled = true) {
  const query = useLiveQuery(["market-heatmap"], getMarketHeatmap, enabled)
  return { data: query.data ?? null, isLoading: query.isLoading, error: query.error, refresh: query.refetch }
}

export function useFlowIntelligence(enabled = true) {
  const query = useLiveQuery(["flow-intelligence"], getFlowIntelligence, enabled)
  return { data: query.data ?? null, isLoading: query.isLoading, error: query.error, refresh: query.refetch }
}

export function useConnectedPortfolio() {
  const { address } = useAccount()
  const query = useLiveQuery(
    ["portfolio", address],
    () => getPortfolio(address ?? ""),
    Boolean(address),
  )
  return { data: query.data ?? null, isLoading: query.isLoading, error: query.error, refresh: query.refetch }
}

export function useAgentPerformance(enabled = true) {
  const query = useLiveQuery(["agent-performance"], getAgentPerformance, enabled)
  return { data: query.data ?? null, isLoading: query.isLoading, error: query.error, refresh: query.refetch }
}

export function useConsensusHistory(enabled = true) {
  const query = useLiveQuery(["consensus-history"], getConsensusHistory, enabled)
  return { data: query.data ?? null, isLoading: query.isLoading, error: query.error, refresh: query.refetch }
}

export function usePublicStats(enabled = true, poll = true) {
  const query = useLiveQuery(["public-stats"], getPublicStats, enabled, poll)
  return { data: query.data ?? null, isLoading: query.isLoading, error: query.error, refresh: query.refetch }
}

export function useConsensusVotes(enabled = true) {
  const query = useLiveQuery(["consensus-votes"], getConsensusVotes, enabled)
  return { data: query.data ?? null, isLoading: query.isLoading, error: query.error, refresh: query.refetch }
}

export function useConsensusPredictions(enabled = true) {
  const query = useLiveQuery(["consensus-predictions"], getConsensusPredictions, enabled)
  return { data: query.data ?? null, isLoading: query.isLoading, error: query.error, refresh: query.refetch }
}

export function useRecentActivity(enabled = true, poll = true) {
  const query = useLiveQuery(["recent-activity"], getRecentActivity, enabled, poll)
  return { data: query.data ?? null, isLoading: query.isLoading, error: query.error, refresh: query.refetch }
}

export function useWhaleRadar(onchainOnly = true) {
  const query = useLiveQuery(
    ["whale-radar", onchainOnly],
    () => getWhaleRadar(onchainOnly),
    true,
  )
  return { data: query.data ?? null, isLoading: query.isLoading, error: query.error, refresh: query.refetch }
}

export function useInvalidateLiveData() {
  const queryClient = useQueryClient()
  return () => {
    void queryClient.invalidateQueries({ queryKey: ["agent-performance"] })
    void queryClient.invalidateQueries({ queryKey: ["consensus-votes"] })
    void queryClient.invalidateQueries({ queryKey: ["consensus-history"] })
  }
}

export type {
  BackendActivityItem,
  BackendWhaleRadar,
  BackendAgentPerformance,
  BackendConsensusHistory,
  BackendConsensusPrediction,
  BackendConsensusVote,
  BackendFlowIntelligence,
  BackendMarketHeatmap,
  BackendMetrics,
  BackendPortfolio,
  BackendPublicStats,
}

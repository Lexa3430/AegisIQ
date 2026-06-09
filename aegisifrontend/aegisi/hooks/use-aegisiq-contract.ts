"use client"

import { useMemo } from "react"
import {
  useAccount,
  useReadContract,
  useWaitForTransactionReceipt,
  useWatchContractEvent,
  useWriteContract,
} from "wagmi"
import type { Address, Hex } from "viem"
import { isAddress, stringToHex } from "viem"
import {
  aegisIQContract,
  AEGISIQ_CHAIN_ID,
  AEGISIQ_CONTRACT_ADDRESS,
  formatConsensusIndex,
  intentLabel,
  VOTE_DIRECTION,
  WALLET_INTENT,
  ZERO_TOKEN_ADDRESS,
  type VoteDirection,
  type WalletIntentKey,
} from "@/lib/aegisiq-contract"
import { useAegisStore } from "@/lib/store"

const ZERO_BIGINT = BigInt(0)

type DecodedLog<TArgs> = {
  args: TArgs
  transactionHash: Hex
}

export function useAegisIQAgentRegistry() {
  const { address } = useAccount()

  const totalAgents = useReadContract({
    ...aegisIQContract,
    functionName: "totalAgents",
    query: { refetchInterval: 10_000 },
  })

  const ownerAgents = useReadContract({
    ...aegisIQContract,
    functionName: "getAgentsByOwner",
    args: address ? [address] : undefined,
    query: { enabled: Boolean(address), refetchInterval: 10_000 },
  })

  const agentIds = useMemo(() => {
    if (!Array.isArray(ownerAgents.data)) return []
    return ownerAgents.data.map((id) => Number(id))
  }, [ownerAgents.data])

  return {
    address: AEGISIQ_CONTRACT_ADDRESS,
    chainId: AEGISIQ_CHAIN_ID,
    totalAgents: Number(totalAgents.data ?? ZERO_BIGINT),
    agentIds,
    isLoading: totalAgents.isLoading || ownerAgents.isLoading,
    error: totalAgents.error ?? ownerAgents.error,
    refetch: () => {
      totalAgents.refetch()
      ownerAgents.refetch()
    },
  }
}

export function useAegisIQConsensus(token: Address = ZERO_TOKEN_ADDRESS) {
  const currentEpoch = useReadContract({
    ...aegisIQContract,
    functionName: "currentEpoch",
    query: { refetchInterval: 10_000 },
  })

  const liveConsensus = useReadContract({
    ...aegisIQContract,
    functionName: "getLiveConsensusIndex",
    args: [token],
    query: { refetchInterval: 8_000 },
  })

  const [liveCI, voterCount] = Array.isArray(liveConsensus.data)
    ? liveConsensus.data
    : [ZERO_BIGINT, ZERO_BIGINT]

  return {
    currentEpoch: Number(currentEpoch.data ?? ZERO_BIGINT),
    liveConsensusPercent: formatConsensusIndex(liveCI),
    voterCount: Number(voterCount ?? ZERO_BIGINT),
    isLoading: currentEpoch.isLoading || liveConsensus.isLoading,
    error: currentEpoch.error ?? liveConsensus.error,
    refetch: () => {
      currentEpoch.refetch()
      liveConsensus.refetch()
    },
  }
}

export function useWalletClassification(wallet?: string) {
  const enabled = Boolean(wallet && isAddress(wallet))
  const classification = useReadContract({
    ...aegisIQContract,
    functionName: "getWalletClassification",
    args: enabled ? [wallet as Address] : undefined,
    query: { enabled, refetchInterval: 15_000 },
  })

  const data = Array.isArray(classification.data) ? classification.data : undefined

  return {
    intent: intentLabel(data ? Number(data[0]) : undefined),
    confidence: data ? Number(data[1]) : 0,
    agentId: data ? Number(data[2]) : 0,
    timestamp: data ? Number(data[3]) : 0,
    evidenceURI: data ? String(data[4] ?? "") : "",
    isLoading: classification.isLoading,
    error: classification.error,
    refetch: classification.refetch,
  }
}

export function useRegisterAgent() {
  const write = useWriteContract()
  const receipt = useWaitForTransactionReceipt({ hash: write.data })

  return {
    ...write,
    ...receipt,
    registerAgent: (uri: string) =>
      write.writeContract({
        ...aegisIQContract,
        functionName: "register",
        args: [uri],
      }),
  }
}

export function useCastAegisVote() {
  const write = useWriteContract()
  const receipt = useWaitForTransactionReceipt({ hash: write.data })

  return {
    ...write,
    ...receipt,
    castVote: (
      agentId: number,
      direction: VoteDirection,
      confidence: number,
      token: Address = ZERO_TOKEN_ADDRESS,
      rationale = "",
    ) =>
      write.writeContract({
        ...aegisIQContract,
        functionName: "castVote",
        args: [
          BigInt(agentId),
          VOTE_DIRECTION[direction],
          Math.max(0, Math.min(100, Math.round(confidence))),
          token,
          rationale.slice(0, 240),
        ],
      }),
  }
}

export function useClassifyWallet() {
  const write = useWriteContract()
  const receipt = useWaitForTransactionReceipt({ hash: write.data })

  return {
    ...write,
    ...receipt,
    classifyWallet: (
      wallet: Address,
      intent: WalletIntentKey,
      confidence: number,
      evidenceURI: string,
      agentId: number,
    ) =>
      write.writeContract({
        ...aegisIQContract,
        functionName: "classifyWallet",
        args: [
          wallet,
          WALLET_INTENT[intent],
          Math.max(0, Math.min(100, Math.round(confidence))),
          evidenceURI,
          BigInt(agentId),
        ],
      }),
  }
}

export function useGiveAgentFeedback() {
  const write = useWriteContract()
  const receipt = useWaitForTransactionReceipt({ hash: write.data })

  return {
    ...write,
    ...receipt,
    giveFeedback: (
      agentId: number,
      value: number,
      tag1: string,
      tag2 = "",
      endpoint = "aegisiq-ui",
      feedbackURI = "",
    ) =>
      write.writeContract({
        ...aegisIQContract,
        functionName: "giveFeedback",
        args: [
          BigInt(agentId),
          BigInt(Math.round(value)),
          0,
          tag1,
          tag2,
          endpoint,
          feedbackURI,
          stringToHex(`${agentId}:${value}:${tag1}:${Date.now()}`, { size: 32 }) as Hex,
        ],
      }),
  }
}

export function useFinaliseEpoch() {
  const write = useWriteContract()
  const receipt = useWaitForTransactionReceipt({ hash: write.data })

  return {
    ...write,
    ...receipt,
    finaliseEpoch: (epoch: number, token: Address = ZERO_TOKEN_ADDRESS) =>
      write.writeContract({
        ...aegisIQContract,
        functionName: "finaliseEpoch",
        args: [BigInt(epoch), token],
      }),
  }
}

export function useAegisIQEvents(enabled = true) {
  const addAlert = useAegisStore((state) => state.addAlert)
  const setMarketState = useAegisStore((state) => state.setMarketState)

  useWatchContractEvent({
    ...aegisIQContract,
    enabled,
    eventName: "Registered",
    onLogs: (logs) => {
      logs.forEach((log) => {
        const decodedLog = log as unknown as DecodedLog<{ agentId?: bigint; owner?: Address }>
        const args = decodedLog.args
        addAlert({
          id: `${decodedLog.transactionHash}-registered`,
          timestamp: "On-chain",
          type: "bullish",
          message: `Agent #${Number(args.agentId ?? ZERO_BIGINT)} registered`,
          priority: "medium",
          confidence: 80,
          details: args.owner ? `Owner ${args.owner}` : "Agent registration confirmed on-chain.",
        })
      })
    },
  })

  useWatchContractEvent({
    ...aegisIQContract,
    enabled,
    eventName: "VoteCast",
    onLogs: (logs) => {
      logs.forEach((log) => {
        const decodedLog = log as unknown as DecodedLog<{ agentId?: bigint; direction?: number; confidence?: number }>
        const args = decodedLog.args
        const direction = Number(args.direction ?? 2)
        const bias = direction === 1 ? "bullish" : direction === 3 ? "bearish" : "neutral"
        const confidence = Number(args.confidence ?? 0)
        setMarketState(bias, confidence)
        addAlert({
          id: `${decodedLog.transactionHash}-vote`,
          timestamp: "On-chain",
          type: bias === "bullish" ? "bullish" : bias === "bearish" ? "bearish" : "whale",
          message: `Agent #${Number(args.agentId ?? ZERO_BIGINT)} cast an on-chain ${bias} vote`,
          priority: confidence >= 70 ? "high" : "medium",
          confidence,
          details: "VoteCast event observed from AIWhaleTracker.",
        })
      })
    },
  })

  useWatchContractEvent({
    ...aegisIQContract,
    enabled,
    eventName: "WalletClassified",
    onLogs: (logs) => {
      logs.forEach((log) => {
        const decodedLog = log as unknown as DecodedLog<{ wallet?: Address; intent?: number; confidence?: number; agentId?: bigint }>
        const args = decodedLog.args
        addAlert({
          id: `${decodedLog.transactionHash}-classification`,
          timestamp: "On-chain",
          type: Number(args.intent ?? 0) === 5 ? "exploit" : "whale",
          message: `${args.wallet ?? "Wallet"} classified as ${intentLabel(Number(args.intent ?? 0))}`,
          priority: Number(args.confidence ?? 0) >= 70 ? "high" : "medium",
          confidence: Number(args.confidence ?? 0),
          details: `Classified by agent #${Number(args.agentId ?? ZERO_BIGINT)}.`,
        })
      })
    },
  })
}

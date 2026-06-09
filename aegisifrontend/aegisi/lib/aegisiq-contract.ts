"use client"

import abi from "@/abi/AIWhaleTracker.json"
import { mantleSepolia } from "@/lib/wagmi-config"
import type { Abi, Address } from "viem"

export const AEGISIQ_CONTRACT_ADDRESS = (
  process.env.NEXT_PUBLIC_AEGISIQ_CONTRACT_ADDRESS ||
  "0x42CF3742024Df63b4aEF53345349BBFE27C8Ee96"
) as Address

export const AEGISIQ_CONTRACT_ABI = abi as Abi
export const AEGISIQ_CHAIN_ID = mantleSepolia.id
export const ZERO_TOKEN_ADDRESS = "0x0000000000000000000000000000000000000000" as Address

export const VOTE_DIRECTION = {
  bullish: 1,
  neutral: 2,
  bearish: 3,
} as const

export const WALLET_INTENT = {
  unknown: 0,
  accumulation: 1,
  exit_liquidity: 2,
  hedging: 3,
  bridging: 4,
  exploit: 5,
  risk_review: 5,
} as const

export type VoteDirection = keyof typeof VOTE_DIRECTION
export type WalletIntentKey = keyof typeof WALLET_INTENT

export const aegisIQContract = {
  address: AEGISIQ_CONTRACT_ADDRESS,
  abi: AEGISIQ_CONTRACT_ABI,
  chainId: AEGISIQ_CHAIN_ID,
} as const

export function formatConsensusIndex(index?: bigint) {
  if (index === undefined) return 0
  return Math.round(Number(index) / 1e16)
}

export function intentLabel(intent?: number) {
  switch (intent) {
    case 1:
      return "Accumulation"
    case 2:
      return "Exit Liquidity"
    case 3:
      return "Hedging"
    case 4:
      return "Bridging"
    case 5:
      return "Exploit"
    default:
      return "Unknown"
  }
}

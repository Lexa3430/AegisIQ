import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function shortAddress(address?: string) {
  if (!address) return "unknown"
  return address.length > 12 ? `${address.slice(0, 6)}...${address.slice(-4)}` : address
}

export function formatCompactNumber(value?: number) {
  const next = Number(value ?? 0)
  if (next >= 1e9) return `${(next / 1e9).toFixed(1)}B`
  if (next >= 1e6) return `${(next / 1e6).toFixed(1)}M`
  if (next >= 1e3) return `${(next / 1e3).toFixed(0)}K`
  return next.toLocaleString()
}

export function formatCompactUsd(value?: number) {
  const next = Number(value ?? 0)
  if (next >= 1e9) return `$${(next / 1e9).toFixed(1)}B`
  if (next >= 1e6) return `$${(next / 1e6).toFixed(1)}M`
  if (next >= 1e3) return `$${(next / 1e3).toFixed(0)}K`
  return `$${Math.round(next).toLocaleString()}`
}

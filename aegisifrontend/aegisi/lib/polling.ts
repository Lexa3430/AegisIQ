/** Shared polling intervals — keep network + render churn low */
export const FAST_POLL_MS = 12_000
export const LIVE_POLL_MS = 45_000
export const LIVE_STALE_MS = 30_000

export function pollIntervalWhenVisible(intervalMs: number) {
  if (typeof document === "undefined") return intervalMs
  return document.visibilityState === "visible" ? intervalMs : false
}

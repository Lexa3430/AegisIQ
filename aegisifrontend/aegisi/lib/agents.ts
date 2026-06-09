import type { Agent } from "@/lib/store"

/** Collapse rows that share the same agent id (e.g. on-chain "Agent #1" + signal "WhaleAgent"). */
export function dedupeAgentsById(agents: Agent[]): Agent[] {
  const byId = new Map<string, Agent>()

  for (const agent of agents) {
    const existing = byId.get(agent.id)
    if (!existing) {
      byId.set(agent.id, agent)
      continue
    }

    byId.set(agent.id, {
      ...existing,
      signalsToday: Math.max(existing.signalsToday, agent.signalsToday),
      accuracy: Math.max(existing.accuracy, agent.accuracy),
      winRate: Math.max(existing.winRate, agent.winRate),
      totalPredictions: Math.max(existing.totalPredictions, agent.totalPredictions),
      status:
        existing.status === "active" || agent.status === "active" ? "active" : existing.status,
      thinking: agent.signalsToday >= existing.signalsToday ? agent.thinking : existing.thinking,
    })
  }

  return Array.from(byId.values())
}

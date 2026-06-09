"use client"

import { useMemo, useState } from "react"
import { cn } from "@/lib/utils"
import { useFlowIntelligence } from "@/hooks/use-live-data"

interface FlowNode {
  id: string
  label: string
  type: "bridge" | "protocol" | "chain"
  x: number
  y: number
}

interface FlowEdge {
  from: string
  to: string
  volume: number
}

export function CapitalFlowVisualization() {
  const { data, isLoading, error } = useFlowIntelligence()
  const [hoveredNode, setHoveredNode] = useState<string | null>(null)
  const [filter, setFilter] = useState<"all" | "bridge" | "protocol">("all")

  const { nodes, edges } = useMemo(() => {
    const mantle: FlowNode = { id: "mantle", label: "Mantle", type: "chain", x: 50, y: 45 }
    const protocols = (data?.protocols ?? []).slice(0, 4).map((protocol, index): FlowNode => ({
      id: protocol.id || `protocol-${index}`,
      label: protocol.label,
      type: "protocol",
      x: 18 + index * 22,
      y: 78,
    }))
    const bridges = (data?.bridges ?? []).slice(0, 4).map((bridge, index): FlowNode => ({
      id: bridge.id || `bridge-${index}`,
      label: bridge.name,
      type: "bridge",
      x: 18 + index * 22,
      y: 18,
    }))
    const allNodes = [mantle, ...bridges, ...protocols]
    const flowEdges: FlowEdge[] = [
      ...bridges.map((bridge) => ({
        from: bridge.id,
        to: mantle.id,
        volume: Math.round(
          (data?.bridges.find((row) => row.id === bridge.id)?.volume24h ?? 0) / 1e6,
        ),
      })),
      ...protocols.map((protocol) => ({
        from: mantle.id,
        to: protocol.id,
        volume: Math.round(
          (data?.protocols.find((row) => row.id === protocol.id)?.volume ?? 0) / 1e6,
        ),
      })),
    ]
    return { nodes: allNodes, edges: flowEdges }
  }, [data])

  const filteredNodes = useMemo(
    () => (filter === "all" ? nodes : nodes.filter((node) => node.type === filter || node.type === "chain")),
    [filter, nodes],
  )

  const filteredEdges = useMemo(
    () =>
      edges.filter(
        (edge) =>
          filteredNodes.some((node) => node.id === edge.from) &&
          filteredNodes.some((node) => node.id === edge.to),
      ),
    [edges, filteredNodes],
  )

  const getNodePosition = (id: string) => {
    const node = nodes.find((item) => item.id === id)
    return node ? { x: node.x, y: node.y } : { x: 50, y: 50 }
  }

  return (
    <div className="bg-card/50 border border-border rounded-xl p-6">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h3 className="text-sm font-semibold text-foreground">Capital Flow Map</h3>
          <div className="text-[10px] text-muted-foreground">
            {data?.source ? `Live provider: ${data.source}` : isLoading ? "Loading live liquidity data" : "No provider data"}
          </div>
        </div>
        <div className="flex gap-1">
          {(["all", "bridge", "protocol"] as const).map((option) => (
            <button
              key={option}
              onClick={() => setFilter(option)}
              className={cn(
                "px-2 py-1 rounded text-[10px] font-mono uppercase transition-colors",
                filter === option
                  ? "bg-primary/20 text-primary border border-primary/30"
                  : "bg-muted/10 text-muted-foreground hover:bg-muted/20",
              )}
            >
              {option}
            </button>
          ))}
        </div>
      </div>

      {(error || (data?.provider_errors?.length ?? 0) > 0) && (
        <div className="mb-3 rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
          {error?.message ?? data?.provider_errors?.join(" | ")}
        </div>
      )}

      {!isLoading && nodes.length <= 1 ? (
        <div className="rounded-lg border border-border bg-muted/10 py-12 text-center text-sm text-muted-foreground">
          No live flow nodes available from DeFiLlama yet.
        </div>
      ) : (
        <div className="relative h-[280px] bg-black/20 rounded-lg overflow-hidden">
          <svg className="absolute inset-0 w-full h-full">
            {filteredEdges.map((edge, index) => {
              const from = getNodePosition(edge.from)
              const to = getNodePosition(edge.to)
              return (
                <line
                  key={`${edge.from}-${edge.to}-${index}`}
                  x1={`${from.x}%`}
                  y1={`${from.y}%`}
                  x2={`${to.x}%`}
                  y2={`${to.y}%`}
                  stroke="hsl(var(--primary))"
                  strokeWidth={Math.min(4, 1 + edge.volume / 50)}
                  strokeOpacity={0.45}
                />
              )
            })}
          </svg>

          {filteredNodes.map((node) => (
            <div
              key={node.id}
              onMouseEnter={() => setHoveredNode(node.id)}
              onMouseLeave={() => setHoveredNode(null)}
              className={cn(
                "absolute -translate-x-1/2 -translate-y-1/2 px-2 py-1 rounded border text-[10px] font-mono cursor-pointer transition-transform",
                node.type === "chain" && "bg-primary/20 border-primary/40 text-primary",
                node.type === "bridge" && "bg-blue-500/20 border-blue-500/40 text-blue-300",
                node.type === "protocol" && "bg-accent/20 border-accent/40 text-accent",
                hoveredNode === node.id && "scale-110 z-10",
              )}
              style={{ left: `${node.x}%`, top: `${node.y}%` }}
            >
              {node.label}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}


"use client"

import { AppShell } from "@/components/layout/app-shell"
import { motion } from "framer-motion"
import { useState, useMemo } from "react"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import { useConnectedPortfolio } from "@/hooks/use-live-data"
import {
  PieChart,
  Pie,
  Cell,
  ResponsiveContainer,
  Tooltip,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
} from "recharts"

interface Holding {
  id: string
  symbol: string
  name: string
  amount: number
  avgBuyPrice: number
  currentPrice: number
  value: number
  pnl: number
  pnlPercent: number
  allocation: number
  chain: string
  color: string
}

interface WhaleOverlap {
  address: string
  holding: string
  confidence: number
  action: string
}

const initialHoldings: Holding[] = []

const aiRecommendations: { type: string; title: string; description: string; priority: "high" | "medium" | "low" }[] = []
const whaleOverlaps: WhaleOverlap[] = []

export default function PortfolioPage() {
  const { data: livePortfolio, isLoading: isPortfolioLoading, error: portfolioError } = useConnectedPortfolio()
  const [holdings, setHoldings] = useState<Holding[]>(initialHoldings)
  const [sortBy, setSortBy] = useState<"value" | "pnl" | "allocation">("value")
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false)
  const [newAsset, setNewAsset] = useState({ symbol: "", amount: "", avgPrice: "" })

  const liveHoldings = useMemo((): Holding[] => {
    const rows = livePortfolio?.holdings ?? []
    return rows.map((holding, index) => ({
      id: `live-${holding.symbol}-${index}`,
      symbol: holding.symbol,
      name: holding.name,
      amount: holding.amount,
      avgBuyPrice: holding.price ?? 0,
      currentPrice: holding.price ?? 0,
      value: holding.value ?? 0,
      pnl: 0,
      pnlPercent: 0,
      allocation: 0,
      chain: holding.chain,
      color: holding.symbol === "MNT" ? "#22c55e" : "#38bdf8",
    }))
  }, [livePortfolio])

  const displayedHoldings = useMemo(() => {
    const combined = [...liveHoldings, ...holdings]
    const total = combined.reduce((sum, holding) => sum + holding.value, 0)
    return combined.map((holding) => ({
      ...holding,
      allocation: total > 0 ? Math.round((holding.value / total) * 100) : 0,
    }))
  }, [holdings, liveHoldings])

  const totalValue = useMemo(() => displayedHoldings.reduce((sum, h) => sum + h.value, 0), [displayedHoldings])
  const totalPnL = useMemo(() => displayedHoldings.reduce((sum, h) => sum + h.pnl, 0), [displayedHoldings])
  const totalPnLPercent = useMemo(() => {
    const basis = totalValue - totalPnL
    return basis > 0 ? (totalPnL / basis) * 100 : 0
  }, [totalValue, totalPnL])
  const portfolioHistory = useMemo(() => {
    if (totalValue <= 0) return []
    return [{ date: "Live", value: totalValue }]
  }, [totalValue])
  const riskMetrics = useMemo(() => {
    const concentration = displayedHoldings.length ? Math.max(...displayedHoldings.map((holding) => holding.allocation)) : 0
    const pricedHoldings = displayedHoldings.filter((holding) => holding.value > 0).length
    return {
      volatility: 0,
      concentration,
      correlation: 0,
      liquidityScore: pricedHoldings > 0 ? 80 : 0,
      overallRisk: Math.min(100, Math.round(concentration * 0.8)),
    }
  }, [displayedHoldings])

  const sortedHoldings = useMemo(() => {
    return [...displayedHoldings].sort((a, b) => {
      if (sortBy === "value") return b.value - a.value
      if (sortBy === "pnl") return b.pnlPercent - a.pnlPercent
      return b.allocation - a.allocation
    })
  }, [displayedHoldings, sortBy])

  const pieData = displayedHoldings.map(h => ({ name: h.symbol, value: h.allocation, color: h.color }))

  const formatValue = (val: number) => {
    if (Math.abs(val) >= 1e6) return `$${(val / 1e6).toFixed(2)}M`
    if (Math.abs(val) >= 1e3) return `$${(val / 1e3).toFixed(1)}K`
    return `$${val.toFixed(2)}`
  }

  const handleAddAsset = () => {
    if (!newAsset.symbol || !newAsset.amount || !newAsset.avgPrice) return
    
    const amount = parseFloat(newAsset.amount)
    const avgPrice = parseFloat(newAsset.avgPrice)
    const value = amount * avgPrice
    
    const newHolding: Holding = {
      id: Date.now().toString(),
      symbol: newAsset.symbol.toUpperCase(),
      name: newAsset.symbol.toUpperCase(),
      amount,
      avgBuyPrice: avgPrice,
      currentPrice: avgPrice,
      value,
      pnl: 0,
      pnlPercent: 0,
      allocation: Math.round((value / (totalValue + value)) * 100),
      chain: "Ethereum",
      color: `hsl(${Math.random() * 360}, 70%, 50%)`,
    }
    
    setHoldings([...holdings, newHolding])
    setNewAsset({ symbol: "", amount: "", avgPrice: "" })
    setIsAddDialogOpen(false)
  }

  return (
    <AppShell>
      <div className="p-4 lg:p-6 space-y-6">
        {/* Page Header */}
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex items-center justify-between"
        >
          <div>
            <h1 className="text-2xl font-bold text-foreground">Portfolio Tracker</h1>
            <p className="text-sm text-muted-foreground">
              {livePortfolio?.wallet ? `Live wallet: ${livePortfolio.wallet}` : "Connect a wallet to load live RPC holdings"}
            </p>
          </div>
          
          <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
            <DialogTrigger asChild>
              <Button>
                <svg className="w-4 h-4 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                </svg>
                Add Asset
              </Button>
            </DialogTrigger>
            <DialogContent className="bg-card border-border">
              <DialogHeader>
                <DialogTitle>Add New Asset</DialogTitle>
              </DialogHeader>
              <div className="space-y-4 pt-4">
                <div className="space-y-2">
                  <Label>Token Symbol</Label>
                  <Input
                    placeholder="e.g., ETH, BTC"
                    value={newAsset.symbol}
                    onChange={(e) => setNewAsset({ ...newAsset, symbol: e.target.value })}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Amount</Label>
                  <Input
                    type="number"
                    placeholder="0.00"
                    value={newAsset.amount}
                    onChange={(e) => setNewAsset({ ...newAsset, amount: e.target.value })}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Average Buy Price ($)</Label>
                  <Input
                    type="number"
                    placeholder="0.00"
                    value={newAsset.avgPrice}
                    onChange={(e) => setNewAsset({ ...newAsset, avgPrice: e.target.value })}
                  />
                </div>
                <Button onClick={handleAddAsset} className="w-full">Add to Portfolio</Button>
              </div>
            </DialogContent>
          </Dialog>
        </motion.div>

        {(portfolioError || livePortfolio?.provider_error) && (
          <div className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
            {portfolioError?.message ?? livePortfolio?.provider_error}
          </div>
        )}

        {!isPortfolioLoading && displayedHoldings.length === 0 && (
          <div className="rounded-xl border border-border bg-card/50 p-8 text-center text-sm text-muted-foreground">
            No live holdings loaded yet. Connect a wallet or add an asset manually.
          </div>
        )}

        {/* Overview Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-card/50 backdrop-blur-sm border border-border rounded-xl p-4"
          >
            <div className="text-xs text-muted-foreground mb-1">Total Value</div>
            <div className="text-2xl font-bold">{formatValue(totalValue)}</div>
          </motion.div>
          
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.05 }}
            className="bg-card/50 backdrop-blur-sm border border-border rounded-xl p-4"
          >
            <div className="text-xs text-muted-foreground mb-1">Total P&L</div>
            <div className={cn(
              "text-2xl font-bold",
              totalPnL >= 0 ? "text-accent" : "text-destructive"
            )}>
              {totalPnL >= 0 ? "+" : ""}{formatValue(totalPnL)}
            </div>
            <div className={cn(
              "text-xs",
              totalPnL >= 0 ? "text-accent" : "text-destructive"
            )}>
              {totalPnL >= 0 ? "+" : ""}{totalPnLPercent.toFixed(2)}%
            </div>
          </motion.div>
          
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="bg-card/50 backdrop-blur-sm border border-border rounded-xl p-4"
          >
            <div className="text-xs text-muted-foreground mb-1">Assets</div>
            <div className="text-2xl font-bold">{holdings.length}</div>
          </motion.div>
          
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.15 }}
            className="bg-card/50 backdrop-blur-sm border border-border rounded-xl p-4"
          >
            <div className="text-xs text-muted-foreground mb-1">Risk Score</div>
            <div className={cn(
              "text-2xl font-bold",
              riskMetrics.overallRisk > 50 ? "text-destructive" :
              riskMetrics.overallRisk > 30 ? "text-yellow-500" :
              "text-accent"
            )}>
              {riskMetrics.overallRisk}/100
            </div>
          </motion.div>
        </div>

        {/* Main Content */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Holdings Table */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.2 }}
            className="lg:col-span-2 bg-card/50 backdrop-blur-sm border border-border rounded-xl overflow-hidden"
          >
            <div className="p-4 border-b border-border flex items-center justify-between">
              <h2 className="font-medium">Holdings</h2>
              <div className="flex gap-1">
                {(["value", "pnl", "allocation"] as const).map((sort) => (
                  <Button
                    key={sort}
                    variant={sortBy === sort ? "default" : "ghost"}
                    size="sm"
                    onClick={() => setSortBy(sort)}
                    className="h-7 px-2 text-xs capitalize"
                  >
                    {sort === "pnl" ? "P&L" : sort}
                  </Button>
                ))}
              </div>
            </div>
            
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-border bg-muted/20">
                    <th className="text-left p-3 text-xs font-medium text-muted-foreground">Asset</th>
                    <th className="text-right p-3 text-xs font-medium text-muted-foreground">Amount</th>
                    <th className="text-right p-3 text-xs font-medium text-muted-foreground">Price</th>
                    <th className="text-right p-3 text-xs font-medium text-muted-foreground">Value</th>
                    <th className="text-right p-3 text-xs font-medium text-muted-foreground">P&L</th>
                    <th className="text-right p-3 text-xs font-medium text-muted-foreground">Allocation</th>
                  </tr>
                </thead>
                <tbody>
                  {sortedHoldings.map((holding, index) => (
                    <motion.tr
                      key={holding.id}
                      initial={{ opacity: 0, x: -20 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: index * 0.03 }}
                      className="border-b border-border/50 hover:bg-muted/10 transition-colors"
                    >
                      <td className="p-3">
                        <div className="flex items-center gap-2">
                          <div
                            className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold text-white"
                            style={{ backgroundColor: holding.color }}
                          >
                            {holding.symbol[0]}
                          </div>
                          <div>
                            <div className="font-medium text-sm">{holding.symbol}</div>
                            <div className="text-[10px] text-muted-foreground">{holding.chain}</div>
                          </div>
                        </div>
                      </td>
                      <td className="p-3 text-right font-mono text-sm">
                        {holding.amount.toLocaleString(undefined, { maximumFractionDigits: 4 })}
                      </td>
                      <td className="p-3 text-right font-mono text-sm">
                        ${holding.currentPrice.toLocaleString()}
                      </td>
                      <td className="p-3 text-right font-mono text-sm font-medium">
                        {formatValue(holding.value)}
                      </td>
                      <td className="p-3 text-right">
                        <div className={cn(
                          "font-mono text-sm font-medium",
                          holding.pnl >= 0 ? "text-accent" : "text-destructive"
                        )}>
                          {holding.pnl >= 0 ? "+" : ""}{formatValue(holding.pnl)}
                        </div>
                        <div className={cn(
                          "text-[10px]",
                          holding.pnl >= 0 ? "text-accent" : "text-destructive"
                        )}>
                          {holding.pnl >= 0 ? "+" : ""}{holding.pnlPercent.toFixed(1)}%
                        </div>
                      </td>
                      <td className="p-3 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <div className="w-16 h-1.5 bg-muted/30 rounded-full overflow-hidden">
                            <div
                              className="h-full rounded-full bg-primary"
                              style={{ width: `${holding.allocation}%` }}
                            />
                          </div>
                          <span className="text-xs font-mono w-8">{holding.allocation}%</span>
                        </div>
                      </td>
                    </motion.tr>
                  ))}
                </tbody>
              </table>
            </div>
          </motion.div>

          {/* Allocation Chart */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.25 }}
            className="bg-card/50 backdrop-blur-sm border border-border rounded-xl p-4"
          >
            <h2 className="font-medium mb-4">Allocation</h2>
            <div className="h-48">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={pieData}
                    cx="50%"
                    cy="50%"
                    innerRadius={50}
                    outerRadius={70}
                    paddingAngle={2}
                    dataKey="value"
                  >
                    {pieData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      backgroundColor: 'hsl(var(--card))',
                      border: '1px solid hsl(var(--border))',
                      borderRadius: '8px',
                    }}
                    formatter={(value: number) => [`${value}%`, 'Allocation']}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="grid grid-cols-2 gap-2 mt-4">
              {displayedHoldings.slice(0, 6).map(h => (
                <div key={h.id} className="flex items-center gap-2 text-xs">
                  <div className="w-2 h-2 rounded-full" style={{ backgroundColor: h.color }} />
                  <span className="text-muted-foreground">{h.symbol}</span>
                  <span className="font-mono ml-auto">{h.allocation}%</span>
                </div>
              ))}
            </div>
          </motion.div>
        </div>

        {/* Tabs Section */}
        <Tabs defaultValue="risk" className="space-y-4">
          <TabsList className="bg-card/50 border border-border">
            <TabsTrigger value="risk">AI Risk Analysis</TabsTrigger>
            <TabsTrigger value="recommendations">Recommendations</TabsTrigger>
            <TabsTrigger value="whales">Smart Money Overlap</TabsTrigger>
          </TabsList>

          <TabsContent value="risk">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="bg-card/50 backdrop-blur-sm border border-border rounded-xl p-6"
            >
              <h3 className="font-medium mb-4">Risk Metrics</h3>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="p-4 rounded-lg bg-muted/10 border border-border">
                  <div className="text-xs text-muted-foreground mb-2">Volatility (30d)</div>
                  <div className={cn(
                    "text-xl font-bold",
                    riskMetrics.volatility > 30 ? "text-destructive" : "text-accent"
                  )}>
                    {riskMetrics.volatility}%
                  </div>
                  <div className="text-[10px] text-muted-foreground mt-1">Moderate risk level</div>
                </div>
                
                <div className="p-4 rounded-lg bg-muted/10 border border-border">
                  <div className="text-xs text-muted-foreground mb-2">Concentration</div>
                  <div className={cn(
                    "text-xl font-bold",
                    riskMetrics.concentration > 60 ? "text-yellow-500" : "text-accent"
                  )}>
                    {riskMetrics.concentration}%
                  </div>
                  <div className="text-[10px] text-muted-foreground mt-1">Top 2 assets dominant</div>
                </div>
                
                <div className="p-4 rounded-lg bg-muted/10 border border-border">
                  <div className="text-xs text-muted-foreground mb-2">Correlation</div>
                  <div className={cn(
                    "text-xl font-bold",
                    riskMetrics.correlation > 0.7 ? "text-yellow-500" : "text-accent"
                  )}>
                    {riskMetrics.correlation}
                  </div>
                  <div className="text-[10px] text-muted-foreground mt-1">High asset correlation</div>
                </div>
                
                <div className="p-4 rounded-lg bg-muted/10 border border-border">
                  <div className="text-xs text-muted-foreground mb-2">Liquidity Score</div>
                  <div className="text-xl font-bold text-accent">{riskMetrics.liquidityScore}</div>
                  <div className="text-[10px] text-muted-foreground mt-1">Excellent liquidity</div>
                </div>
              </div>

              {/* Portfolio History Chart */}
              <div className="mt-6">
                <h4 className="text-sm font-medium text-muted-foreground mb-4">Portfolio Value History</h4>
                <div className="h-48">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={portfolioHistory}>
                      <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                      <XAxis dataKey="date" tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 10 }} />
                      <YAxis tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 10 }} tickFormatter={(v) => `$${(v/1000)}K`} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: 'hsl(var(--card))',
                          border: '1px solid hsl(var(--border))',
                          borderRadius: '8px',
                        }}
                        formatter={(value: number) => [formatValue(value), 'Value']}
                      />
                      <Line
                        type="monotone"
                        dataKey="value"
                        stroke="hsl(var(--primary))"
                        strokeWidth={2}
                        dot={{ fill: 'hsl(var(--primary))', strokeWidth: 0 }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </motion.div>
          </TabsContent>

          <TabsContent value="recommendations">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="bg-card/50 backdrop-blur-sm border border-border rounded-xl p-6"
            >
              <h3 className="font-medium mb-4">AI Recommendations</h3>
              <div className="space-y-3">
                {aiRecommendations.length === 0 && (
                  <div className="rounded-lg border border-border bg-muted/10 p-6 text-center text-sm text-muted-foreground">
                    No live recommendation engine is connected yet.
                  </div>
                )}
                {aiRecommendations.map((rec, index) => (
                  <div
                    key={index}
                    className={cn(
                      "p-4 rounded-lg border",
                      rec.priority === "high" ? "border-destructive/30 bg-destructive/5" :
                      rec.priority === "medium" ? "border-yellow-500/30 bg-yellow-500/5" :
                      "border-accent/30 bg-accent/5"
                    )}
                  >
                    <div className="flex items-start justify-between">
                      <div className="flex items-start gap-3">
                        <div className={cn(
                          "w-8 h-8 rounded-full flex items-center justify-center",
                          rec.priority === "high" ? "bg-destructive/20" :
                          rec.priority === "medium" ? "bg-yellow-500/20" :
                          "bg-accent/20"
                        )}>
                          {rec.type === "warning" ? (
                            <svg className="w-4 h-4 text-destructive" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                            </svg>
                          ) : rec.type === "rebalance" ? (
                            <svg className="w-4 h-4 text-yellow-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                            </svg>
                          ) : (
                            <svg className="w-4 h-4 text-accent" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
                            </svg>
                          )}
                        </div>
                        <div>
                          <div className="font-medium text-sm">{rec.title}</div>
                          <p className="text-xs text-muted-foreground mt-1">{rec.description}</p>
                        </div>
                      </div>
                      <span className={cn(
                        "text-[10px] px-2 py-1 rounded-full uppercase font-medium",
                        rec.priority === "high" ? "bg-destructive/20 text-destructive" :
                        rec.priority === "medium" ? "bg-yellow-500/20 text-yellow-500" :
                        "bg-accent/20 text-accent"
                      )}>
                        {rec.priority}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </motion.div>
          </TabsContent>

          <TabsContent value="whales">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="bg-card/50 backdrop-blur-sm border border-border rounded-xl p-6"
            >
              <h3 className="font-medium mb-4">Smart Money Overlap</h3>
              <p className="text-sm text-muted-foreground mb-4">
                Whales holding the same assets as your portfolio
              </p>
              <div className="space-y-3">
                {whaleOverlaps.length === 0 && (
                  <div className="rounded-lg border border-border bg-muted/10 p-6 text-center text-sm text-muted-foreground">
                    No indexed whale overlap found for the connected wallet.
                  </div>
                )}
                {whaleOverlaps.map((overlap, index) => (
                  <div
                    key={index}
                    className="flex items-center justify-between p-4 rounded-lg bg-muted/10 border border-border"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-lg bg-primary/20 flex items-center justify-center text-primary font-bold">
                        W
                      </div>
                      <div>
                        <div className="font-mono text-sm">{overlap.address}</div>
                        <div className="text-xs text-muted-foreground">
                          Holding <span className="text-primary font-medium">{overlap.holding}</span>
                        </div>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className={cn(
                        "text-sm font-medium capitalize",
                        overlap.action === "accumulating" ? "text-accent" : "text-muted-foreground"
                      )}>
                        {overlap.action}
                      </div>
                      <div className="text-xs text-muted-foreground">{overlap.confidence}% confidence</div>
                    </div>
                  </div>
                ))}
              </div>
            </motion.div>
          </TabsContent>
        </Tabs>
      </div>
    </AppShell>
  )
}

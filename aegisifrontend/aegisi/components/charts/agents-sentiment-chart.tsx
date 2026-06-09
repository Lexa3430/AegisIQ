"use client"

import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from "recharts"

export interface SentimentPoint {
  day: string
  bullish: number
  bearish: number
  neutral: number
}

export function AgentsSentimentChart({ data }: { data: SentimentPoint[] }) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <LineChart data={data}>
        <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
        <XAxis dataKey="day" stroke="#64748B" fontSize={10} />
        <YAxis stroke="#64748B" fontSize={10} allowDecimals={false} />
        <Tooltip
          contentStyle={{
            backgroundColor: "hsl(var(--card))",
            border: "1px solid hsl(var(--border))",
            borderRadius: "8px",
            fontSize: "12px",
          }}
        />
        <Line type="monotone" dataKey="bullish" stroke="#38BDF8" strokeWidth={2} dot={false} name="Bullish" />
        <Line type="monotone" dataKey="bearish" stroke="#F87171" strokeWidth={2} dot={false} name="Bearish" />
        <Line type="monotone" dataKey="neutral" stroke="#94A3B8" strokeWidth={2} dot={false} name="Neutral" />
      </LineChart>
    </ResponsiveContainer>
  )
}

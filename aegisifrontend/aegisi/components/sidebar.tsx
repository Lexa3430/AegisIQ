"use client"

import { motion } from "framer-motion"
import { useState } from "react"
import { Logo } from "./logo"
import { Button } from "@/components/ui/button"

interface NavItem {
  label: string
  icon: string
  href: string
  active?: boolean
}

const navItems: NavItem[] = [
  { label: "Dashboard", icon: "◉", href: "#", active: true },
  { label: "Whale Radar", icon: "🐋", href: "#" },
  { label: "Flow Intelligence", icon: "◎", href: "#" },
  { label: "Agent Arena", icon: "🤖", href: "#" },
  { label: "Alerts", icon: "⚡", href: "#" },
  { label: "AI Consensus", icon: "◈", href: "#" },
]

interface SidebarProps {
  onNavigate?: (item: string) => void
  activeItem?: string
}

export function Sidebar({ onNavigate, activeItem = "Dashboard" }: SidebarProps) {
  const [hoveredItem, setHoveredItem] = useState<string | null>(null)

  return (
    <motion.aside
      initial={{ x: -100, opacity: 0 }}
      animate={{ x: 0, opacity: 1 }}
      transition={{ duration: 0.5 }}
      className="fixed left-0 top-0 h-full w-64 bg-sidebar border-r border-sidebar-border flex flex-col z-40"
    >
      {/* Logo */}
      <div className="p-4 border-b border-sidebar-border">
        <Logo />
      </div>

      {/* Navigation */}
      <nav className="flex-1 p-4">
        <ul className="space-y-1">
          {navItems.map((item, index) => {
            const isActive = item.label === activeItem
            const isHovered = item.label === hoveredItem

            return (
              <motion.li
                key={item.label}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.1 * index }}
              >
                <button
                  onClick={() => onNavigate?.(item.label)}
                  onMouseEnter={() => setHoveredItem(item.label)}
                  onMouseLeave={() => setHoveredItem(null)}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all relative ${
                    isActive 
                      ? "bg-sidebar-primary/10 text-sidebar-primary" 
                      : "text-sidebar-foreground/70 hover:text-sidebar-foreground hover:bg-sidebar-accent"
                  }`}
                >
                  {/* Active indicator */}
                  {isActive && (
                    <motion.div
                      layoutId="activeIndicator"
                      className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-6 bg-sidebar-primary rounded-r"
                    />
                  )}

                  {/* Hover glow */}
                  {(isActive || isHovered) && (
                    <motion.div
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      className="absolute inset-0 rounded-lg bg-sidebar-primary/5"
                    />
                  )}

                  <span className="relative z-10 text-base">{item.icon}</span>
                  <span className="relative z-10">{item.label}</span>

                  {/* Active pulse */}
                  {isActive && (
                    <motion.div
                      className="absolute right-3 w-2 h-2 rounded-full bg-sidebar-primary"
                      animate={{ scale: [1, 1.2, 1], opacity: [1, 0.5, 1] }}
                      transition={{ duration: 2, repeat: Infinity }}
                    />
                  )}
                </button>
              </motion.li>
            )
          })}
        </ul>
      </nav>

      {/* Footer */}
      <div className="p-4 border-t border-sidebar-border">
        <div className="p-3 rounded-lg bg-sidebar-accent/50 border border-sidebar-border">
          <div className="flex items-center gap-2 mb-2">
            <motion.div
              className="w-2 h-2 rounded-full bg-accent"
              animate={{ scale: [1, 1.3, 1] }}
              transition={{ duration: 1, repeat: Infinity }}
            />
            <span className="text-xs font-mono text-sidebar-foreground/70">System Status</span>
          </div>
          <p className="text-xs text-sidebar-foreground/50">All agents operational</p>
          <p className="text-xs text-accent font-medium">12 active signals</p>
        </div>

        <Button 
          variant="outline" 
          size="sm" 
          className="w-full mt-3 border-sidebar-border text-sidebar-foreground/70 hover:text-sidebar-foreground"
        >
          <span className="mr-2">⚙</span>
          Settings
        </Button>
      </div>
    </motion.aside>
  )
}

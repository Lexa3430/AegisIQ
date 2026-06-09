"use client"

import { AppSidebar } from "@/components/layout/app-sidebar"
import { AppNavbar } from "@/components/layout/app-navbar"
import { BottomTicker } from "@/components/layout/bottom-ticker"
import { useAegisStore } from "@/lib/store"
import { BackendSync } from "@/components/backend-sync"
import { motion, AnimatePresence } from "framer-motion"

export function AppShell({ children }: { children: React.ReactNode }) {
  const sidebarOpen = useAegisStore((state) => state.sidebarOpen)
  const setSidebarOpen = useAegisStore((state) => state.setSidebarOpen)

  return (
    <div className="min-h-screen bg-background">
      <BackendSync />
      {/* Mobile overlay */}
      <AnimatePresence>
        {sidebarOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/50 z-30 lg:hidden"
            onClick={() => setSidebarOpen(false)}
          />
        )}
      </AnimatePresence>

      {/* Sidebar */}
      <div className={`
        fixed inset-y-0 left-0 z-40 transform transition-transform duration-300 lg:translate-x-0
        ${sidebarOpen ? "translate-x-0" : "-translate-x-full"}
      `}>
        <AppSidebar />
      </div>

      {/* Navbar */}
      <AppNavbar />

      {/* Main Content */}
      <main className="lg:ml-64 pt-16 pb-12 min-h-screen">
        {children}
      </main>

      {/* Bottom Ticker */}
      <BottomTicker />
    </div>
  )
}

"use client"

import Link from "next/link"
import Image from "next/image"
import { usePathname } from "next/navigation"
import { Activity, History, LayoutDashboard, Megaphone, Settings, Users, Workflow } from "lucide-react"
import { WebBridgeStatusBadge } from "@/components/common"
import { cn } from "@/lib"
import { ROUTES } from "@/constants"

const NAV = [
  { href: ROUTES.HOME, label: "Dashboard", icon: LayoutDashboard, match: (p: string) => p === ROUTES.HOME },
  { href: ROUTES.PROFILES, label: "Profiles", icon: Users, match: (p: string) => p.startsWith(ROUTES.PROFILES) },
  { href: ROUTES.BRAND, label: "Brand", icon: Megaphone, match: (p: string) => p.startsWith(ROUTES.BRAND) },
  { href: ROUTES.ACTIVITY, label: "Activity", icon: Activity, match: (p: string) => p === ROUTES.ACTIVITY },
  { href: ROUTES.JOBS, label: "Jobs", icon: History, match: (p: string) => p === ROUTES.JOBS },
  { href: ROUTES.N8N, label: "n8n", icon: Workflow, match: (p: string) => p === ROUTES.N8N },
  { href: ROUTES.SETTINGS, label: "Settings", icon: Settings, match: (p: string) => p === ROUTES.SETTINGS },
]

export const AppHeader = () => {
  const pathname = usePathname()

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/90 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-3 px-4">
        <Link href={ROUTES.HOME} className="flex shrink-0 items-center gap-2.5">
          <Image src="/mirza-logo.svg" alt="Mirza" width={28} height={28} />
          <span className="text-sm font-medium tracking-tight">Mirza</span>
        </Link>
        <WebBridgeStatusBadge />
        <nav className="flex items-center gap-1 overflow-x-auto">
          {NAV.map((item) => {
            const active = item.match(pathname)
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex shrink-0 items-center gap-1.5 rounded-full px-3 py-2 text-sm font-medium tracking-tight transition-colors",
                  active
                    ? "bg-surface-2 text-foreground"
                    : "text-muted-foreground hover:bg-surface-1 hover:text-foreground"
                )}
              >
                <item.icon className="size-4" />
                <span className="hidden lg:inline">{item.label}</span>
              </Link>
            )
          })}
        </nav>
      </div>
    </header>
  )
}

"use client"

import { useWebBridgeStatus } from "@/hooks"
import { cn } from "@/lib"

export const WebBridgeStatusBadge = () => {
  const { data } = useWebBridgeStatus()

  if (!data) return null

  const items = [
    {
      label: "Bridge",
      ok: data.running,
      detail: data.running ? "running" : "down",
    },
    {
      label: "Ext",
      ok: data.extension_connected,
      detail: data.extension_connected ? "connected" : "offline",
    },
    {
      label: "IG",
      ok: data.instagram_logged_in === true,
      warn: data.instagram_logged_in === null,
      detail:
        data.instagram_logged_in === true
          ? "logged in"
          : data.instagram_logged_in === false
            ? "logged out"
            : "unknown",
    },
  ]

  return (
    <div className="hidden items-center gap-1.5 md:flex">
      {items.map((item) => (
        <span
          key={item.label}
          title={`${item.label}: ${item.detail}`}
          className={cn(
            "inline-flex items-center gap-1 rounded-full px-2 py-1 text-[11px] font-medium",
            item.ok && "bg-emerald-500/15 text-emerald-400",
            !item.ok && !item.warn && "bg-red-500/15 text-red-400",
            item.warn && "bg-amber-500/15 text-amber-400"
          )}
        >
          <span
            className={cn(
              "size-1.5 rounded-full",
              item.ok && "bg-emerald-400",
              !item.ok && !item.warn && "bg-red-400",
              item.warn && "bg-amber-400"
            )}
          />
          {item.label}
        </span>
      ))}
    </div>
  )
}

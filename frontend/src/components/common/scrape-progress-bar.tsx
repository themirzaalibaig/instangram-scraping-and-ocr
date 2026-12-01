"use client"

import { Loader2, Square } from "lucide-react"
import { Button } from "@/components/ui"
import { useCancelScrape, useScraperStatus } from "@/hooks"
import { cn } from "@/lib"

export const ScrapeProgressBar = ({ className }: { className?: string }) => {
  const { data: status } = useScraperStatus()
  const cancelScrape = useCancelScrape()

  if (!status?.scraping_in_progress) return null

  const current = status.current_post ?? 0
  const total = status.total_posts ?? 0
  const pct = total > 0 ? Math.round((current / total) * 100) : 0
  const phase = status.phase ?? "running"
  const profile = status.current_profile

  const label =
    phase === "screenshotting" && total > 0
      ? `Post ${current}/${total} — screenshotting @${profile}`
      : phase === "discovering"
        ? `Discovering posts — @${profile}`
        : profile
          ? `Scraping @${profile}`
          : "Scrape in progress"

  return (
    <div className={cn("border-b border-border bg-surface-1 px-4 py-3", className)}>
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4">
        <div className="min-w-0 flex-1">
          <div className="mb-2 flex items-center gap-2 text-sm font-medium tracking-tight">
            <Loader2 className="size-4 shrink-0 animate-spin text-accent-blue" />
            <span className="truncate">{label}</span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-canvas">
            <div
              className="h-full rounded-full bg-accent-blue transition-all duration-300"
              style={{ width: `${phase === "screenshotting" && total > 0 ? pct : 8}%` }}
            />
          </div>
        </div>
        <Button
          variant="secondary"
          size="sm"
          className="shrink-0 rounded-full"
          onClick={() => cancelScrape.mutate()}
          disabled={cancelScrape.isPending || status.cancel_requested}
        >
          <Square className="size-3.5" />
          {status.cancel_requested ? "Cancelling…" : "Cancel"}
        </Button>
      </div>
    </div>
  )
}

"use client"

import { useMemo } from "react"
import { Loader2 } from "lucide-react"
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, ScrollArea } from "@/components/ui"
import { CopyButton, PageShell } from "@/components/common"
import { useLogs, useScraperStatus } from "@/hooks"

export const ActivityView = () => {
  const { data: status } = useScraperStatus()
  const { data: logs } = useLogs()

  const allLogs = useMemo(() => (logs ?? []).join("\n"), [logs])

  return (
    <PageShell title="Activity" description="Live scraper logs and status from the Mirza backend.">
      <Card className="framer-card-flat">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base font-medium tracking-tight">
            Status
            {status?.scraping_in_progress && (
              <Loader2 className="size-4 animate-spin text-accent-blue" />
            )}
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center gap-3">
          <Badge
            variant={status?.scraping_in_progress ? "default" : "outline"}
            className="rounded-full"
          >
            {status?.scraping_in_progress ? "Running" : "Idle"}
          </Badge>
          {status?.current_profile && (
            <span className="text-sm text-muted-foreground">
              Current: <span className="text-foreground">@{status.current_profile}</span>
            </span>
          )}
        </CardContent>
      </Card>

      <Card className="framer-card-flat">
        <CardHeader className="flex flex-row items-center justify-between space-y-0">
          <CardTitle className="text-base font-medium tracking-tight">Logs</CardTitle>
          <div className="flex gap-2">
            <CopyButton value={allLogs} label="Copy all" disabled={!allLogs} variant="secondary" />
            <Button
              variant="secondary"
              size="sm"
              className="rounded-full"
              onClick={() => {
                const el = document.getElementById("log-scroll")
                if (el) el.scrollTop = el.scrollHeight
              }}
            >
              Scroll to bottom
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <ScrollArea
            id="log-scroll"
            className="h-[520px] rounded-[10px] border border-border bg-canvas"
          >
            <div className="p-3 font-mono text-xs">
              {(logs ?? []).map((line, i) => (
                <div
                  key={i}
                  className="group flex items-start gap-2 border-b border-border/30 py-1.5 hover:bg-surface-1/50"
                >
                  <span className="min-w-0 flex-1 break-all text-muted-foreground">{line}</span>
                  <CopyButton
                    value={line}
                    label=""
                    size="icon"
                    variant="ghost"
                    className="size-7 shrink-0 opacity-0 transition-opacity group-hover:opacity-100"
                  />
                </div>
              ))}
              {(!logs || logs.length === 0) && (
                <p className="py-12 text-center text-muted-foreground">No logs yet.</p>
              )}
            </div>
          </ScrollArea>
        </CardContent>
      </Card>
    </PageShell>
  )
}

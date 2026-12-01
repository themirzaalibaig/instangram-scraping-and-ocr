"use client"

import Link from "next/link"
import { Loader2, Play, Users } from "lucide-react"
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Skeleton,
} from "@/components/ui"
import { GradientSpotlight, PageShell } from "@/components/common"
import { ROUTES } from "@/constants"
import { useProfiles, useScraperStatus, useTriggerScrape } from "@/hooks"

const statusVariant = (status: string) => {
  switch (status) {
    case "completed":
      return "default" as const
    case "failed":
      return "destructive" as const
    case "scraping":
    case "screenshotting":
      return "secondary" as const
    default:
      return "outline" as const
  }
}

export const DashboardView = () => {
  const { data: profiles, isLoading } = useProfiles()
  const { data: status } = useScraperStatus()
  const scrapeAll = useTriggerScrape()

  const completed = profiles?.filter((p) => p.status === "completed").length ?? 0
  const pending = profiles?.filter((p) => p.status === "pending").length ?? 0

  return (
    <PageShell
      title="Dashboard"
      description="Instagram scraping overview — profiles, screenshots, and OCR at a glance."
      action={
        <Button
          className="framer-pill-primary"
          onClick={() => scrapeAll.mutate(undefined)}
          disabled={scrapeAll.isPending || status?.scraping_in_progress}
        >
          {status?.scraping_in_progress ? (
            <Loader2 className="size-4 animate-spin" />
          ) : (
            <Play className="size-4" />
          )}
          Scrape all
        </Button>
      }
    >
      <div className="grid gap-4 md:grid-cols-3">
        <GradientSpotlight variant="violet">
          <p className="text-sm text-white/70">Tracked accounts</p>
          <p className="mt-1 text-4xl font-medium tracking-tight">{profiles?.length ?? 0}</p>
        </GradientSpotlight>
        <Card className="framer-card-flat">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Completed</CardTitle>
          </CardHeader>
          <CardContent className="text-3xl font-medium tracking-tight">{completed}</CardContent>
        </Card>
        <Card className="framer-card-flat">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Pending</CardTitle>
          </CardHeader>
          <CardContent className="text-3xl font-medium tracking-tight">{pending}</CardContent>
        </Card>
      </div>

      {status?.scraping_in_progress && (
        <Card className="framer-card border-accent-blue/30">
          <CardContent className="flex items-center gap-3 py-4">
            <Loader2 className="size-5 animate-spin text-accent-blue" />
            <span className="text-[15px] tracking-tight">
              Scraping <strong>@{status.current_profile}</strong>...
            </span>
          </CardContent>
        </Card>
      )}

      <div>
        <h2 className="framer-headline mb-4 text-xl font-semibold">Profiles</h2>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {isLoading &&
            Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="h-36 rounded-xl" />
            ))}
          {profiles?.map((profile) => (
            <Link key={profile.username} href={ROUTES.PROFILE_DETAIL(profile.username)}>
              <Card className="framer-card-flat transition-all duration-200 hover:border-accent-blue/30 hover:bg-surface-2">
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <CardTitle className="flex items-center gap-2 text-base font-medium tracking-tight">
                      <Users className="size-4 text-muted-foreground" />
                      @{profile.username}
                    </CardTitle>
                    <Badge variant={statusVariant(profile.status)} className="rounded-full text-[11px]">
                      {profile.status}
                    </Badge>
                  </div>
                  <CardDescription>{profile.full_name || "No name"}</CardDescription>
                </CardHeader>
                <CardContent className="text-sm text-muted-foreground">
                  {profile.posts_count} posts · {profile.followers_count} followers
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      </div>
    </PageShell>
  )
}

"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import { Download, Loader2, Play, RefreshCw, Sparkles } from "lucide-react"
import {
  Badge,
  Button,
  Card,
  CardContent,
  Input,
  Skeleton,
} from "@/components/ui"
import { ENV, mediaUrl } from "@/config/env-config"
import { ROUTES } from "@/constants"
import {
  useDebouncedValue,
  useAiCoverage,
  usePosts,
  useProfiles,
  useRetryBlanks,
  useScraperStatus,
  useTriggerScrape,
} from "@/hooks"
import type { Post } from "@/types"
import { PostDetailDialog } from "./post-detail-dialog"

type ProfileDetailViewProps = {
  username: string
}

const formatDate = (iso: string | null) => {
  if (!iso) return "—"
  try {
    return new Date(iso).toLocaleString()
  } catch {
    return iso
  }
}

export const ProfileDetailView = ({ username }: ProfileDetailViewProps) => {
  const [query, setQuery] = useState("")
  const [typeFilter, setTypeFilter] = useState("")
  const [statusFilter, setStatusFilter] = useState("")
  const [selectedPost, setSelectedPost] = useState<Post | null>(null)
  const [dialogOpen, setDialogOpen] = useState(false)

  const debouncedQuery = useDebouncedValue(query, 300)
  const { data: profiles } = useProfiles()
  const profile = profiles?.find((p) => p.username === username)
  const { data: posts, isLoading } = usePosts({
    username,
    type: typeFilter || undefined,
    status: statusFilter || undefined,
    q: debouncedQuery || undefined,
    limit: 200,
  })
  const { data: status } = useScraperStatus()
  const { data: aiCoverage } = useAiCoverage(username)
  const triggerScrape = useTriggerScrape()
  const retryBlanks = useRetryBlanks()

  const aiByShortcode = useMemo(
    () => aiCoverage?.shortcodes ?? {},
    [aiCoverage?.shortcodes]
  )

  const stats = {
    total: posts?.length ?? 0,
    withScreenshot: posts?.filter((p) => p.screenshot_status === "completed").length ?? 0,
    withAi: Object.keys(aiByShortcode).length,
    failed: posts?.filter((p) => p.screenshot_status === "failed").length ?? 0,
    pending: posts?.filter((p) => p.screenshot_status === "pending").length ?? 0,
    reels: posts?.filter((p) => p.type === "reel").length ?? 0,
  }

  const screenshotUrl = (path: string | null) => (path ? mediaUrl(path) : null)

  const openPost = (post: Post) => {
    setSelectedPost(post)
    setDialogOpen(true)
  }

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-10">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Button variant="secondary" size="sm" className="rounded-full" asChild>
            <Link href={ROUTES.PROFILES}>Back</Link>
          </Button>
          <div>
            <h1 className="framer-display text-2xl font-medium tracking-tight md:text-3xl">
              @{username}
            </h1>
            <p className="text-sm text-muted-foreground">{profile?.full_name}</p>
          </div>
          {profile && (
            <Badge variant="outline" className="rounded-full text-[11px]">
              {profile.status}
            </Badge>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" size="sm" className="rounded-full" asChild>
            <a href={`${ENV.API_URL}/api/posts/export?username=${username}&format=json`} download>
              <Download className="size-4" /> JSON
            </a>
          </Button>
          <Button variant="secondary" size="sm" className="rounded-full" asChild>
            <a href={`${ENV.API_URL}/api/posts/export?username=${username}&format=csv`} download>
              <Download className="size-4" /> CSV
            </a>
          </Button>
          <Button
            variant="secondary"
            size="sm"
            className="rounded-full"
            onClick={() => retryBlanks.mutate(username)}
            disabled={retryBlanks.isPending}
          >
            <RefreshCw className="size-4" /> Re-screenshot blanks
          </Button>
          <Button
            className="framer-pill-primary"
            onClick={() => triggerScrape.mutate(username)}
            disabled={status?.scraping_in_progress || triggerScrape.isPending}
          >
            {status?.current_profile === username ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <Play className="size-4" />
            )}
            Scrape profile
          </Button>
        </div>
      </div>

      {profile && (
        <Card className="framer-card-flat">
          <CardContent className="grid gap-4 py-5 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <p className="text-xs uppercase tracking-widest text-muted-foreground">Bio</p>
              <p className="mt-1 text-sm leading-relaxed">{profile.bio || "—"}</p>
            </div>
            <div>
              <p className="text-xs uppercase tracking-widest text-muted-foreground">Followers</p>
              <p className="mt-1 text-sm">{profile.followers_count || "—"}</p>
            </div>
            <div>
              <p className="text-xs uppercase tracking-widest text-muted-foreground">Website</p>
              <p className="mt-1 truncate text-sm text-accent-blue">
                {profile.website ? (
                  <a href={profile.website} target="_blank" rel="noopener noreferrer">
                    {profile.website}
                  </a>
                ) : (
                  "—"
                )}
              </p>
            </div>
            <div>
              <p className="text-xs uppercase tracking-widest text-muted-foreground">Last scraped</p>
              <p className="mt-1 text-sm">{formatDate(profile.last_scraped_at)}</p>
            </div>
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-2 gap-3 md:grid-cols-6">
        {[
          { label: "Total", value: stats.total },
          { label: "Screenshots", value: stats.withScreenshot },
          { label: "AI outputs", value: stats.withAi },
          { label: "Failed", value: stats.failed },
          { label: "Pending", value: stats.pending },
          { label: "Reels", value: stats.reels },
        ].map((s) => (
          <Card key={s.label} className="framer-card-flat">
            <CardContent className="py-4">
              <p className="text-2xl font-medium tracking-tight">{s.value}</p>
              <p className="text-xs text-muted-foreground">{s.label}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="flex flex-wrap gap-2">
        <Input
          placeholder="Search caption or OCR text..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="framer-input max-w-sm"
        />
        {(["", "post", "reel"] as const).map((t) => (
          <Button
            key={t || "all-type"}
            variant={typeFilter === t ? "default" : "secondary"}
            size="sm"
            className="rounded-full"
            onClick={() => setTypeFilter(t)}
          >
            {t === "" ? "All" : t === "post" ? "Posts" : "Reels"}
          </Button>
        ))}
        {(["", "completed", "failed", "pending"] as const).map((s) => (
          <Button
            key={s || "all-status"}
            variant={statusFilter === s ? "default" : "secondary"}
            size="sm"
            className="rounded-full"
            onClick={() => setStatusFilter(s)}
          >
            {s === "" ? "Any status" : s}
          </Button>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
        {isLoading &&
          Array.from({ length: 10 }).map((_, i) => (
            <Skeleton key={i} className="aspect-[9/16] rounded-[15px]" />
          ))}
        {posts?.map((post) => {
          const shot = screenshotUrl(post.screenshot_path)
          const hasShot = post.screenshot_status === "completed" && shot
          const aiEntry = aiByShortcode[post.shortcode]
          const hasAi = Boolean(aiEntry?.output_count)
          return (
            <button
              key={post.url}
              type="button"
              onClick={() => openPost(post)}
              className={`group cursor-pointer overflow-hidden rounded-[15px] border bg-card text-left transition-all duration-200 hover:bg-surface-2 ${
                hasAi
                  ? "border-violet-500/60 shadow-[0_0_0_1px_rgba(139,92,246,0.25)] hover:border-violet-400/80"
                  : "border-border hover:border-accent-blue/40"
              }`}
            >
              <div className="relative aspect-[9/16] bg-canvas">
                {hasShot ? (
                  <img src={shot} alt={post.shortcode} className="size-full object-contain" />
                ) : (
                  <div className="flex h-full flex-col items-center justify-center gap-1 text-center text-muted-foreground">
                    <span className="text-xs">
                      {post.screenshot_status === "failed" ? "Failed" : "No screenshot"}
                    </span>
                  </div>
                )}
                {hasAi ? (
                  <Badge className="absolute bottom-2 left-2 flex items-center gap-1 rounded-full border-violet-400/40 bg-violet-500/20 text-[10px] text-violet-100">
                    <Sparkles className="size-3" />
                    AI · {aiEntry.output_count}
                  </Badge>
                ) : null}
                <Badge
                  variant={post.screenshot_status === "failed" ? "destructive" : "secondary"}
                  className="absolute left-2 top-2 rounded-full text-[10px] uppercase"
                >
                  {post.screenshot_status}
                </Badge>
                <Badge
                  variant="secondary"
                  className="absolute right-2 top-2 rounded-full text-[10px] uppercase"
                >
                  {post.type}
                </Badge>
              </div>
              <div className="space-y-1 p-3">
                <p className="truncate font-mono text-xs text-muted-foreground">{post.shortcode}</p>
                <p className="line-clamp-2 text-xs leading-snug text-foreground/80">{post.caption}</p>
              </div>
            </button>
          )
        })}
      </div>

      {!isLoading && posts?.length === 0 && (
        <p className="py-12 text-center text-muted-foreground">
          No posts match your filters.
        </p>
      )}

      <PostDetailDialog
        post={selectedPost}
        username={username}
        open={dialogOpen}
        onOpenChange={setDialogOpen}
      />
    </div>
  )
}

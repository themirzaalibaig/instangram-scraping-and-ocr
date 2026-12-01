"use client"

import Image from "next/image"
import { useMemo, useState } from "react"
import { CalendarClock, ImageIcon, RefreshCw, Send, Sparkles, Upload } from "lucide-react"
import { toast } from "sonner"

import { CopyButton, PageShell } from "@/components/common"
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  ScrollArea,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui"
import { mediaUrl } from "@/config/env-config"
import {
  useBrandDailyRun,
  useBrandEnsureQueue,
  useBrandPosts,
  useBrandRefill,
  useBrandStats,
  useDispatchBrandPost,
  useGenerateBrandImage,
  useMarkBrandUploaded,
} from "@/hooks"
import type { BrandPost, BrandPostStatus } from "@/types"

const statusVariant = (status: BrandPostStatus) => {
  switch (status) {
    case "uploaded":
      return "secondary"
    case "failed":
      return "destructive"
    case "image_ready":
      return "default"
    default:
      return "outline"
  }
}

export const BrandView = () => {
  const { data: stats } = useBrandStats()
  const { data: posts, isLoading } = useBrandPosts()
  const generateImage = useGenerateBrandImage()
  const dispatchPost = useDispatchBrandPost()
  const markUploaded = useMarkBrandUploaded()
  const refill = useBrandRefill()
  const ensureQueue = useBrandEnsureQueue()
  const dailyRun = useBrandDailyRun()
  const [selectedId, setSelectedId] = useState<number | null>(null)

  const selected = useMemo(
    () => posts?.find((post) => post.id === selectedId) ?? posts?.[0] ?? null,
    [posts, selectedId]
  )

  const runAction = async (
    label: string,
    action: () => Promise<unknown>
  ) => {
    try {
      await action()
      toast.success(label)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : `${label} failed`)
    }
  }

  return (
    <PageShell
      title="Brand content"
      description="Daily quote posters via Flow → n8n social upload with upload dedup."
      action={
        <div className="flex flex-wrap gap-2">
          <Button
            variant="secondary"
            className="rounded-full"
            disabled={ensureQueue.isPending}
            onClick={() => runAction("Queue checked", () => ensureQueue.mutateAsync())}
          >
            <RefreshCw className="size-4" />
            Ensure queue
          </Button>
          <Button
            variant="secondary"
            className="rounded-full"
            disabled={refill.isPending}
            onClick={() => runAction("Posts generated", () => refill.mutateAsync(5))}
          >
            <Sparkles className="size-4" />
            Refill posts
          </Button>
          <Button
            className="framer-pill-primary"
            disabled={dailyRun.isPending}
            onClick={() => runAction("Daily pipeline started", () => dailyRun.mutateAsync())}
          >
            <CalendarClock className="size-4" />
            Run daily pipeline
          </Button>
        </div>
      }
    >
      <div className="grid gap-4 md:grid-cols-4">
        {[
          { label: "Pending", value: stats?.pending ?? 0 },
          { label: "Ready for n8n", value: stats?.image_ready ?? 0 },
          { label: "Uploaded", value: stats?.uploaded ?? 0 },
          { label: "Total", value: stats?.total ?? 0 },
        ].map((item) => (
          <Card key={item.label} className="framer-card-flat">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                {item.label}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-3xl font-semibold tracking-tight">{item.value}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <Card className="framer-card-flat">
          <CardHeader>
            <CardTitle className="text-base">Post queue</CardTitle>
          </CardHeader>
          <CardContent>
            <ScrollArea className="h-[520px]">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>ID</TableHead>
                    <TableHead>Quote</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {isLoading ? (
                    <TableRow>
                      <TableCell colSpan={4}>Loading posts...</TableCell>
                    </TableRow>
                  ) : posts?.length ? (
                    posts.map((post) => (
                      <BrandPostRow
                        key={post.id}
                        post={post}
                        selected={selected?.id === post.id}
                        onSelect={() => setSelectedId(post.id)}
                        onGenerate={() =>
                          runAction(`Image generated for #${post.id}`, () =>
                            generateImage.mutateAsync(post.id)
                          )
                        }
                        onDispatch={() =>
                          runAction(`Dispatched #${post.id} to n8n`, () =>
                            dispatchPost.mutateAsync(post.id)
                          )
                        }
                        onMarkUploaded={() =>
                          runAction(`Marked #${post.id} uploaded`, () =>
                            markUploaded.mutateAsync({
                              postId: post.id,
                              platform: "instagram",
                            })
                          )
                        }
                        generating={generateImage.isPending}
                      />
                    ))
                  ) : (
                    <TableRow>
                      <TableCell colSpan={4}>No brand posts yet.</TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </ScrollArea>
          </CardContent>
        </Card>

        <Card className="framer-card-flat">
          <CardHeader>
            <CardTitle className="text-base">Selected post</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {selected ? (
              <>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant={statusVariant(selected.status)} className="rounded-full uppercase">
                    {selected.status}
                  </Badge>
                  {selected.category ? (
                    <Badge variant="outline" className="rounded-full">
                      {selected.category}
                    </Badge>
                  ) : null}
                </div>

                <p className="rounded-[10px] border border-border bg-canvas p-4 text-sm leading-relaxed">
                  {selected.quote}
                </p>

                {selected.image_path ? (
                  <div className="relative aspect-[4/5] overflow-hidden rounded-[10px] bg-surface-2">
                    <Image
                      src={mediaUrl(selected.image_path)}
                      alt={`Brand post ${selected.id}`}
                      fill
                      className="object-contain"
                      unoptimized
                    />
                  </div>
                ) : (
                  <div className="flex aspect-[4/5] items-center justify-center rounded-[10px] border border-dashed border-border text-sm text-muted-foreground">
                    <ImageIcon className="mr-2 size-4" />
                    No generated image yet
                  </div>
                )}

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <p className="text-xs uppercase tracking-widest text-muted-foreground">
                      Flow prompt
                    </p>
                    <CopyButton
                      value={selected.flow_prompt ?? ""}
                      label="Copy"
                      size="xs"
                      variant="secondary"
                    />
                  </div>
                  <pre className="framer-code max-h-40 overflow-auto whitespace-pre-wrap text-xs">
                    {selected.flow_prompt || "Prompt not built yet"}
                  </pre>
                </div>

                <div className="space-y-2">
                  <p className="text-xs uppercase tracking-widest text-muted-foreground">Caption</p>
                  <pre className="framer-code max-h-32 overflow-auto whitespace-pre-wrap text-xs">
                    {selected.caption?.text || "No caption"}
                  </pre>
                </div>

                {selected.error ? (
                  <p className="text-sm text-destructive">{selected.error}</p>
                ) : null}

                {selected.uploaded_at ? (
                  <p className="text-xs text-muted-foreground">
                    Uploaded {selected.uploaded_at}
                    {selected.platform_post_id ? ` · ${selected.platform_post_id}` : ""}
                  </p>
                ) : null}
              </>
            ) : (
              <p className="text-sm text-muted-foreground">Select a post from the queue.</p>
            )}
          </CardContent>
        </Card>
      </div>
    </PageShell>
  )
}

type BrandPostRowProps = {
  post: BrandPost
  selected: boolean
  onSelect: () => void
  onGenerate: () => void
  onDispatch: () => void
  onMarkUploaded: () => void
  generating: boolean
}

const BrandPostRow = ({
  post,
  selected,
  onSelect,
  onGenerate,
  onDispatch,
  onMarkUploaded,
  generating,
}: BrandPostRowProps) => (
  <TableRow className={selected ? "bg-surface-2/40" : undefined} onClick={onSelect}>
    <TableCell className="font-mono text-xs">{post.id}</TableCell>
    <TableCell className="max-w-[280px] truncate text-sm">{post.quote}</TableCell>
    <TableCell>
      <Badge variant={statusVariant(post.status)} className="rounded-full text-[10px] uppercase">
        {post.status}
      </Badge>
    </TableCell>
    <TableCell className="text-right">
      <div className="flex justify-end gap-1">
        {post.status === "pending" || post.status === "failed" ? (
          <Button
            size="xs"
            variant="secondary"
            className="rounded-full"
            disabled={generating}
            onClick={(e) => {
              e.stopPropagation()
              onGenerate()
            }}
          >
            <Sparkles className="size-3" />
          </Button>
        ) : null}
        {post.status === "image_ready" ? (
          <Button
            size="xs"
            variant="secondary"
            className="rounded-full"
            onClick={(e) => {
              e.stopPropagation()
              onDispatch()
            }}
          >
            <Send className="size-3" />
          </Button>
        ) : null}
        {post.status === "dispatched" ? (
          <Button
            size="xs"
            variant="secondary"
            className="rounded-full"
            onClick={(e) => {
              e.stopPropagation()
              onMarkUploaded()
            }}
          >
            <Upload className="size-3" />
          </Button>
        ) : null}
      </div>
    </TableCell>
  </TableRow>
)

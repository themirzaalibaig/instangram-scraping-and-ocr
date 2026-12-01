"use client"

import Image from "next/image"
import Link from "next/link"
import { useMemo, useState } from "react"
import { ExternalLink, Film, ImageIcon, Sparkles, Workflow } from "lucide-react"
import {
  Badge,
  Button,
  Dialog,
  DialogContent,
  ScrollArea,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui"
import { CodeBlock, CopyButton } from "@/components/common"
import { mediaUrl } from "@/config/env-config"
import { ROUTES } from "@/constants"
import {
  useAiJobs,
  useAiModelCapabilities,
  useGenerateImage,
  useGeneratePrompt,
  useN8nPostConfig,
} from "@/hooks"
import type { AiJob, Post } from "@/types"
import {
  AiDiagnosticsPanel,
  resolvePromptDiagnostics,
} from "./ai-diagnostics-panel"

const aiOutputPaths = (job: AiJob | undefined): string[] => {
  if (!job) return []
  if (job.output_paths) {
    try {
      const parsed = JSON.parse(job.output_paths) as unknown
      if (Array.isArray(parsed)) {
        return parsed.filter((p): p is string => typeof p === "string" && p.length > 0)
      }
    } catch {
      /* fall through */
    }
  }
  return []
}

type PostDetailDialogProps = {
  post: Post | null
  username: string
  open: boolean
  onOpenChange: (open: boolean) => void
}

export const PostDetailDialog = ({ post, username, open, onOpenChange }: PostDetailDialogProps) => {
  const { data: n8nConfig, isLoading: n8nLoading } = useN8nPostConfig(
    open && post ? post.shortcode : null
  )
  const { data: aiJobs } = useAiJobs(open && post ? post.shortcode : undefined)
  const { data: capabilities } = useAiModelCapabilities()
  const generatePrompt = useGeneratePrompt()
  const generateImage = useGenerateImage()
  const [activePlan, setActivePlan] = useState<{
    image_prompt: string
    negative?: string
    attach: string[]
    overlay_logo: boolean
    overlay_position: string
  } | null>(null)

  const latestPromptJob = useMemo(
    () => aiJobs?.find((job) => job.job_type === "prompt"),
    [aiJobs]
  )
  const latestImageJob = useMemo(
    () => aiJobs?.find((job) => job.job_type === "image"),
    [aiJobs]
  )

  const imageOutputs = useMemo(() => {
    const fromJob = aiOutputPaths(latestImageJob)
    if (fromJob.length > 0) return fromJob
    return generateImage.data?.output_paths ?? []
  }, [latestImageJob, generateImage.data?.output_paths])

  const promptText =
    activePlan?.image_prompt ??
    generatePrompt.data?.plan.image_prompt ??
    latestPromptJob?.prompt_used ??
    ""

  const promptDiagnostics = useMemo(
    () =>
      resolvePromptDiagnostics({
        diagnostics: generatePrompt.data?.diagnostics,
        diagnosticsJson: latestPromptJob?.diagnostics_json,
        warning: generatePrompt.data?.warning,
        error: latestPromptJob?.error,
      }),
    [
      generatePrompt.data?.diagnostics,
      generatePrompt.data?.warning,
      latestPromptJob?.diagnostics_json,
      latestPromptJob?.error,
    ]
  )

  const canGeneratePrompt =
    post?.screenshot_status === "completed" && Boolean(post?.screenshot_path)

  const imageCaps = capabilities?.image as
    | {
        enabled?: boolean
        supportsGeneration?: boolean
        configured?: boolean
        supportsReferences?: boolean
        model?: string
        provider?: string
      }
    | undefined

  const canGenerateImage =
    canGeneratePrompt &&
    Boolean(imageCaps?.enabled) &&
    Boolean(imageCaps?.supportsGeneration) &&
    Boolean(imageCaps?.configured)

  const handleGeneratePrompt = () => {
    if (!post) return
    generatePrompt.mutate(post.shortcode, {
      onSuccess: (data) => {
        setActivePlan(data.plan)
      },
    })
  }

  const handleGenerateImage = () => {
    if (!post) return
    const plan = activePlan ?? generatePrompt.data?.plan
    generateImage.mutate({ shortcode: post.shortcode, plan: plan ?? undefined })
  }

  if (!post) return null

  const screenshotUrl = post.screenshot_path ? mediaUrl(post.screenshot_path) : null

  const nodeJson = n8nConfig ? JSON.stringify(n8nConfig.node, null, 2) : ""
  const bodyJson = n8nConfig ? JSON.stringify(n8nConfig.body, null, 2) : ""

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton
        className="flex max-h-[92vh] max-w-6xl flex-col gap-0 overflow-hidden rounded-[20px] border-border bg-surface-1 p-0 sm:max-w-6xl"
      >
        <div className="flex items-center justify-between border-b border-border/80 px-6 py-5">
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <span className="text-lg font-semibold tracking-tight">@{username}</span>
              <span className="font-mono text-sm text-muted-foreground">#{post.shortcode}</span>
            </div>
            <div className="flex items-center gap-2">
              <Badge
                variant="secondary"
                className="gap-1 rounded-full px-2.5 py-0.5 text-[11px] uppercase"
              >
                {post.type === "reel" ? <Film className="size-3" /> : <ImageIcon className="size-3" />}
                {post.type}
              </Badge>
              <Badge variant="outline" className="rounded-full text-[11px]">
                {post.screenshot_status}
              </Badge>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button
              className="framer-pill-primary hidden sm:inline-flex"
              disabled={!canGeneratePrompt || generatePrompt.isPending}
              onClick={handleGeneratePrompt}
            >
              <Sparkles className="size-4" />
              {generatePrompt.isPending ? "Generating prompt..." : "Generate prompt"}
            </Button>
            <Button className="framer-pill-primary hidden sm:inline-flex" asChild>
              <a href={post.url} target="_blank" rel="noopener noreferrer">
                <ExternalLink className="size-4" />
                View original
              </a>
            </Button>
          </div>
        </div>

        <div className="grid flex-1 overflow-hidden lg:grid-cols-[1.1fr_1fr]">
          <div className="flex min-h-[280px] items-center justify-center border-b border-border/80 bg-canvas p-6 lg:border-b-0 lg:border-r">
            {screenshotUrl ? (
              <div className="relative h-[min(65vh,560px)] w-full overflow-hidden rounded-[15px] bg-surface-2">
                <Image
                  src={screenshotUrl}
                  alt={post.shortcode}
                  fill
                  className="object-contain"
                  unoptimized
                />
              </div>
            ) : (
              <div className="flex h-64 w-full flex-col items-center justify-center gap-3 rounded-[15px] border border-dashed border-border bg-surface-2 text-muted-foreground">
                <ImageIcon className="size-10 opacity-40" />
                <p className="text-sm">Screenshot not captured yet</p>
                <p className="text-xs">Re-run scrape for this profile</p>
              </div>
            )}
          </div>

          <ScrollArea className="h-[min(65vh,560px)]">
            <Tabs defaultValue="caption" className="p-6">
              <TabsList className="mb-5 h-auto w-full justify-start gap-1 rounded-full bg-canvas p-1">
                <TabsTrigger value="caption" className="rounded-full px-4 py-2 data-[state=active]:bg-surface-2">
                  Caption
                </TabsTrigger>
                <TabsTrigger value="ocr" className="rounded-full px-4 py-2 data-[state=active]:bg-surface-2">
                  OCR
                </TabsTrigger>
                <TabsTrigger value="ai" className="rounded-full px-4 py-2 data-[state=active]:bg-surface-2">
                  AI
                </TabsTrigger>
                <TabsTrigger value="n8n" className="rounded-full px-4 py-2 data-[state=active]:bg-surface-2">
                  n8n
                </TabsTrigger>
              </TabsList>

              <TabsContent value="caption" className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
                    Original caption
                  </h3>
                  <CopyButton value={post.caption ?? ""} label="Copy" size="xs" variant="secondary" />
                </div>
                <p className="rounded-[10px] border border-border bg-canvas p-4 text-[15px] leading-relaxed tracking-tight">
                  {post.caption || "No caption available"}
                </p>
              </TabsContent>

              <TabsContent value="ocr" className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
                    OCR transcribed text
                  </h3>
                  <CopyButton
                    value={post.ocr_text ?? ""}
                    label="Copy"
                    size="xs"
                    variant="secondary"
                    disabled={!post.ocr_text}
                  />
                </div>
                <pre className="framer-code max-h-64 overflow-auto whitespace-pre-wrap">
                  {post.ocr_text || "// OCR transcript not extracted yet"}
                </pre>
              </TabsContent>

              <TabsContent value="ai" className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
                    TanStack AI prompt
                  </h3>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      variant="secondary"
                      size="sm"
                      className="rounded-full"
                      disabled={!canGeneratePrompt || generatePrompt.isPending}
                      onClick={handleGeneratePrompt}
                    >
                      <Sparkles className="size-3.5" />
                      {generatePrompt.isPending ? "Generating..." : "Generate prompt"}
                    </Button>
                    {canGenerateImage ? (
                      <Button
                        variant="secondary"
                        size="sm"
                        className="rounded-full"
                        disabled={!promptText || generateImage.isPending}
                        onClick={handleGenerateImage}
                      >
                        <ImageIcon className="size-3.5" />
                        {generateImage.isPending ? "Generating..." : "Generate image"}
                      </Button>
                    ) : null}
                  </div>
                </div>

                {!canGeneratePrompt && (
                  <p className="text-sm text-muted-foreground">
                    Complete the screenshot first, then generate an image prompt with TanStack AI.
                  </p>
                )}

                {generatePrompt.isError && (
                  <p className="text-sm text-destructive">{generatePrompt.error.message}</p>
                )}

                {generateImage.isError && (
                  <p className="text-sm text-destructive">{generateImage.error.message}</p>
                )}

                {(promptDiagnostics.warning ||
                  promptDiagnostics.diagnostics?.prompt_source === "template_fallback") && (
                  <AiDiagnosticsPanel
                    diagnostics={promptDiagnostics.diagnostics}
                    warning={promptDiagnostics.warning}
                  />
                )}

                {!canGenerateImage && imageCaps && !imageCaps.enabled && (
                  <p className="text-sm text-muted-foreground">
                    Image generation is disabled in Settings. Enable it to generate images here, or
                    copy the prompt and create images manually.
                  </p>
                )}

                {!canGenerateImage && imageCaps?.enabled && !imageCaps.supportsGeneration && (
                  <p className="text-sm text-amber-600 dark:text-amber-400">
                    Model &quot;{imageCaps.model}&quot; is not supported for image generation on{" "}
                    {imageCaps.provider}. Update Settings to choose a supported model.
                  </p>
                )}

                {latestPromptJob || latestImageJob || promptText ? (
                  <div className="space-y-3 rounded-[10px] border border-border bg-canvas p-4">
                    {latestPromptJob ? (
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="outline" className="rounded-full text-[11px] uppercase">
                          prompt · {latestPromptJob.status}
                        </Badge>
                        {latestPromptJob.prompt_source ? (
                          <Badge variant="secondary" className="rounded-full text-[11px] uppercase">
                            {latestPromptJob.prompt_source}
                          </Badge>
                        ) : null}
                        {latestPromptJob.provider ? (
                          <span className="font-mono text-xs text-muted-foreground">
                            {latestPromptJob.provider}/{latestPromptJob.model}
                          </span>
                        ) : null}
                      </div>
                    ) : null}

                    {latestPromptJob?.error &&
                    latestPromptJob.status === "failed" &&
                    !promptDiagnostics.warning ? (
                      <p className="text-sm text-destructive">{latestPromptJob.error}</p>
                    ) : null}

                    {promptText ? (
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <p className="text-xs text-muted-foreground">Image prompt</p>
                          <CopyButton
                            value={promptText}
                            label="Copy prompt"
                            size="xs"
                            variant="secondary"
                          />
                        </div>
                        <pre className="framer-code max-h-48 overflow-auto whitespace-pre-wrap text-xs">
                          {promptText}
                        </pre>
                      </div>
                    ) : null}

                    {latestImageJob ? (
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="outline" className="rounded-full text-[11px] uppercase">
                          image · {latestImageJob.status}
                        </Badge>
                        {latestImageJob.error && latestImageJob.status === "failed" ? (
                          <p className="text-sm text-destructive">{latestImageJob.error}</p>
                        ) : null}
                      </div>
                    ) : null}

                    {imageOutputs.length > 0 ? (
                      <div className="space-y-2">
                        <p className="text-xs text-muted-foreground">
                          {imageOutputs.length} generated image{imageOutputs.length === 1 ? "" : "s"}
                        </p>
                        <div
                          className={
                            imageOutputs.length > 1
                              ? "grid grid-cols-2 gap-3"
                              : "grid grid-cols-1 gap-3"
                          }
                        >
                          {imageOutputs.map((path, index) => (
                            <div
                              key={path}
                              className="relative aspect-[9/16] max-h-80 overflow-hidden rounded-[10px] bg-surface-2"
                            >
                              <Image
                                src={mediaUrl(path)}
                                alt={`AI output ${index + 1}`}
                                fill
                                className="object-contain"
                                unoptimized
                              />
                            </div>
                          ))}
                        </div>
                      </div>
                    ) : null}
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground">
                    No AI jobs yet. Generate a prompt from your brand settings, then copy it for manual
                    image creation or use optional image generation.
                  </p>
                )}
              </TabsContent>

              <TabsContent value="n8n" className="space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
                    HTTP Request node
                  </h3>
                  <Button variant="secondary" size="sm" className="rounded-full" asChild>
                    <Link href={ROUTES.N8N}>
                      <Workflow className="size-3.5" />
                      Full guide
                    </Link>
                  </Button>
                </div>

                {n8nLoading ? (
                  <p className="text-sm text-muted-foreground">Loading n8n config...</p>
                ) : (
                  <>
                    <div>
                      <p className="mb-2 text-xs text-muted-foreground">Node JSON</p>
                      <CodeBlock value={nodeJson} label="Copy node" maxHeight="200px" />
                    </div>
                    <div>
                      <p className="mb-2 text-xs text-muted-foreground">Request body</p>
                      <CodeBlock value={bodyJson} label="Copy body" maxHeight="200px" />
                    </div>
                  </>
                )}
              </TabsContent>
            </Tabs>

            <div className="border-t border-border/80 px-6 py-4 sm:hidden">
              <div className="flex flex-col gap-2">
                <Button
                  className="framer-pill-primary w-full"
                  disabled={!canGeneratePrompt || generatePrompt.isPending}
                  onClick={handleGeneratePrompt}
                >
                  <Sparkles className="size-4" />
                  {generatePrompt.isPending ? "Generating prompt..." : "Generate prompt"}
                </Button>
                {canGenerateImage ? (
                  <Button
                    variant="secondary"
                    className="w-full rounded-full"
                    disabled={!promptText || generateImage.isPending}
                    onClick={handleGenerateImage}
                  >
                    <ImageIcon className="size-4" />
                    {generateImage.isPending ? "Generating image..." : "Generate image"}
                  </Button>
                ) : null}
                <Button className="framer-pill-primary w-full" asChild>
                  <a href={post.url} target="_blank" rel="noopener noreferrer">
                    <ExternalLink className="size-4" />
                    View original post
                  </a>
                </Button>
              </div>
            </div>
          </ScrollArea>
        </div>
      </DialogContent>
    </Dialog>
  )
}

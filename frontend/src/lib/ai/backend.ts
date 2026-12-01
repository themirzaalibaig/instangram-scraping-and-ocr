import type { AiSettings } from "@/lib/ai/types"
import { enabledMcpServers, mcpHeaders, parseMcpServers } from "@/lib/ai/mcp-config"

export const backendApiUrl = (): string =>
  process.env.API_URL ??
  process.env.NEXT_PUBLIC_API_URL ??
  "http://localhost:8000"

export async function fetchAiSettings(): Promise<AiSettings> {
  const res = await fetch(`${backendApiUrl()}/api/settings`, { cache: "no-store" })
  if (!res.ok) throw new Error(`Failed to load settings (${res.status})`)
  return res.json() as Promise<AiSettings>
}

export async function fetchPost(shortcode: string) {
  const res = await fetch(
    `${backendApiUrl()}/api/posts?shortcode=${encodeURIComponent(shortcode)}&limit=1`,
    { cache: "no-store" }
  )
  if (!res.ok) throw new Error(`Failed to load post (${res.status})`)
  const rows = (await res.json()) as Array<Record<string, unknown>>
  const post = rows[0]
  if (!post) throw new Error("Post not found")
  return post
}

export async function createAiJob(body: {
  shortcode: string
  job_type: "prompt" | "image"
  status?: string
  provider?: string
  model?: string
}) {
  const res = await fetch(`${backendApiUrl()}/api/ai/jobs`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  })
  if (!res.ok) throw new Error(`Failed to create AI job (${res.status})`)
  return res.json() as Promise<{ job: Record<string, unknown> }>
}

export async function updateAiJob(
  jobId: number,
  body: Record<string, unknown>
) {
  const res = await fetch(`${backendApiUrl()}/api/ai/jobs/${jobId}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  })
  if (!res.ok) throw new Error(`Failed to update AI job (${res.status})`)
  return res.json() as Promise<{ job: Record<string, unknown> }>
}

export async function saveAiOutputs(body: {
  job_id: number
  shortcode: string
  images: string[]
  overlay_logo?: boolean
  overlay_position?: string
}) {
  const res = await fetch(`${backendApiUrl()}/api/ai/outputs`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  })
  if (!res.ok) throw new Error(`Failed to save AI outputs (${res.status})`)
  return res.json()
}

export function absoluteMediaUrl(path: string | null | undefined): string | null {
  if (!path) return null
  if (path.startsWith("http://") || path.startsWith("https://")) return path
  const base = backendApiUrl().replace(/\/$/, "")
  return `${base}${path.startsWith("/") ? path : `/${path}`}`
}

export function parseMcpServersFromSettings(raw: string): ReturnType<typeof parseMcpServers> {
  return parseMcpServers(raw)
}

export function renderTemplate(
  template: string,
  post: Record<string, unknown>,
  settings: AiSettings
): string {
  const replacements: Record<string, string> = {
    caption: String(post.caption ?? ""),
    ocr_text: String(post.ocr_text ?? ""),
    type: String(post.type ?? "post"),
    brand_name: settings.ai_brand_name,
    brand_handle: settings.ai_brand_handle,
    brand_tone: settings.ai_brand_tone,
    brand_colors: settings.ai_brand_colors,
  }
  return template.replace(/\{\{(\w+)\}\}/g, (_, key: string) => replacements[key] ?? "")
}

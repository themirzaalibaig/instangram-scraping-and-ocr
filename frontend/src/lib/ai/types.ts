import { z } from "zod"

export const overlayPositionSchema = z.enum([
  "top-left",
  "top-right",
  "bottom-left",
  "bottom-right",
  "center",
])

export const attachKindSchema = z.enum(["competitor", "character", "logo"])

export const promptPlanSchema = z.object({
  image_prompt: z.string().min(1),
  negative: z.string().optional(),
  attach: z.array(attachKindSchema).default(["competitor"]),
  overlay_logo: z.boolean().default(true),
  overlay_position: overlayPositionSchema.default("bottom-right"),
})

export type PromptPlan = z.infer<typeof promptPlanSchema>
export type AttachKind = z.infer<typeof attachKindSchema>
export type OverlayPosition = z.infer<typeof overlayPositionSchema>

export type AiTextProvider =
  | "openrouter"
  | "openai"
  | "gemini"
  | "grok"
  | "openai-compatible"
  | "openai-codex"
  | "anthropic"
  | "google-antigravity"
  | "cursor"
  | "github-copilot"

export type AiImageProvider = "openai" | "gemini" | "grok"

export type McpServerConfig = {
  id: string
  name: string
  transport: "http" | "sse"
  url: string
  enabled: boolean
  authToken?: string
}

export type AiProviderConnection = {
  id: string
  label: string
  role: "text" | "image"
  provider: AiTextProvider | AiImageProvider
  model: string
  apiKey: string
  baseUrl?: string
  imageSize?: string
  enabled: boolean
  isPrimary: boolean
}

export type AiSettings = {
  ai_brand_name: string
  ai_brand_handle: string
  ai_brand_tone: string
  ai_brand_colors: string
  ai_system_prompt: string
  ai_prompt_template: string
  ai_negative_instructions: string
  ai_text_provider: AiTextProvider
  ai_text_model: string
  ai_text_api_key: string
  ai_text_base_url: string
  ai_image_enabled: boolean
  ai_image_provider: AiImageProvider
  ai_image_model: string
  ai_image_api_key: string
  ai_image_size: string
  ai_attach_competitor: boolean
  ai_attach_character: boolean
  ai_attach_logo: boolean
  ai_overlay_logo_default: boolean
  ai_overlay_position_default: OverlayPosition
  ai_mcp_enabled: boolean
  ai_mcp_servers_json: string
  ai_providers_json: string
  brand_character_enabled: boolean
}

export type AiJob = {
  id: number
  shortcode: string
  job_type: "prompt" | "image"
  status: "queued" | "running" | "completed" | "failed"
  prompt_used: string | null
  prompt_source: string | null
  provider: string | null
  model: string | null
  output_paths: string | null
  diagnostics_json: string | null
  error: string | null
  created_at: string
  started_at: string | null
  finished_at: string | null
}

export type PostRecord = {
  shortcode: string
  username: string
  type: "post" | "reel"
  caption: string | null
  ocr_text: string | null
  screenshot_path: string | null
  screenshot_status: string
}

export type ModelCapabilityReport = {
  text: {
    provider: AiTextProvider
    model: string
    configured: boolean
    supportsVision: boolean
    apiKeyPresent: boolean
  }
  image: {
    enabled: boolean
    provider: AiImageProvider
    model: string
    configured: boolean
    supportsGeneration: boolean
    supportsReferences: boolean
    apiKeyPresent: boolean
    size: string
  }
  mcp: {
    enabled: boolean
    serverCount: number
    valid: boolean
    errors: string[]
  }
}

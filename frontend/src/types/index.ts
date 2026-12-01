import type { AiTextProvider } from "@/lib/ai/types"

export type Profile = {
  username: string
  full_name: string | null
  bio: string | null
  posts_count: number
  followers_count: string | null
  following_count: string | null
  website: string | null
  last_scraped_at: string | null
  status: "pending" | "scraping" | "screenshotting" | "completed" | "failed"
}

export type Post = {
  url: string
  shortcode: string
  username: string
  type: "post" | "reel"
  caption: string | null
  image_url: string | null
  screenshot_path: string | null
  ocr_text: string | null
  scraped_at: string | null
  ocr_completed_at: string | null
  screenshot_status: "pending" | "completed" | "failed"
}

export type ScraperStatus = {
  scraping_in_progress: boolean
  current_profile: string | null
  current_post: number
  total_posts: number
  phase: string
  job_id: number | null
  cancel_requested: boolean
}

export type WebBridgeStatus = {
  running: boolean
  extension_connected: boolean
  instagram_logged_in: boolean | null
  webbridge_url: string
  version: string | null
  extension_version: string | null
}

export type ScrapeJob = {
  id: number
  username: string | null
  started_at: string
  finished_at: string | null
  posts_found: number
  posts_processed: number
  failures: number
  status: string
  cancelled: number
}

export type AppSettings = {
  scrape_scroll_count: number
  scrape_scroll_idle_max: number
  scrape_scroll_wait: number
  reel_screenshot_wait: number
  post_screenshot_wait: number
  tab_focus_wait: number
  webbridge_url: string
  scrape_webhook_url: string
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
  ai_image_provider: "openai" | "gemini" | "grok"
  ai_image_model: string
  ai_image_api_key: string
  ai_image_size: string
  ai_attach_competitor: boolean
  ai_attach_character: boolean
  ai_attach_logo: boolean
  ai_overlay_logo_default: boolean
  ai_overlay_position_default: string
  ai_mcp_enabled: boolean
  ai_mcp_servers_json: string
  ai_providers_json: string
  brand_character_enabled: boolean
  brand_webhook_url: string
  brand_public_base_url: string
  brand_flow_url: string
  brand_flow_project_url: string
  brand_flow_session: string
  brand_flow_wait_seconds: number
  brand_queue_min_pending: number
  brand_refill_batch_size: number
  brand_auto_dispatch_n8n: boolean
  brand_daily_enabled: boolean
  brand_daily_hour_utc: number
}

export type BrandPostStatus =
  | "pending"
  | "generating_image"
  | "image_ready"
  | "dispatched"
  | "uploaded"
  | "failed"

export type BrandPost = {
  id: number
  category: string | null
  quote: string
  highlight_words: string[]
  caption: { type?: string; text?: string }
  hashtags: string[]
  flow_prompt: string | null
  image_path: string | null
  status: BrandPostStatus
  n8n_execution_id: string | null
  platform: string | null
  platform_post_id: string | null
  error: string | null
  created_at: string
  dispatched_at: string | null
  uploaded_at: string | null
}

export type BrandStats = {
  total: number
  next_id: number
  by_status: Record<string, number>
  pending: number
  image_ready: number
  uploaded: number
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

export type AiCoverageEntry = {
  job_id: number
  output_count: number
}

export type AiCoverage = {
  username: string
  shortcodes: Record<string, AiCoverageEntry>
}

export type WsEvent = {
  event: "log" | "status" | "profile_update" | "post_update"
  data: Record<string, unknown>
}

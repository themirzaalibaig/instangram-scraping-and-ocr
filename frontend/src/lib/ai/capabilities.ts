import type { AiImageProvider, AiTextProvider } from "@/lib/ai/types"

export const TEXT_PROVIDERS: AiTextProvider[] = [
  "openrouter",
  "openai",
  "gemini",
  "grok",
  "openai-compatible",
  "openai-codex",
  "anthropic",
  "google-antigravity",
  "cursor",
  "github-copilot",
]

export const IMAGE_PROVIDERS: AiImageProvider[] = ["openai", "gemini", "grok"]

export const TEXT_MODELS: Record<AiTextProvider, string[]> = {
  openrouter: [
    "openai/gpt-4o-mini",
    "openai/gpt-4o",
    "anthropic/claude-sonnet-4",
    "google/gemini-2.5-flash",
  ],
  openai: ["gpt-4o-mini", "gpt-4o", "gpt-4.1-mini", "gpt-4.1"],
  gemini: ["gemini-2.5-flash", "gemini-2.5-pro", "gemini-2.0-flash"],
  grok: ["grok-build-0.1", "grok-4.3"],
  "openai-compatible": ["deepseek-chat", "kimi-k2-0711-preview", "qwen-max"],
  "openai-codex": ["gpt-4o", "gpt-4o-mini", "o1-mini", "o3-mini"],
  anthropic: ["claude-3-5-sonnet", "claude-3-7-sonnet", "claude-3-5-haiku"],
  "google-antigravity": ["gemini-3-flash", "gemini-3-pro", "claude-sonnet-4-5"],
  cursor: ["claude-3-5-sonnet", "gpt-4o", "cursor-small"],
  "github-copilot": ["gpt-4o", "claude-3-5-sonnet", "o1-mini"],
}

export const IMAGE_MODELS: Record<AiImageProvider, string[]> = {
  openai: ["dall-e-3", "dall-e-2", "gpt-image-1", "gpt-image-1-mini", "gpt-image-2"],
  gemini: [
    "gemini-3.1-flash-image-preview",
    "imagen-4.0-generate-001",
    "imagen-3.0-generate-002",
  ],
  grok: ["grok-2-image-1212", "grok-imagine-image", "grok-imagine-image-quality"],
}

/** Models known to accept image inputs for prompt rewriting with references. */
export const VISION_CAPABLE_TEXT_MODELS = new Set<string>([
  "openai/gpt-4o-mini",
  "openai/gpt-4o",
  "anthropic/claude-sonnet-4",
  "google/gemini-2.5-flash",
  "gpt-4o-mini",
  "gpt-4o",
  "gpt-4.1-mini",
  "gpt-4.1",
  "gemini-2.5-flash",
  "gemini-2.5-pro",
  "gemini-2.0-flash",
  "grok-build-0.1",
  "grok-4.3",
])

/** Image models that accept reference / image-conditioned prompts. */
export const IMAGE_REFERENCE_CAPABLE_MODELS = new Set<string>([
  "gpt-image-2",
  "gpt-image-1",
  "gpt-image-1-mini",
  "gemini-3.1-flash-image-preview",
  "grok-imagine-image",
  "grok-imagine-image-quality",
  "grok-2-image-1212",
])

export function textModelSupportsVision(model: string): boolean {
  const normalized = model.trim().toLowerCase()
  if (VISION_CAPABLE_TEXT_MODELS.has(model)) return true
  return (
    normalized.includes("gpt-4o") ||
    normalized.includes("gemini") ||
    normalized.includes("claude") ||
    normalized.includes("grok") ||
    normalized.includes("vision")
  )
}

export function imageModelSupportsGeneration(
  provider: AiImageProvider,
  model: string
): boolean {
  const normalized = model.trim()
  if (!normalized) return false
  if (IMAGE_MODELS[provider].includes(normalized)) return true
  // User-supplied model IDs are allowed even when not in the local catalog.
  return true
}

export function imageModelSupportsReferences(model: string): boolean {
  return IMAGE_REFERENCE_CAPABLE_MODELS.has(model)
}

export function resolveApiKey(
  configured: string,
  envNames: string[]
): string {
  if (configured.trim()) return configured.trim()
  for (const name of envNames) {
    const value = process.env[name]
    if (value?.trim()) return value.trim()
  }
  return ""
}

export const TEXT_PROVIDER_ENV_KEYS: Record<AiTextProvider, string[]> = {
  openrouter: ["OPENROUTER_API_KEY"],
  openai: ["OPENAI_API_KEY"],
  gemini: ["GEMINI_API_KEY", "GOOGLE_API_KEY"],
  grok: ["XAI_API_KEY"],
  "openai-compatible": ["OPENAI_COMPATIBLE_API_KEY", "OPENAI_API_KEY"],
  "openai-codex": ["OMP_GATEWAY_TOKEN", "OPENAI_CODEX_TOKEN"],
  anthropic: ["OMP_GATEWAY_TOKEN", "ANTHROPIC_OAUTH_TOKEN", "ANTHROPIC_API_KEY"],
  "google-antigravity": ["OMP_GATEWAY_TOKEN", "ANTIGRAVITY_TOKEN"],
  cursor: ["OMP_GATEWAY_TOKEN", "CURSOR_OAUTH_TOKEN"],
  "github-copilot": ["OMP_GATEWAY_TOKEN", "COPILOT_TOKEN"],
}

export const IMAGE_PROVIDER_ENV_KEYS: Record<AiImageProvider, string[]> = {
  openai: ["OPENAI_API_KEY"],
  gemini: ["GEMINI_API_KEY", "GOOGLE_API_KEY"],
  grok: ["XAI_API_KEY"],
}

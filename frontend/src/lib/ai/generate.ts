import {
  absoluteMediaUrl,
  fetchAiSettings,
  fetchPost,
  renderTemplate,
} from "@/lib/ai/backend"
import { runTextChat } from "@/lib/ai/adapters"
import { textModelSupportsVision } from "@/lib/ai/capabilities"
import { buildMcpOptions } from "@/lib/ai/mcp"
import {
  createAiRunDiagnostics,
  type AiRunDiagnostics,
} from "@/lib/ai/observability"
import {
  applyNegativeToPrompt,
  extractChatText,
  normalizeStructuredChatResult,
  parsePromptPlanFromText,
} from "@/lib/ai/parse-plan"
import { resolveAiSettings } from "@/lib/ai/providers"
import { promptPlanSchema, type AttachKind, type PromptPlan } from "@/lib/ai/types"

type BrandAssetManifest = {
  assets?: {
    logo?: { url?: string | null }
    character?: { url?: string | null }
    pattern?: { url?: string | null }
  }
}

async function fetchBrandAssets(): Promise<BrandAssetManifest> {
  const base = process.env.API_URL ?? process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000"
  const res = await fetch(`${base}/api/brand-assets`, { cache: "no-store" })
  if (!res.ok) return {}
  return res.json() as Promise<BrandAssetManifest>
}

function buildUserText(
  post: Record<string, unknown>,
  settings: Awaited<ReturnType<typeof fetchAiSettings>>,
  options?: { jsonOnly?: boolean }
): string {
  const schemaHint = options?.jsonOnly
    ? [
        "",
        "Respond with ONLY valid JSON (no markdown) using this shape:",
        "{",
        '  "image_prompt": "string",',
        '  "negative": "string (optional)",',
        '  "attach": ["competitor" | "character" | "logo"],',
        '  "overlay_logo": true,',
        '  "overlay_position": "bottom-right"',
        "}",
      ].join("\n")
    : "Return JSON matching the output schema."

  return [
    "Rewrite this competitor Instagram post into an image-generation prompt for our brand.",
    "",
    `Brand: ${settings.ai_brand_name} (@${settings.ai_brand_handle})`,
    `Tone: ${settings.ai_brand_tone}`,
    `Colors: ${settings.ai_brand_colors}`,
    `Post type: ${String(post.type ?? "post")}`,
    `Caption: ${String(post.caption ?? "(none)")}`,
    `OCR text: ${String(post.ocr_text ?? "(none)")}`,
    "",
    schemaHint,
  ].join("\n")
}

function resolveAttachKinds(
  settings: Awaited<ReturnType<typeof fetchAiSettings>>
): AttachKind[] {
  const attach: AttachKind[] = []
  if (settings.ai_attach_competitor) attach.push("competitor")
  if (settings.ai_attach_character && settings.brand_character_enabled) {
    attach.push("character")
  }
  if (settings.ai_attach_logo) attach.push("logo")
  return attach
}

function templateFallback(
  post: Record<string, unknown>,
  settings: Awaited<ReturnType<typeof fetchAiSettings>>
): PromptPlan {
  const image_prompt = renderTemplate(settings.ai_prompt_template, post, settings)
  const negative = settings.ai_negative_instructions
  return promptPlanSchema.parse({
    image_prompt: negative ? `${image_prompt}\n\nAvoid: ${negative}` : image_prompt,
    negative,
    attach: resolveAttachKinds(settings),
    overlay_logo: settings.ai_overlay_logo_default,
    overlay_position: settings.ai_overlay_position_default,
  })
}

type MessageParts = Array<Record<string, unknown>>

function buildMessageParts(
  post: Record<string, unknown>,
  settings: Awaited<ReturnType<typeof fetchAiSettings>>,
  brandAssets: BrandAssetManifest,
  options?: { jsonOnly?: boolean }
): { parts: MessageParts; attach: AttachKind[] } {
  const attach = resolveAttachKinds(settings)
  const parts: MessageParts = [
    { type: "text", content: buildUserText(post, settings, options) },
  ]

  const screenshotUrl = absoluteMediaUrl(
    post.screenshot_path ? `/screenshots/${post.screenshot_path}` : null
  )
  const characterUrl = absoluteMediaUrl(brandAssets.assets?.character?.url ?? null)
  const logoUrl = absoluteMediaUrl(brandAssets.assets?.logo?.url ?? null)

  const wantsImages =
    attach.length > 0 &&
    (attach.includes("competitor") ||
      attach.includes("character") ||
      attach.includes("logo"))

  if (wantsImages && attach.includes("competitor") && screenshotUrl) {
    parts.push({
      type: "image",
      source: { type: "url", value: screenshotUrl },
    })
  }
  if (wantsImages && attach.includes("character") && characterUrl) {
    parts.push({
      type: "image",
      source: { type: "url", value: characterUrl },
    })
  }
  if (wantsImages && attach.includes("logo") && logoUrl) {
    parts.push({
      type: "image",
      source: { type: "url", value: logoUrl },
    })
  }

  return { parts, attach }
}

export async function generatePromptPlan(shortcode: string): Promise<{
  plan: PromptPlan
  prompt_source: "tanstack_ai" | "template_fallback"
  provider: string
  model: string
  diagnostics: AiRunDiagnostics
  warning?: string
}> {
  const [settings, post, brandAssets] = await Promise.all([
    fetchAiSettings(),
    fetchPost(shortcode),
    fetchBrandAssets(),
  ])
  const resolved = resolveAiSettings(settings)

  const provider = resolved.ai_text_provider
  const model = resolved.ai_text_model
  const { diagnostics, log } = createAiRunDiagnostics({ shortcode, provider, model })

  log.info("init", "Starting prompt generation", { shortcode, provider, model })
  log.info("settings", "Resolved AI settings", {
    textProvider: provider,
    textModel: model,
    mcpEnabled: settings.ai_mcp_enabled,
    attach: resolveAttachKinds(settings),
  })

  const { parts, attach } = buildMessageParts(post, settings, brandAssets)
  log.info("attachments", "Built message parts", {
    partCount: parts.length,
    attach,
    hasScreenshot: Boolean(post.screenshot_path),
  })

  const wantsImages = attach.length > 0
  if (wantsImages && !textModelSupportsVision(model)) {
    const visionError = new Error(
      `Text model "${model}" does not support vision/reference images`
    )
    log.setFailure("attachments", visionError)
    log.warn("template_fallback", "Using template fallback after vision capability mismatch")
    const fallback = templateFallback(post, settings)
    log.recordAttempt({
      method: "template",
      ok: true,
      durationMs: 0,
    })
    const finished = log.finish("template_fallback")
    return {
      plan: fallback,
      prompt_source: "template_fallback",
      provider,
      model,
      diagnostics: finished,
      warning: finished.failure?.message,
    }
  }

  let mcp: Awaited<ReturnType<typeof buildMcpOptions>> | undefined
  try {
    mcp = await buildMcpOptions(settings)
    log.info("mcp", "MCP options prepared", {
      enabled: settings.ai_mcp_enabled,
      configured: Boolean(mcp),
    })
  } catch (error) {
    log.warn("mcp", "MCP setup failed; continuing without MCP", {
      error: error instanceof Error ? error.message : String(error),
    })
    mcp = undefined
  }

  const chatBase = {
    systemPrompts: [settings.ai_system_prompt],
    messages: [{ role: "user", content: parts }] as Array<Record<string, unknown>>,
    mcp,
  }

  // Attempt 1: TanStack structured output
  const structuredStarted = Date.now()
  try {
    log.info("structured_chat", "Calling model with structured output schema")
    const result = await runTextChat(resolved, {
      ...chatBase,
      outputSchema: promptPlanSchema,
    })
    const plan = applyNegativeToPrompt(normalizeStructuredChatResult(result))
    log.recordAttempt({
      method: "structured",
      ok: true,
      durationMs: Date.now() - structuredStarted,
    })
    log.info("structured_chat", "Structured output succeeded")
    const finished = log.finish("tanstack_ai")
    return { plan, prompt_source: "tanstack_ai", provider, model, diagnostics: finished }
  } catch (error) {
    log.recordAttempt({
      method: "structured",
      ok: false,
      error: error instanceof Error ? error.message : String(error),
      durationMs: Date.now() - structuredStarted,
    })
    log.setFailure("structured_chat", error)
  }

  // Attempt 2: Plain chat + JSON parse (better for local/openai-compatible models)
  const plainStarted = Date.now()
  try {
    log.info("plain_chat", "Retrying without structured output; expecting JSON in text")
    const plainParts = buildMessageParts(post, settings, brandAssets, { jsonOnly: true }).parts
    const result = await runTextChat(resolved, {
      ...chatBase,
      messages: [{ role: "user", content: plainParts }],
    })
    const rawText = extractChatText(result)
    log.info("parse_plan", "Parsing plain chat response", {
      preview: rawText.slice(0, 240),
    })
    const plan = applyNegativeToPrompt(parsePromptPlanFromText(rawText))
    log.recordAttempt({
      method: "plain_json",
      ok: true,
      durationMs: Date.now() - plainStarted,
    })
    log.info("plain_chat", "Plain JSON parse succeeded")
    const finished = log.finish("tanstack_ai")
    return { plan, prompt_source: "tanstack_ai", provider, model, diagnostics: finished }
  } catch (error) {
    log.recordAttempt({
      method: "plain_json",
      ok: false,
      error: error instanceof Error ? error.message : String(error),
      durationMs: Date.now() - plainStarted,
    })
    log.setFailure("parse_plan", error)
  }

  // Attempt 3: Template fallback
  log.warn("template_fallback", "All AI attempts failed; using template fallback")
  const fallback = templateFallback(post, settings)
  log.recordAttempt({ method: "template", ok: true })
  const finished = log.finish("template_fallback")
  return {
    plan: fallback,
    prompt_source: "template_fallback",
    provider,
    model,
    diagnostics: finished,
    warning:
      finished.failure?.message ??
      "AI prompt generation failed; template fallback was used.",
  }
}

export async function generateImageForPlan(
  shortcode: string,
  plan: PromptPlan
): Promise<{ images: string[] }> {
  const [settings, post, brandAssets] = await Promise.all([
    fetchAiSettings(),
    fetchPost(shortcode),
    fetchBrandAssets(),
  ])
  const resolved = resolveAiSettings(settings)

  if (!resolved.ai_image_enabled) {
    throw new Error("Image generation is disabled in settings")
  }

  const screenshotUrl = absoluteMediaUrl(
    post.screenshot_path ? `/screenshots/${post.screenshot_path}` : null
  )
  const characterUrl = absoluteMediaUrl(brandAssets.assets?.character?.url ?? null)
  const logoUrl = absoluteMediaUrl(brandAssets.assets?.logo?.url ?? null)

  const parts: Array<Record<string, unknown>> = [
    { type: "text", content: plan.image_prompt },
  ]

  for (const kind of plan.attach) {
    if (kind === "competitor" && screenshotUrl) {
      parts.push({ type: "image", source: { type: "url", value: screenshotUrl } })
    }
    if (kind === "character" && characterUrl) {
      parts.push({ type: "image", source: { type: "url", value: characterUrl } })
    }
    if (kind === "logo" && logoUrl) {
      parts.push({ type: "image", source: { type: "url", value: logoUrl } })
    }
  }

  const prompt = parts.length > 1 ? parts : plan.image_prompt
  const { runImageGeneration } = await import("@/lib/ai/adapters")
  const result = await runImageGeneration(resolved, { prompt })

  const images = result.images
    .map((image) => image.b64Json ?? image.url ?? "")
    .filter(Boolean)

  if (images.length === 0) {
    throw new Error("Image provider returned no images")
  }

  return { images }
}

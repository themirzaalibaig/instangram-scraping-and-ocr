import { chat, generateImage } from "@tanstack/ai"
import { createGeminiChat, createGeminiImage } from "@tanstack/ai-gemini"
import { createGrokImage, createGrokText } from "@tanstack/ai-grok"
import { createOpenRouterText } from "@tanstack/ai-openrouter"
import { createOpenaiChat, createOpenaiImage } from "@tanstack/ai-openai"
import { openaiCompatible } from "@tanstack/ai-openai/compatible"

import {
  IMAGE_PROVIDER_ENV_KEYS,
  TEXT_PROVIDER_ENV_KEYS,
  resolveApiKey,
} from "@/lib/ai/capabilities"
import type { AiImageProvider, AiSettings, AiTextProvider } from "@/lib/ai/types"

export function createTextAdapter(settings: AiSettings) {
  const provider = settings.ai_text_provider
  const model = settings.ai_text_model.trim()
  const apiKey = resolveApiKey(
    settings.ai_text_api_key,
    TEXT_PROVIDER_ENV_KEYS[provider]
  )
  if (!apiKey) {
    throw new Error(`Missing API key for text provider "${provider}"`)
  }

  switch (provider) {
    case "openrouter":
      return createOpenRouterText(model as Parameters<typeof createOpenRouterText>[0], apiKey)
    case "openai":
      return createOpenaiChat(model as Parameters<typeof createOpenaiChat>[0], apiKey)
    case "gemini":
      return createGeminiChat(model as Parameters<typeof createGeminiChat>[0], apiKey)
    case "grok":
      return createGrokText(model as Parameters<typeof createGrokText>[0], apiKey)
    case "openai-compatible": {
      const baseURL = settings.ai_text_base_url.trim()
      if (!baseURL) {
        throw new Error("ai_text_base_url is required for openai-compatible provider")
      }
      const compatible = openaiCompatible({
        name: "compatible",
        baseURL,
        apiKey,
        models: [model],
      })
      return compatible(model as Parameters<ReturnType<typeof openaiCompatible>>[0])
    }
    case "openai-codex":
    case "anthropic":
    case "google-antigravity":
    case "cursor":
    case "github-copilot": {
      const baseURL = settings.ai_text_base_url.trim() || "http://localhost:4000/v1"
      const compatible = openaiCompatible({
        name: provider,
        baseURL,
        apiKey,
        models: [model],
      })
      return compatible(model as Parameters<ReturnType<typeof openaiCompatible>>[0])
    }
    default: {
      const exhaustive: never = provider
      throw new Error(`Unsupported text provider: ${exhaustive}`)
    }
  }
}

export function createImageAdapter(settings: AiSettings) {
  const provider = settings.ai_image_provider
  const model = settings.ai_image_model.trim()
  const apiKey = resolveApiKey(
    settings.ai_image_api_key,
    IMAGE_PROVIDER_ENV_KEYS[provider]
  )
  if (!apiKey) {
    throw new Error(`Missing API key for image provider "${provider}"`)
  }

  switch (provider) {
    case "openai":
      return createOpenaiImage(model as Parameters<typeof createOpenaiImage>[0], apiKey)
    case "gemini":
      return createGeminiImage(model as Parameters<typeof createGeminiImage>[0], apiKey)
    case "grok":
      return createGrokImage(model as Parameters<typeof createGrokImage>[0], apiKey)
    default: {
      const exhaustive: never = provider
      throw new Error(`Unsupported image provider: ${exhaustive}`)
    }
  }
}

export async function runTextChat(
  settings: AiSettings,
  options: {
    messages: Array<Record<string, unknown>>
    systemPrompts?: string[]
    outputSchema?: Parameters<typeof chat>[0]["outputSchema"]
    mcp?: Parameters<typeof chat>[0]["mcp"]
  }
) {
  const adapter = createTextAdapter(settings)
  return chat({
    adapter,
    messages: options.messages as Parameters<typeof chat>[0]["messages"],
    systemPrompts: options.systemPrompts,
    outputSchema: options.outputSchema,
    stream: false as const,
    mcp: options.mcp,
  })
}

export async function runImageGeneration(
  settings: AiSettings,
  options: {
    prompt: string | Array<Record<string, unknown>>
    numberOfImages?: number
  }
) {
  const adapter = createImageAdapter(settings)
  return generateImage({
    adapter,
    prompt: options.prompt as Parameters<typeof generateImage>[0]["prompt"],
    numberOfImages: options.numberOfImages ?? 1,
    size: settings.ai_image_size,
  })
}

export function providerLabel(provider: AiTextProvider | AiImageProvider): string {
  return provider
}

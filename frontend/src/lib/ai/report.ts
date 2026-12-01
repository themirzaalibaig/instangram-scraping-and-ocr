import {
  IMAGE_MODELS,
  IMAGE_PROVIDER_ENV_KEYS,
  TEXT_MODELS,
  TEXT_PROVIDER_ENV_KEYS,
  imageModelSupportsGeneration,
  imageModelSupportsReferences,
  resolveApiKey,
  textModelSupportsVision,
} from "@/lib/ai/capabilities"
import { parseMcpServers } from "@/lib/ai/mcp-config"
import { resolveAiSettings } from "@/lib/ai/providers"
import type { AiSettings, ModelCapabilityReport } from "@/lib/ai/types"

export function buildModelCapabilityReport(settings: AiSettings): ModelCapabilityReport {
  const resolved = resolveAiSettings(settings)
  const textApiKey = resolveApiKey(
    resolved.ai_text_api_key,
    TEXT_PROVIDER_ENV_KEYS[resolved.ai_text_provider]
  )
  const imageApiKey = resolveApiKey(
    resolved.ai_image_api_key,
    IMAGE_PROVIDER_ENV_KEYS[resolved.ai_image_provider]
  )

  const mcpServers = parseMcpServers(settings.ai_mcp_servers_json)
  const mcpErrors: string[] = []
  for (const server of mcpServers) {
    if (!server.url.trim()) mcpErrors.push(`${server.name}: missing url`)
  }

  const textModel = resolved.ai_text_model.trim()
  const imageModel = resolved.ai_image_model.trim()

  return {
    text: {
      provider: resolved.ai_text_provider,
      model: textModel,
      configured: Boolean(textModel && textApiKey),
      supportsVision: textModelSupportsVision(textModel),
      apiKeyPresent: Boolean(textApiKey),
    },
    image: {
      enabled: resolved.ai_image_enabled,
      provider: resolved.ai_image_provider,
      model: imageModel,
      configured: Boolean(imageModel && imageApiKey),
      supportsGeneration: imageModelSupportsGeneration(
        resolved.ai_image_provider,
        imageModel
      ),
      supportsReferences: imageModelSupportsReferences(imageModel),
      apiKeyPresent: Boolean(imageApiKey),
      size: resolved.ai_image_size,
    },
    mcp: {
      enabled: settings.ai_mcp_enabled,
      serverCount: mcpServers.length,
      valid: mcpErrors.length === 0,
      errors: mcpErrors,
    },
    catalogs: {
      textProviders: Object.keys(TEXT_MODELS),
      imageProviders: Object.keys(IMAGE_MODELS),
      textModels: TEXT_MODELS,
      imageModels: IMAGE_MODELS,
    },
  } as ModelCapabilityReport & {
    catalogs: {
      textProviders: string[]
      imageProviders: string[]
      textModels: typeof TEXT_MODELS
      imageModels: typeof IMAGE_MODELS
    }
  }
}

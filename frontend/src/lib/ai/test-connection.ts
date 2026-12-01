import { chat } from "@tanstack/ai"
import { z } from "zod"
import { createGeminiChat } from "@tanstack/ai-gemini"
import { createGrokText } from "@tanstack/ai-grok"
import { createOpenRouterText } from "@tanstack/ai-openrouter"
import { createOpenaiChat } from "@tanstack/ai-openai"
import { openaiCompatible } from "@tanstack/ai-openai/compatible"

import {
  IMAGE_PROVIDER_ENV_KEYS,
  TEXT_PROVIDER_ENV_KEYS,
  imageModelSupportsGeneration,
  resolveApiKey,
} from "@/lib/ai/capabilities"
import type { AiProviderConnection } from "@/lib/ai/providers"
import type { AiImageProvider, AiTextProvider } from "@/lib/ai/types"

export type ConnectionTestResult = {
  ok: boolean
  message: string
  latencyMs?: number
  structuredOk?: boolean
  structuredMessage?: string
}

const probeSchema = z.object({
  status: z.literal("ok"),
})

function createTextAdapterFromConnection(connection: AiProviderConnection) {
  const provider = connection.provider as AiTextProvider
  const model = connection.model.trim()
  const apiKey = resolveApiKey(connection.apiKey, TEXT_PROVIDER_ENV_KEYS[provider])
  if (!apiKey) throw new Error("Missing API key")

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
      const baseURL = connection.baseUrl?.trim()
      if (!baseURL) throw new Error("Base URL is required for OpenAI-compatible providers")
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
      const baseURL = connection.baseUrl?.trim() || "http://localhost:4000/v1"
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

export async function testTextConnection(
  connection: AiProviderConnection
): Promise<ConnectionTestResult> {
  const started = Date.now()
  try {
    const adapter = createTextAdapterFromConnection(connection)
    await chat({
      adapter,
      messages: [{ role: "user", content: "Reply with exactly: ok" }],
      stream: false as const,
    })

    let structuredOk = true
    let structuredMessage = "Structured output probe passed"
    try {
      await chat({
        adapter,
        messages: [
          {
            role: "user",
            content: 'Return JSON only: {"status":"ok"}',
          },
        ],
        outputSchema: probeSchema,
        stream: false as const,
      })
    } catch (error) {
      structuredOk = false
      structuredMessage =
        error instanceof Error
          ? `Basic chat works, but structured prompt output failed: ${error.message}`
          : "Basic chat works, but structured prompt output failed"
    }

    const message = structuredOk
      ? "Connected — model responded and supports structured prompt output"
      : "Connected for basic chat, but prompt generation may fall back to templates"

    return {
      ok: true,
      message,
      latencyMs: Date.now() - started,
      structuredOk,
      structuredMessage,
    }
  } catch (error) {
    return {
      ok: false,
      message: error instanceof Error ? error.message : "Connection failed",
      latencyMs: Date.now() - started,
    }
  }
}

export async function testImageConnection(
  connection: AiProviderConnection
): Promise<ConnectionTestResult> {
  const provider = connection.provider as AiImageProvider
  const model = connection.model.trim()
  const apiKey = resolveApiKey(connection.apiKey, IMAGE_PROVIDER_ENV_KEYS[provider])

  if (!apiKey) {
    return { ok: false, message: "Missing API key" }
  }
  if (!model) {
    return { ok: false, message: "Model is required" }
  }
  if (!imageModelSupportsGeneration(provider, model)) {
    return {
      ok: false,
      message: `Model "${model}" is not supported for image generation on ${provider}`,
    }
  }

  return {
    ok: true,
    message: "Credentials and model look valid (generation not run to save cost)",
  }
}

export async function testProviderConnection(
  connection: AiProviderConnection
): Promise<ConnectionTestResult> {
  if (connection.role === "text") return testTextConnection(connection)
  return testImageConnection(connection)
}

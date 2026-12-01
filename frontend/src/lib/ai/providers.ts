import type { AiImageProvider, AiSettings, AiTextProvider, AiProviderConnection } from "@/lib/ai/types"

export type AiProviderRole = "text" | "image"
export type { AiProviderConnection }

const TEXT_PROVIDERS: AiTextProvider[] = [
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

const IMAGE_PROVIDERS: AiImageProvider[] = ["openai", "gemini", "grok"]

export function newProviderId(): string {
  return crypto.randomUUID()
}

export function defaultTextConnections(settings: AiSettings): AiProviderConnection[] {
  return [
    {
      id: "text-openrouter",
      label: "OpenRouter",
      role: "text",
      provider: "openrouter",
      model: settings.ai_text_model || "openai/gpt-4o-mini",
      apiKey: settings.ai_text_api_key ?? "",
      baseUrl: "",
      enabled: true,
      isPrimary: settings.ai_text_provider === "openrouter",
    },
    {
      id: "text-openai",
      label: "OpenAI",
      role: "text",
      provider: "openai",
      model: "gpt-4o-mini",
      apiKey: "",
      baseUrl: "",
      enabled: false,
      isPrimary: settings.ai_text_provider === "openai",
    },
    {
      id: "text-gemini",
      label: "Gemini",
      role: "text",
      provider: "gemini",
      model: "gemini-2.5-flash",
      apiKey: "",
      baseUrl: "",
      enabled: false,
      isPrimary: settings.ai_text_provider === "gemini",
    },
    {
      id: "text-grok",
      label: "Grok",
      role: "text",
      provider: "grok",
      model: "grok-build-0.1",
      apiKey: "",
      baseUrl: "",
      enabled: false,
      isPrimary: settings.ai_text_provider === "grok",
    },
    {
      id: "text-compatible",
      label: "OpenAI-compatible",
      role: "text",
      provider: "openai-compatible",
      model: "deepseek-chat",
      apiKey: "",
      baseUrl: settings.ai_text_base_url ?? "",
      enabled: false,
      isPrimary: settings.ai_text_provider === "openai-compatible",
    },
    {
      id: "text-openai-codex",
      label: "OpenAI Codex (OMP OAuth)",
      role: "text",
      provider: "openai-codex",
      model: "gpt-4o",
      apiKey: "",
      baseUrl: "http://localhost:4000/v1",
      enabled: false,
      isPrimary: settings.ai_text_provider === "openai-codex",
    },
    {
      id: "text-anthropic",
      label: "Anthropic Claude Pro (OMP OAuth)",
      role: "text",
      provider: "anthropic",
      model: "claude-3-5-sonnet",
      apiKey: "",
      baseUrl: "http://localhost:4000/v1",
      enabled: false,
      isPrimary: settings.ai_text_provider === "anthropic",
    },
    {
      id: "text-google-antigravity",
      label: "Google Antigravity (OMP OAuth)",
      role: "text",
      provider: "google-antigravity",
      model: "gemini-3-flash",
      apiKey: "",
      baseUrl: "http://localhost:4000/v1",
      enabled: false,
      isPrimary: settings.ai_text_provider === "google-antigravity",
    },
    {
      id: "text-cursor",
      label: "Cursor (OMP OAuth)",
      role: "text",
      provider: "cursor",
      model: "claude-3-5-sonnet",
      apiKey: "",
      baseUrl: "http://localhost:4000/v1",
      enabled: false,
      isPrimary: settings.ai_text_provider === "cursor",
    },
    {
      id: "text-github-copilot",
      label: "GitHub Copilot (OMP OAuth)",
      role: "text",
      provider: "github-copilot",
      model: "gpt-4o",
      apiKey: "",
      baseUrl: "http://localhost:4000/v1",
      enabled: false,
      isPrimary: settings.ai_text_provider === "github-copilot",
    },
  ]
}

export function defaultImageConnections(settings: AiSettings): AiProviderConnection[] {
  return [
    {
      id: "image-openai",
      label: "OpenAI Images",
      role: "image",
      provider: "openai",
      model: settings.ai_image_model || "dall-e-3",
      apiKey: settings.ai_image_api_key ?? "",
      imageSize: settings.ai_image_size || "1024x1024",
      enabled: settings.ai_image_enabled,
      isPrimary: settings.ai_image_provider === "openai",
    },
    {
      id: "image-gemini",
      label: "Gemini Images",
      role: "image",
      provider: "gemini",
      model: "gemini-3.1-flash-image-preview",
      apiKey: "",
      imageSize: "1024x1024",
      enabled: false,
      isPrimary: settings.ai_image_provider === "gemini",
    },
    {
      id: "image-grok",
      label: "Grok Images",
      role: "image",
      provider: "grok",
      model: "grok-imagine-image",
      apiKey: "",
      imageSize: "16:9_2k",
      enabled: false,
      isPrimary: settings.ai_image_provider === "grok",
    },
  ]
}

export function parseProviderConnections(
  raw: string | undefined,
  settings: AiSettings
): AiProviderConnection[] {
  try {
    const parsed = JSON.parse(raw || "[]") as unknown
    if (!Array.isArray(parsed) || parsed.length === 0) {
      return [...defaultTextConnections(settings), ...defaultImageConnections(settings)]
    }
    const rows = parsed
      .filter((item): item is AiProviderConnection => {
        if (typeof item !== "object" || item === null) return false
        const row = item as AiProviderConnection
        return (
          typeof row.id === "string" &&
          typeof row.label === "string" &&
          (row.role === "text" || row.role === "image") &&
          typeof row.provider === "string" &&
          typeof row.model === "string"
        )
      })
      .map((row) => ({
        ...row,
        apiKey: row.apiKey ?? "",
        enabled: row.enabled ?? false,
        isPrimary: row.isPrimary ?? false,
      }))

    return rows.length > 0
      ? rows
      : [...defaultTextConnections(settings), ...defaultImageConnections(settings)]
  } catch {
    return [...defaultTextConnections(settings), ...defaultImageConnections(settings)]
  }
}

export function serializeProviderConnections(connections: AiProviderConnection[]): string {
  return JSON.stringify(connections)
}

export function setPrimaryConnection(
  connections: AiProviderConnection[],
  id: string
): AiProviderConnection[] {
  const target = connections.find((c) => c.id === id)
  if (!target) return connections
  return connections.map((c) => ({
    ...c,
    isPrimary: c.role === target.role ? c.id === id : c.isPrimary,
  }))
}

export function upsertConnection(
  connections: AiProviderConnection[],
  connection: AiProviderConnection
): AiProviderConnection[] {
  const exists = connections.some((c) => c.id === connection.id)
  const next = exists
    ? connections.map((c) => (c.id === connection.id ? connection : c))
    : [...connections, connection]

  if (connection.isPrimary) {
    return setPrimaryConnection(next, connection.id)
  }

  const roleConnections = next.filter((c) => c.role === connection.role)
  if (!roleConnections.some((c) => c.isPrimary)) {
    const first = roleConnections[0]
    if (first) return setPrimaryConnection(next, first.id)
  }
  return next
}

export function removeConnection(
  connections: AiProviderConnection[],
  id: string
): AiProviderConnection[] {
  const removed = connections.find((c) => c.id === id)
  const next = connections.filter((c) => c.id !== id)
  if (!removed) return next
  const roleRows = next.filter((c) => c.role === removed.role)
  if (roleRows.length > 0 && !roleRows.some((c) => c.isPrimary)) {
    return setPrimaryConnection(next, roleRows[0].id)
  }
  return next
}

function pickPrimary(
  connections: AiProviderConnection[],
  role: AiProviderRole
): AiProviderConnection | undefined {
  const roleRows = connections.filter((c) => c.role === role)
  return (
    roleRows.find((c) => c.enabled && c.isPrimary) ??
    roleRows.find((c) => c.isPrimary) ??
    roleRows.find((c) => c.enabled) ??
    roleRows[0]
  )
}

export function resolveAiSettings(settings: AiSettings): AiSettings {
  const connections = parseProviderConnections(settings.ai_providers_json, settings)
  const text = pickPrimary(connections, "text")
  const image = pickPrimary(connections, "image")

  return {
    ...settings,
    ai_text_provider: (text?.provider as AiTextProvider) ?? settings.ai_text_provider,
    ai_text_model: text?.model ?? settings.ai_text_model,
    ai_text_api_key: text?.apiKey ?? settings.ai_text_api_key,
    ai_text_base_url: text?.baseUrl ?? settings.ai_text_base_url,
    ai_image_provider: (image?.provider as AiImageProvider) ?? settings.ai_image_provider,
    ai_image_model: image?.model ?? settings.ai_image_model,
    ai_image_api_key: image?.apiKey ?? settings.ai_image_api_key,
    ai_image_size: image?.imageSize ?? settings.ai_image_size,
    ai_image_enabled: Boolean(image?.enabled),
  }
}

export function syncLegacyFieldsFromConnections(
  settings: Partial<AiSettings>,
  connections: AiProviderConnection[]
): Partial<AiSettings> {
  const resolved = resolveAiSettings({
    ...(settings as AiSettings),
    ai_providers_json: serializeProviderConnections(connections),
  })

  return {
    ...settings,
    ai_providers_json: serializeProviderConnections(connections),
    ai_text_provider: resolved.ai_text_provider,
    ai_text_model: resolved.ai_text_model,
    ai_text_api_key: resolved.ai_text_api_key,
    ai_text_base_url: resolved.ai_text_base_url,
    ai_image_provider: resolved.ai_image_provider,
    ai_image_model: resolved.ai_image_model,
    ai_image_api_key: resolved.ai_image_api_key,
    ai_image_size: resolved.ai_image_size,
    ai_image_enabled: resolved.ai_image_enabled,
  }
}

export function providerOptionsForRole(role: AiProviderRole): string[] {
  return role === "text" ? TEXT_PROVIDERS : IMAGE_PROVIDERS
}

export function createBlankConnection(role: AiProviderRole): AiProviderConnection {
  const provider = role === "text" ? "openrouter" : "openai"
  return {
    id: newProviderId(),
    label: role === "text" ? "New text provider" : "New image provider",
    role,
    provider,
    model: role === "text" ? "openai/gpt-4o-mini" : "dall-e-3",
    apiKey: "",
    baseUrl: "",
    imageSize: "1024x1024",
    enabled: true,
    isPrimary: false,
  }
}

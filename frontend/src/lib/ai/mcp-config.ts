import type { McpServerConfig } from "@/lib/ai/types"

export function newMcpServerId(): string {
  return crypto.randomUUID()
}

export function parseMcpServers(raw: string | undefined): McpServerConfig[] {
  try {
    const parsed = JSON.parse(raw || "[]") as unknown
    if (!Array.isArray(parsed)) return []
    return parsed
      .filter((item): item is Record<string, unknown> => typeof item === "object" && item !== null)
      .map((item, index) => ({
        id: typeof item.id === "string" ? item.id : `mcp-${index + 1}`,
        name: typeof item.name === "string" ? item.name : `Server ${index + 1}`,
        transport:
          item.transport === "sse" || item.transport === "http"
            ? item.transport
            : "http",
        url: typeof item.url === "string" ? item.url : "",
        enabled: item.enabled !== false,
        authToken:
          typeof item.authToken === "string"
            ? item.authToken
            : typeof (item.headers as Record<string, string> | undefined)?.Authorization ===
                "string"
              ? String((item.headers as Record<string, string>).Authorization).replace(
                  /^Bearer\s+/i,
                  ""
                )
              : "",
      }))
  } catch {
    return []
  }
}

export function serializeMcpServers(servers: McpServerConfig[]): string {
  return JSON.stringify(servers)
}

export function createBlankMcpServer(): McpServerConfig {
  return {
    id: newMcpServerId(),
    name: "New MCP server",
    transport: "http",
    url: "",
    enabled: true,
    authToken: "",
  }
}

export function mcpHeaders(server: McpServerConfig): Record<string, string> | undefined {
  const token = server.authToken?.trim()
  if (!token) return undefined
  return { Authorization: token.startsWith("Bearer ") ? token : `Bearer ${token}` }
}

export function enabledMcpServers(servers: McpServerConfig[]): McpServerConfig[] {
  return servers.filter((server) => server.enabled && server.url.trim())
}

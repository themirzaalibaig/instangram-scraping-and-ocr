import { createMCPClients } from "@tanstack/ai-mcp"

import { enabledMcpServers, mcpHeaders, parseMcpServers } from "@/lib/ai/mcp-config"
import type { AiSettings, McpServerConfig } from "@/lib/ai/types"

export async function buildMcpOptions(settings: AiSettings) {
  if (!settings.ai_mcp_enabled) return undefined
  const servers = enabledMcpServers(parseMcpServers(settings.ai_mcp_servers_json))
  if (servers.length === 0) return undefined

  const config = Object.fromEntries(
    servers.map((server) => [
      server.name,
      {
        transport: {
          type: server.transport,
          url: server.url,
          headers: mcpHeaders(server),
        },
      },
    ])
  )

  const pool = await createMCPClients(config)
  return {
    clients: Object.values(pool.clients),
    connection: "close" as const,
  }
}

export async function testMcpServer(server: McpServerConfig) {
  try {
    const pool = await createMCPClients({
      [server.name]: {
        transport: {
          type: server.transport,
          url: server.url,
          headers: mcpHeaders(server),
        },
      },
    })
    const tools = await pool.clients[server.name].tools()
    await pool.close()
    return { name: server.name, ok: true as const, toolCount: tools.length }
  } catch (error) {
    return {
      name: server.name,
      ok: false as const,
      error: error instanceof Error ? error.message : String(error),
    }
  }
}

export async function testMcpServers(settings: AiSettings) {
  const servers = enabledMcpServers(parseMcpServers(settings.ai_mcp_servers_json))
  const results = []
  for (const server of servers) {
    results.push(await testMcpServer(server))
  }
  return results
}

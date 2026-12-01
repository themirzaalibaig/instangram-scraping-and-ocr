import { NextResponse } from "next/server"

import { fetchAiSettings } from "@/lib/ai/backend"
import { testMcpServer, testMcpServers } from "@/lib/ai/mcp"
import { parseMcpServers } from "@/lib/ai/mcp-config"
import type { McpServerConfig } from "@/lib/ai/types"

export const runtime = "nodejs"

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as {
      server?: McpServerConfig
    }

    if (body.server) {
      const result = await testMcpServer(body.server)
      return NextResponse.json({
        success: result.ok,
        results: [result],
      })
    }

    const settings = await fetchAiSettings()
    const results = await testMcpServers(settings)
    const enabledCount = parseMcpServers(settings.ai_mcp_servers_json).filter(
      (s) => s.enabled
    ).length

    if (enabledCount === 0) {
      return NextResponse.json(
        { success: false, error: "No enabled MCP servers configured", results: [] },
        { status: 400 }
      )
    }

    return NextResponse.json({
      success: results.every((item) => item.ok),
      results,
    })
  } catch (error) {
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : "MCP test failed",
      },
      { status: 500 }
    )
  }
}

import { NextResponse } from "next/server"

import { testProviderConnection } from "@/lib/ai/test-connection"
import type { AiProviderConnection } from "@/lib/ai/providers"

export const runtime = "nodejs"

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { connection?: AiProviderConnection }
    if (!body.connection) {
      return NextResponse.json(
        { ok: false, message: "Missing connection payload" },
        { status: 400 }
      )
    }

    const result = await testProviderConnection(body.connection)
    return NextResponse.json(result, { status: result.ok ? 200 : 400 })
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        message: error instanceof Error ? error.message : "Connection test failed",
      },
      { status: 500 }
    )
  }
}

import { NextResponse } from "next/server"

import { fetchAiSettings } from "@/lib/ai/backend"
import { buildModelCapabilityReport } from "@/lib/ai/report"

export const runtime = "nodejs"

export async function GET() {
  try {
    const settings = await fetchAiSettings()
    const report = buildModelCapabilityReport(settings)
    return NextResponse.json({ success: true, ...report })
  } catch (error) {
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : "Failed to load model capabilities",
      },
      { status: 500 }
    )
  }
}

import { NextResponse } from "next/server"

import {
  createAiJob,
  updateAiJob,
} from "@/lib/ai/backend"
import { generatePromptPlan } from "@/lib/ai/generate"

export const runtime = "nodejs"

export async function POST(
  request: Request,
  context: { params: Promise<{ shortcode: string }> }
) {
  try {
    const { shortcode } = await context.params
    const body = (await request.json().catch(() => ({}))) as {
      save_job?: boolean
    }

    const { job } = await createAiJob({
      shortcode,
      job_type: "prompt",
      status: "running",
    })
    const jobId = Number(job.id)

    const result = await generatePromptPlan(shortcode)

    console.info(
      `[ai:prompt:route] shortcode=${shortcode} jobId=${jobId} source=${result.prompt_source} durationMs=${result.diagnostics.durationMs}`
    )

    if (body.save_job !== false) {
      await updateAiJob(jobId, {
        status: "completed",
        prompt_used: result.plan.image_prompt,
        prompt_source: result.prompt_source,
        provider: result.provider,
        model: result.model,
        diagnostics_json: result.diagnostics,
        error: result.warning ?? null,
      })
    }

    return NextResponse.json({
      success: true,
      plan: result.plan,
      prompt_source: result.prompt_source,
      provider: result.provider,
      model: result.model,
      job_id: jobId,
      warning: result.warning ?? null,
      diagnostics: result.diagnostics,
    })
  } catch (error) {
    console.error(
      `[ai:prompt:route] failed: ${error instanceof Error ? error.message : String(error)}`
    )
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : "Prompt generation failed",
      },
      { status: 500 }
    )
  }
}

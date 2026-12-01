import { NextResponse } from "next/server"

import {
  createAiJob,
  fetchAiSettings,
  saveAiOutputs,
  updateAiJob,
} from "@/lib/ai/backend"
import { buildModelCapabilityReport } from "@/lib/ai/report"
import {
  imageModelSupportsGeneration,
  imageModelSupportsReferences,
  resolveApiKey,
  IMAGE_PROVIDER_ENV_KEYS,
} from "@/lib/ai/capabilities"
import { generateImageForPlan, generatePromptPlan } from "@/lib/ai/generate"
import { promptPlanSchema } from "@/lib/ai/types"

export const runtime = "nodejs"

export async function POST(
  request: Request,
  context: { params: Promise<{ shortcode: string }> }
) {
  try {
    const { shortcode } = await context.params
    const settings = await fetchAiSettings()

    if (!settings.ai_image_enabled) {
      return NextResponse.json(
        { success: false, error: "Image generation is disabled in settings" },
        { status: 400 }
      )
    }

    const report = buildModelCapabilityReport(settings)
    if (!report.image.supportsGeneration) {
      return NextResponse.json(
        {
          success: false,
          error: `Model "${settings.ai_image_model}" is not supported for image generation on provider "${settings.ai_image_provider}"`,
          capabilities: report.image,
        },
        { status: 400 }
      )
    }

    const apiKey = resolveApiKey(
      settings.ai_image_api_key,
      IMAGE_PROVIDER_ENV_KEYS[settings.ai_image_provider]
    )
    if (!apiKey) {
      return NextResponse.json(
        { success: false, error: "Missing image provider API key" },
        { status: 400 }
      )
    }

    const body = (await request.json().catch(() => ({}))) as {
      plan?: unknown
      regenerate_prompt?: boolean
    }

    let plan = body.plan ? promptPlanSchema.parse(body.plan) : null
    if (!plan || body.regenerate_prompt) {
      const promptResult = await generatePromptPlan(shortcode)
      plan = promptResult.plan
    }

    if (
      plan.attach.length > 0 &&
      !imageModelSupportsReferences(settings.ai_image_model)
    ) {
      return NextResponse.json(
        {
          success: false,
          error: `Model "${settings.ai_image_model}" does not support reference images. Remove attachments or choose a reference-capable model.`,
          capabilities: report.image,
        },
        { status: 400 }
      )
    }

    const { job } = await createAiJob({
      shortcode,
      job_type: "image",
      status: "running",
      provider: settings.ai_image_provider,
      model: settings.ai_image_model,
    })
    const jobId = Number(job.id)

    try {
      const { images } = await generateImageForPlan(shortcode, plan)
      const saved = await saveAiOutputs({
        job_id: jobId,
        shortcode,
        images,
        overlay_logo: plan.overlay_logo,
        overlay_position: plan.overlay_position,
      })

      return NextResponse.json({
        success: true,
        plan,
        job_id: jobId,
        output_paths: saved.output_paths,
      })
    } catch (error) {
      await updateAiJob(jobId, {
        status: "failed",
        error: error instanceof Error ? error.message : "Image generation failed",
      })
      throw error
    }
  } catch (error) {
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : "Image generation failed",
      },
      { status: 500 }
    )
  }
}

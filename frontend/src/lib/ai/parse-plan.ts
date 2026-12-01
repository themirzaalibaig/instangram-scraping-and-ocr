import { promptPlanSchema, type PromptPlan } from "@/lib/ai/types"

export function extractChatText(result: unknown): string {
  if (typeof result === "string") return result
  if (result && typeof result === "object") {
    const obj = result as Record<string, unknown>
    if (typeof obj.rawText === "string") return obj.rawText
    if (typeof obj.content === "string") return obj.content
    if (typeof obj.text === "string") return obj.text
    if (obj.data && typeof obj.data === "object") {
      return JSON.stringify(obj.data)
    }
  }
  return String(result ?? "")
}

function extractJsonPayload(text: string): string {
  const trimmed = text.trim()
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i)
  if (fenced?.[1]) return fenced[1].trim()

  const start = trimmed.indexOf("{")
  const end = trimmed.lastIndexOf("}")
  if (start >= 0 && end > start) return trimmed.slice(start, end + 1)

  return trimmed
}

export function parsePromptPlanFromText(text: string): PromptPlan {
  const payload = extractJsonPayload(text)
  const parsed = JSON.parse(payload) as unknown
  return promptPlanSchema.parse(parsed)
}

export function normalizeStructuredChatResult(result: unknown): PromptPlan {
  if (result && typeof result === "object" && "data" in result) {
    const wrapped = result as { data?: unknown }
    if (wrapped.data) return promptPlanSchema.parse(wrapped.data)
  }
  return promptPlanSchema.parse(result)
}

export function applyNegativeToPrompt(plan: PromptPlan): PromptPlan {
  if (!plan.negative?.trim()) return plan
  return {
    ...plan,
    image_prompt: `${plan.image_prompt}\n\nAvoid: ${plan.negative.trim()}`,
  }
}

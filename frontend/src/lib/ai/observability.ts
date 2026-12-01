export type AiRunPhase =
  | "init"
  | "settings"
  | "attachments"
  | "mcp"
  | "structured_chat"
  | "plain_chat"
  | "parse_plan"
  | "template_fallback"

export type AiRunStepLevel = "info" | "warn" | "error"

export type AiRunStep = {
  phase: AiRunPhase
  level: AiRunStepLevel
  message: string
  at: string
  durationMs?: number
  detail?: Record<string, unknown>
}

export type AiRunAttempt = {
  method: "structured" | "plain_json" | "template"
  ok: boolean
  error?: string
  durationMs?: number
}

export type AiRunDiagnostics = {
  shortcode: string
  provider: string
  model: string
  prompt_source: "tanstack_ai" | "template_fallback"
  startedAt: string
  finishedAt: string
  durationMs: number
  steps: AiRunStep[]
  attempts: AiRunAttempt[]
  failure?: {
    phase: AiRunPhase
    message: string
  }
}

const LOG_PREFIX = "[ai:prompt]"

function serializeError(error: unknown): { message: string; detail?: Record<string, unknown> } {
  if (error instanceof Error) {
    return {
      message: error.message,
      detail: error.name !== "Error" ? { name: error.name } : undefined,
    }
  }
  return { message: String(error) }
}

export function createAiRunDiagnostics(input: {
  shortcode: string
  provider: string
  model: string
}): {
  diagnostics: AiRunDiagnostics
  log: {
    info: (phase: AiRunPhase, message: string, detail?: Record<string, unknown>) => void
    warn: (phase: AiRunPhase, message: string, detail?: Record<string, unknown>) => void
    error: (phase: AiRunPhase, message: string, detail?: Record<string, unknown>) => void
    recordAttempt: (attempt: AiRunAttempt) => void
    setFailure: (phase: AiRunPhase, error: unknown) => void
    finish: (prompt_source: AiRunDiagnostics["prompt_source"]) => AiRunDiagnostics
  }
} {
  const started = Date.now()
  const diagnostics: AiRunDiagnostics = {
    shortcode: input.shortcode,
    provider: input.provider,
    model: input.model,
    prompt_source: "tanstack_ai",
    startedAt: new Date(started).toISOString(),
    finishedAt: "",
    durationMs: 0,
    steps: [],
    attempts: [],
  }

  const pushStep = (
    level: AiRunStepLevel,
    phase: AiRunPhase,
    message: string,
    detail?: Record<string, unknown>
  ) => {
    const step: AiRunStep = {
      phase,
      level,
      message,
      at: new Date().toISOString(),
      detail,
    }
    diagnostics.steps.push(step)
    const payload = detail ? ` ${JSON.stringify(detail)}` : ""
    const line = `${LOG_PREFIX} [${phase}] ${message}${payload}`
    if (level === "error") console.error(line)
    else if (level === "warn") console.warn(line)
    else console.info(line)
  }

  return {
    diagnostics,
    log: {
      info: (phase, message, detail) => pushStep("info", phase, message, detail),
      warn: (phase, message, detail) => pushStep("warn", phase, message, detail),
      error: (phase, message, detail) => pushStep("error", phase, message, detail),
      recordAttempt: (attempt) => {
        diagnostics.attempts.push(attempt)
      },
      setFailure: (phase, error) => {
        const { message, detail } = serializeError(error)
        diagnostics.failure = { phase, message }
        pushStep("error", phase, message, detail)
      },
      finish: (prompt_source) => {
        diagnostics.prompt_source = prompt_source
        diagnostics.finishedAt = new Date().toISOString()
        diagnostics.durationMs = Date.now() - started
        console.info(
          `${LOG_PREFIX} finished shortcode=${input.shortcode} source=${prompt_source} durationMs=${diagnostics.durationMs}`
        )
        return diagnostics
      },
    },
  }
}

export function parseAiRunDiagnostics(raw: string | null | undefined): AiRunDiagnostics | null {
  if (!raw) return null
  try {
    return JSON.parse(raw) as AiRunDiagnostics
  } catch {
    return null
  }
}

export function summarizeDiagnostics(diagnostics: AiRunDiagnostics | null): string | null {
  if (!diagnostics) return null
  if (diagnostics.prompt_source === "template_fallback") {
    return diagnostics.failure?.message ?? "AI prompt generation failed; template fallback was used."
  }
  return null
}

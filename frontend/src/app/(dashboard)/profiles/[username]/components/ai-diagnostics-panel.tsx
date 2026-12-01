"use client"

import { AlertCircle } from "lucide-react"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui"
import {
  parseAiRunDiagnostics,
  summarizeDiagnostics,
  type AiRunDiagnostics,
  type AiRunStep,
} from "@/lib/ai/observability"

type AiDiagnosticsPanelProps = {
  diagnostics: AiRunDiagnostics | null
  warning?: string | null
  className?: string
}

const levelClass: Record<AiRunStep["level"], string> = {
  info: "text-muted-foreground",
  warn: "text-amber-600 dark:text-amber-400",
  error: "text-destructive",
}

export const AiDiagnosticsPanel = ({
  diagnostics,
  warning,
  className,
}: AiDiagnosticsPanelProps) => {
  if (!diagnostics && !warning) return null

  const summary = warning ?? summarizeDiagnostics(diagnostics)
  const isFallback = diagnostics?.prompt_source === "template_fallback"

  return (
    <Alert
      variant={isFallback ? "destructive" : "default"}
      className={className ?? "border-border/80 bg-surface-2/60"}
    >
      <AlertCircle />
      <AlertTitle>
        {isFallback ? "Template fallback used" : "Generation diagnostics"}
      </AlertTitle>
      <AlertDescription className="space-y-3">
        {summary ? <p>{summary}</p> : null}

        {diagnostics ? (
          <>
            <div className="flex flex-wrap gap-2 text-xs">
              <span className="rounded-full border border-border px-2 py-0.5 font-mono">
                {diagnostics.durationMs}ms
              </span>
              {diagnostics.failure ? (
                <span className="rounded-full border border-border px-2 py-0.5 font-mono">
                  failed at {diagnostics.failure.phase}
                </span>
              ) : null}
            </div>

            {diagnostics.attempts.length > 0 ? (
              <div className="space-y-1">
                <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  Attempts
                </p>
                <ul className="space-y-1 text-xs">
                  {diagnostics.attempts.map((attempt) => (
                    <li key={attempt.method} className="font-mono">
                      {attempt.method}: {attempt.ok ? "ok" : "failed"}
                      {attempt.durationMs != null ? ` (${attempt.durationMs}ms)` : ""}
                      {attempt.error ? ` — ${attempt.error}` : ""}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            {diagnostics.steps.length > 0 ? (
              <details className="rounded-md border border-border/70 bg-canvas/60 p-2">
                <summary className="cursor-pointer text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  Step log ({diagnostics.steps.length})
                </summary>
                <ul className="mt-2 max-h-40 space-y-1 overflow-auto text-xs">
                  {diagnostics.steps.map((step, index) => (
                    <li key={`${step.at}-${index}`} className={levelClass[step.level]}>
                      <span className="font-mono">[{step.phase}]</span> {step.message}
                    </li>
                  ))}
                </ul>
              </details>
            ) : null}
          </>
        ) : null}
      </AlertDescription>
    </Alert>
  )
}

export function resolvePromptDiagnostics(input: {
  diagnostics?: AiRunDiagnostics | null
  diagnosticsJson?: string | null
  warning?: string | null
  error?: string | null
}): { diagnostics: AiRunDiagnostics | null; warning: string | null } {
  const diagnostics =
    input.diagnostics ?? parseAiRunDiagnostics(input.diagnosticsJson ?? null)
  const warning =
    input.warning ??
    input.error ??
    summarizeDiagnostics(diagnostics)
  return { diagnostics, warning }
}

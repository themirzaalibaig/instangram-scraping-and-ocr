"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"

import { ENDPOINTS, QUERY_KEYS } from "@/constants"
import { apiClient } from "@/lib/axios"
import type { AiProviderConnection, McpServerConfig } from "@/lib/ai/types"
import type { AiRunDiagnostics } from "@/lib/ai/observability"
import type { AiJob } from "@/types"

type PromptResponse = {
  success: boolean
  plan: {
    image_prompt: string
    negative?: string
    attach: string[]
    overlay_logo: boolean
    overlay_position: string
  }
  prompt_source: string
  provider: string
  model: string
  job_id: number
  warning?: string | null
  diagnostics?: AiRunDiagnostics
  error?: string
}

type ImageResponse = {
  success: boolean
  plan?: PromptResponse["plan"]
  job_id?: number
  output_paths?: string[]
  error?: string
}

type ModelCapabilities = {
  success: boolean
  text: Record<string, unknown>
  image: Record<string, unknown>
  mcp: Record<string, unknown>
  catalogs?: Record<string, unknown>
}

export const useAiJobs = (shortcode?: string) =>
  useQuery({
    queryKey: QUERY_KEYS.AI_JOBS(shortcode),
    queryFn: async () => {
      const params = shortcode ? { shortcode } : undefined
      const { data } = await apiClient.get<AiJob[]>(ENDPOINTS.AI_JOBS, { params })
      return data
    },
  })

export const useAiCoverage = (username: string | undefined) =>
  useQuery({
    queryKey: QUERY_KEYS.AI_COVERAGE(username ?? ""),
    enabled: Boolean(username),
    queryFn: async () => {
      const { data } = await apiClient.get(ENDPOINTS.AI_COVERAGE, {
        params: { username },
      })
      return data as { username: string; shortcodes: Record<string, { job_id: number; output_count: number }> }
    },
  })

export const useAiModelCapabilities = () =>
  useQuery({
    queryKey: QUERY_KEYS.AI_MODELS,
    queryFn: async () => {
      const res = await fetch("/api/ai/models")
      if (!res.ok) throw new Error("Failed to load model capabilities")
      return res.json() as Promise<ModelCapabilities>
    },
  })

export const useGeneratePrompt = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (shortcode: string) => {
      const res = await fetch(`/api/ai/prompt/${shortcode}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ save_job: true }),
      })
      const data = (await res.json()) as PromptResponse
      if (!res.ok || !data.success) {
        throw new Error(data.error ?? "Prompt generation failed")
      }
      return data
    },
    onSuccess: (_data, shortcode) => {
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.AI_JOBS(shortcode) })
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.AI_JOBS() })
    },
  })
}

export const useGenerateImage = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (input: { shortcode: string; plan?: PromptResponse["plan"] }) => {
      const res = await fetch(`/api/ai/image/${input.shortcode}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan: input.plan }),
      })
      const data = (await res.json()) as ImageResponse
      if (!res.ok || !data.success) {
        throw new Error(data.error ?? "Image generation failed")
      }
      return data
    },
    onSuccess: (_data, input) => {
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.AI_JOBS(input.shortcode) })
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.AI_JOBS() })
    },
  })
}

export const useTestMcp = () =>
  useMutation({
    mutationFn: async (server?: McpServerConfig) => {
      const res = await fetch("/api/ai/mcp/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(server ? { server } : {}),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? "MCP test failed")
      return data as {
        success: boolean
        results: Array<{ name: string; ok: boolean; toolCount?: number; error?: string }>
      }
    },
  })

export const useTestAiConnection = () =>
  useMutation({
    mutationFn: async (connection: AiProviderConnection) => {
      const res = await fetch("/api/ai/test-connection", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ connection }),
      })
      const data = (await res.json()) as {
        ok: boolean
        message: string
        latencyMs?: number
        structuredOk?: boolean
        structuredMessage?: string
      }
      if (!res.ok || !data.ok) {
        throw new Error(data.message ?? "Connection test failed")
      }
      return data
    },
  })

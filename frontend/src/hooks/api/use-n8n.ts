import { useApi } from "@/hooks/use-api"
import { ENV } from "@/config/env-config"
import type { N8nGuide, N8nPostConfig } from "@/types/n8n"

export const useN8nGuide = () =>
  useApi<N8nGuide>({
    queryKey: ["n8n", "guide"],
    url: `${ENV.API_URL}/api/n8n/guide`,
  })

export const useN8nPostConfig = (shortcode: string | null) =>
  useApi<N8nPostConfig>({
    queryKey: ["n8n", "config", shortcode],
    url: `${ENV.API_URL}/api/n8n/config/${shortcode}`,
    enabled: Boolean(shortcode),
  })

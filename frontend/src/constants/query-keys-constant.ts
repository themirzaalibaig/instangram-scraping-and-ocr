export const QUERY_KEYS = {
  PROFILES: ["profiles"] as const,
  POSTS: (filters?: { username?: string; type?: string; q?: string; status?: string }) =>
    ["posts", filters ?? {}] as const,
  STATUS: ["scraper-status"] as const,
  LOGS: ["scraper-logs"] as const,
  WEBBRIDGE: ["webbridge-status"] as const,
  SETTINGS: ["settings"] as const,
  JOBS: ["scrape-jobs"] as const,
  AI_JOBS: (shortcode?: string) => ["ai-jobs", shortcode ?? "all"] as const,
  AI_COVERAGE: (username: string) => ["ai-coverage", username] as const,
  AI_MODELS: ["ai-models"] as const,
  BRAND_STATS: ["brand-stats"] as const,
  BRAND_POSTS: (status?: string) => ["brand-posts", status ?? "all"] as const,
  BRAND_KIT: ["brand-kit"] as const,
} as const

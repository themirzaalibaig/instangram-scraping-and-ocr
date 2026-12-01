import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { ENDPOINTS, QUERY_KEYS } from "@/constants"
import { apiClient } from "@/lib/axios"
import type { AppSettings, ScrapeJob, WebBridgeStatus } from "@/types"

export const useWebBridgeStatus = () =>
  useQuery<WebBridgeStatus>({
    queryKey: QUERY_KEYS.WEBBRIDGE,
    queryFn: async () => {
      const { data } = await apiClient.get<WebBridgeStatus>(ENDPOINTS.WEBBRIDGE_STATUS)
      return data
    },
    refetchInterval: 15000,
  })

export const useCancelScrape = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async () => {
      const { data } = await apiClient.post(ENDPOINTS.SCRAPE_CANCEL)
      return data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.STATUS })
      toast.success("Scrape cancellation requested")
    },
    onError: () => toast.error("No active scrape to cancel"),
  })
}

export const useRetryBlanks = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (username: string) => {
      const { data } = await apiClient.post(ENDPOINTS.POSTS_RETRY_BLANKS, null, {
        params: { username },
      })
      return data as { reset_count: number }
    },
    onSuccess: (data, username) => {
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.POSTS({ username }) })
      toast.success(`Reset ${data.reset_count} reel(s) for re-screenshot`)
    },
    onError: () => toast.error("Failed to reset blank reels"),
  })
}

export const useSettings = () =>
  useQuery<AppSettings>({
    queryKey: QUERY_KEYS.SETTINGS,
    queryFn: async () => {
      const { data } = await apiClient.get<AppSettings>(ENDPOINTS.SETTINGS)
      return data
    },
  })

export const useUpdateSettings = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (updates: Partial<AppSettings>) => {
      const { data } = await apiClient.patch<AppSettings>(ENDPOINTS.SETTINGS, updates)
      return data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.SETTINGS })
      toast.success("Settings saved")
    },
    onError: () => toast.error("Failed to save settings"),
  })
}

export const useScrapeJobs = () =>
  useQuery<ScrapeJob[]>({
    queryKey: QUERY_KEYS.JOBS,
    queryFn: async () => {
      const { data } = await apiClient.get<ScrapeJob[]>(ENDPOINTS.JOBS)
      return data
    },
    refetchInterval: 10000,
  })

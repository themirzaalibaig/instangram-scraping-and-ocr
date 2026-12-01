import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { ENDPOINTS, QUERY_KEYS } from "@/constants"
import { apiClient } from "@/lib/axios"
import type { Profile, ScraperStatus } from "@/types"

export const useProfiles = () => {
  return useQuery<Profile[]>({
    queryKey: QUERY_KEYS.PROFILES,
    queryFn: async () => {
      const { data } = await apiClient.get<Profile[]>(ENDPOINTS.PROFILES)
      return data
    },
  })
}

export const useScraperStatus = () => {
  return useQuery<ScraperStatus>({
    queryKey: QUERY_KEYS.STATUS,
    queryFn: async () => {
      const { data } = await apiClient.get<ScraperStatus>(ENDPOINTS.STATUS)
      return {
        ...data,
        current_post: data.current_post ?? 0,
        total_posts: data.total_posts ?? 0,
        phase: data.phase ?? "idle",
        job_id: data.job_id ?? null,
        cancel_requested: data.cancel_requested ?? false,
      }
    },
    refetchInterval: 3000,
  })
}

export const useAddProfile = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (username: string) => {
      const { data } = await apiClient.post(ENDPOINTS.PROFILES, { username })
      return data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.PROFILES })
      toast.success("Profile added")
    },
    onError: () => toast.error("Failed to add profile"),
  })
}

export const useDeleteProfile = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (username: string) => {
      await apiClient.delete(`${ENDPOINTS.PROFILES}/${username}`)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.PROFILES })
      toast.success("Profile deleted")
    },
    onError: () => toast.error("Failed to delete profile"),
  })
}

export const useTriggerScrape = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (username?: string) => {
      const { data } = await apiClient.post(ENDPOINTS.SCRAPE, username ? { username } : {})
      return data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.STATUS })
      toast.success("Scrape started")
    },
    onError: (err: { response?: { status?: number } }) => {
      if (err.response?.status === 409) {
        toast.error("A scrape is already in progress")
      } else {
        toast.error("Failed to start scrape")
      }
    },
  })
}

export const useSeedProfiles = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async () => {
      const { data } = await apiClient.post(ENDPOINTS.SEED)
      return data
    },
    onSuccess: (data: { added?: number }) => {
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.PROFILES })
      toast.success(`Seeded ${data.added ?? 0} profiles`)
    },
    onError: () => toast.error("Failed to seed profiles"),
  })
}

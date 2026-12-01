"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"

import { ENDPOINTS, QUERY_KEYS } from "@/constants"
import { apiClient } from "@/lib/axios"
import type { BrandPost, BrandStats } from "@/types"

export const useBrandStats = () =>
  useQuery({
    queryKey: QUERY_KEYS.BRAND_STATS,
    queryFn: async () => {
      const { data } = await apiClient.get<BrandStats>(ENDPOINTS.BRAND_STATS)
      return data
    },
  })

export const useBrandPosts = (status?: string) =>
  useQuery({
    queryKey: QUERY_KEYS.BRAND_POSTS(status),
    queryFn: async () => {
      const { data } = await apiClient.get<BrandPost[]>(ENDPOINTS.BRAND_POSTS, {
        params: status ? { status } : undefined,
      })
      return data
    },
  })

export const useBrandKit = () =>
  useQuery({
    queryKey: QUERY_KEYS.BRAND_KIT,
    queryFn: async () => {
      const { data } = await apiClient.get<Record<string, unknown>>(ENDPOINTS.BRAND_KIT)
      return data
    },
  })

export const useGenerateBrandImage = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (postId: number) => {
      const { data } = await apiClient.post<{ success: boolean; post: BrandPost }>(
        ENDPOINTS.BRAND_POST_GENERATE(postId)
      )
      return data
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.BRAND_POSTS() })
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.BRAND_STATS })
    },
  })
}

export const useDispatchBrandPost = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (postId: number) => {
      const { data } = await apiClient.post(ENDPOINTS.BRAND_POST_DISPATCH(postId))
      return data
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.BRAND_POSTS() })
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.BRAND_STATS })
    },
  })
}

export const useClaimBrandPost = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (input: { postId: number; n8n_execution_id?: string }) => {
      const { data } = await apiClient.post(ENDPOINTS.BRAND_POST_CLAIM(input.postId), {
        n8n_execution_id: input.n8n_execution_id,
      })
      return data
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.BRAND_POSTS() })
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.BRAND_STATS })
    },
  })
}

export const useMarkBrandUploaded = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (input: {
      postId: number
      platform?: string
      platform_post_id?: string
      n8n_execution_id?: string
    }) => {
      const { data } = await apiClient.post(ENDPOINTS.BRAND_POST_UPLOADED(input.postId), {
        platform: input.platform,
        platform_post_id: input.platform_post_id,
        n8n_execution_id: input.n8n_execution_id,
      })
      return data
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.BRAND_POSTS() })
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.BRAND_STATS })
    },
  })
}

export const useBrandRefill = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (count: number = 5) => {
      const { data } = await apiClient.post(ENDPOINTS.BRAND_REFILL, { count })
      return data
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.BRAND_POSTS() })
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.BRAND_STATS })
    },
  })
}

export const useBrandDailyRun = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async () => {
      const { data } = await apiClient.post(ENDPOINTS.BRAND_DAILY_RUN, {
        generate: true,
        dispatch: true,
      })
      return data
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.BRAND_POSTS() })
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.BRAND_STATS })
    },
  })
}

export const useBrandEnsureQueue = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async () => {
      const { data } = await apiClient.post(ENDPOINTS.BRAND_ENSURE_QUEUE)
      return data
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.BRAND_POSTS() })
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.BRAND_STATS })
    },
  })
}

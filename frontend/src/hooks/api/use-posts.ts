import { useQuery } from "@tanstack/react-query"
import { ENDPOINTS, QUERY_KEYS } from "@/constants"
import { apiClient } from "@/lib/axios"
import type { Post } from "@/types"

type UsePostsParams = {
  username?: string
  type?: string
  q?: string
  status?: string
  limit?: number
}

export const usePosts = ({ username, type, q, status, limit = 50 }: UsePostsParams = {}) => {
  return useQuery<Post[]>({
    queryKey: QUERY_KEYS.POSTS({ username, type, q, status }),
    queryFn: async () => {
      const { data } = await apiClient.get<Post[]>(ENDPOINTS.POSTS, {
        params: { username, type, q, status, limit },
      })
      return data
    },
  })
}

export const useLogs = () => {
  return useQuery<string[]>({
    queryKey: QUERY_KEYS.LOGS,
    queryFn: async () => {
      const { data } = await apiClient.get<string[]>(ENDPOINTS.LOGS)
      return data
    },
    refetchInterval: 5000,
  })
}

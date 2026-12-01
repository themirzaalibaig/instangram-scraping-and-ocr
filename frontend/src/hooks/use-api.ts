import { useQuery, type UseQueryOptions } from "@tanstack/react-query"
import { apiClient } from "@/lib"

type UseApiOptions<T> = Omit<UseQueryOptions<T>, "queryKey" | "queryFn"> & {
  queryKey: readonly unknown[]
  url: string
}

export const useApi = <T>({ queryKey, url, ...options }: UseApiOptions<T>) => {
  return useQuery<T>({
    queryKey,
    queryFn: async () => {
      const { data } = await apiClient.get<T>(url)
      return data
    },
    ...options,
  })
}

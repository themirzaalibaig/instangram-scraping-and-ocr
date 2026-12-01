import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { ENDPOINTS } from "@/constants"
import { apiClient } from "@/lib/axios"

export type BrandAssetKind = "logo" | "character" | "pattern"

export type BrandAssetEntry = {
  filename: string | null
  url: string | null
  exists: boolean
}

export type BrandAssetsResponse = {
  manifest: Record<BrandAssetKind, string | null>
  assets: Record<BrandAssetKind, BrandAssetEntry>
}

export const useBrandAssets = () =>
  useQuery<BrandAssetsResponse>({
    queryKey: ["brand-assets"],
    queryFn: async () => {
      const { data } = await apiClient.get<BrandAssetsResponse>(ENDPOINTS.BRAND_ASSETS)
      return data
    },
  })

export const useUploadBrandAsset = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ kind, file }: { kind: BrandAssetKind; file: File }) => {
      const form = new FormData()
      form.append("file", file)
      const { data } = await apiClient.post(`${ENDPOINTS.BRAND_ASSETS}/${kind}`, form, {
        headers: { "Content-Type": "multipart/form-data" },
      })
      return data
    },
    onSuccess: (_data, vars) => {
      queryClient.invalidateQueries({ queryKey: ["brand-assets"] })
      toast.success(`${vars.kind} uploaded`)
    },
    onError: () => toast.error("Failed to upload brand asset"),
  })
}

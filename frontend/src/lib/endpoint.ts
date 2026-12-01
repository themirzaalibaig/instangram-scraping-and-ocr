import { ENV } from "@/config/env-config"

export const buildEndpoint = (path: string) => {
  const normalized = path.startsWith("/") ? path : `/${path}`
  return `${ENV.API_URL}${normalized}`
}

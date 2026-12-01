const SERVER_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000"
const API_VERSION = process.env.NEXT_PUBLIC_API_VERSION ?? ""
const mediaStorage =
  process.env.NEXT_PUBLIC_MEDIA_STORAGE ?? `${SERVER_URL}/screenshots/`

const serverBase = SERVER_URL.endsWith("/") ? SERVER_URL.slice(0, -1) : SERVER_URL

export const ENV = {
  APP_NAME: process.env.NEXT_PUBLIC_APP_NAME ?? "Mirza Instagram Scraper",
  APP_URL: process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000",
  SERVER_URL,
  API_VERSION,
  API_URL: API_VERSION ? `${SERVER_URL}/api/${API_VERSION}` : SERVER_URL,
  WS_URL: process.env.NEXT_PUBLIC_WS_URL ?? "ws://localhost:8000/ws",
  IMAGE_BASE_URL: mediaStorage.endsWith("/") ? mediaStorage : `${mediaStorage}/`,
} as const

/** Resolve screenshot or AI output paths to a full backend URL. */
export const mediaUrl = (path: string): string => {
  if (path.startsWith("http://") || path.startsWith("https://")) return path
  if (path.startsWith("/ai_outputs/")) return `${serverBase}${path}`
  if (path.startsWith("/brand_assets/")) return `${serverBase}${path}`
  if (path.startsWith("/brand_outputs/")) return `${serverBase}${path}`
  const rel = path.startsWith("/") ? path.slice(1) : path
  return `${ENV.IMAGE_BASE_URL}${rel}`
}

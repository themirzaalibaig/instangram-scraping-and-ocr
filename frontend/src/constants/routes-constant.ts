export const ROUTES = {
  HOME: "/",
  PROFILES: "/profiles",
  PROFILE_DETAIL: (username: string) => `/profiles/${username}`,
  ACTIVITY: "/activity",
  N8N: "/n8n",
  SETTINGS: "/settings",
  JOBS: "/jobs",
  BRAND: "/brand",
} as const

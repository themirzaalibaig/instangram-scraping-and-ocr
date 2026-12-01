import type { NextConfig } from "next"

const nextConfig: NextConfig = {
  reactStrictMode: true,
  images: {
    remotePatterns: [
      { protocol: "http", hostname: "localhost", port: "8000", pathname: "/screenshots/**" },
      { protocol: "http", hostname: "localhost", port: "8000", pathname: "/ai_outputs/**" },
      { protocol: "http", hostname: "localhost", port: "8000", pathname: "/brand_assets/**" },
      { protocol: "https", hostname: "**.fbcdn.net" },
      { protocol: "https", hostname: "**.cdninstagram.com" },
    ],
  },
}

export default nextConfig

import type { Metadata } from "next"
import { Inter, Geist_Mono } from "next/font/google"
import { AppProviders } from "@/components/providers"
import { ENV } from "@/config/env-config"
import "./globals.css"

const inter = Inter({
  variable: "--font-sans",
  subsets: ["latin"],
  display: "swap",
})

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
})

export const metadata: Metadata = {
  title: ENV.APP_NAME,
  description: "Scrape Instagram profiles, posts, and reels with Kimi WebBridge + OCR",
  icons: { icon: "/mirza-logo.svg" },
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${inter.variable} ${geistMono.variable} dark h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-background text-foreground">
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  )
}

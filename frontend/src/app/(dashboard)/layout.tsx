import { AppHeader } from "@/components/header"
import { ScrapeProgressBar } from "@/components/common"

export default function AppShellLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <AppHeader />
      <ScrapeProgressBar />
      <main className="flex-1 bg-background">{children}</main>
    </>
  )
}

import { ENV } from "@/config/env-config"

export const Footer = () => {
  return (
    <footer className="border-t border-border bg-background">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-center px-4 text-sm text-muted-foreground">
        &copy; {new Date().getFullYear()} {ENV.APP_NAME}
      </div>
    </footer>
  )
}

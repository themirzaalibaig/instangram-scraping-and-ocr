import Link from "next/link"
import { Button } from "@/components/ui"
import { ROUTES } from "@/constants"

export default function NotFoundPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-background px-4">
      <h1 className="text-4xl font-semibold text-foreground">404</h1>
      <p className="text-muted-foreground">Page not found.</p>
      <Button asChild>
        <Link href={ROUTES.HOME}>Go to Dashboard</Link>
      </Button>
    </div>
  )
}

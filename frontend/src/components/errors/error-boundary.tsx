"use client"

import { ErrorBoundary as ReactErrorBoundary } from "react-error-boundary"
import { Button } from "@/components/ui"

type ErrorBoundaryProps = {
  children: React.ReactNode
}

const ErrorFallback = ({ resetErrorBoundary }: { resetErrorBoundary: () => void }) => {
  return (
    <div className="flex min-h-[200px] flex-col items-center justify-center gap-4 p-6">
      <p className="text-muted-foreground">Something went wrong.</p>
      <Button onClick={resetErrorBoundary}>Try again</Button>
    </div>
  )
}

export const ErrorBoundary = ({ children }: ErrorBoundaryProps) => {
  return (
    <ReactErrorBoundary FallbackComponent={ErrorFallback}>{children}</ReactErrorBoundary>
  )
}

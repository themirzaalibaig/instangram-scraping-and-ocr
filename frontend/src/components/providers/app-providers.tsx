"use client"

import { Provider } from "react-redux"
import { PersistGate } from "redux-persist/integration/react"
import { QueryClientProvider } from "@tanstack/react-query"
import { ReactQueryDevtools } from "@tanstack/react-query-devtools"
import { ThemeProvider } from "next-themes"
import { Toaster } from "sonner"
import { TooltipProvider } from "@/components/ui"
import { useScraperSocket } from "@/hooks"
import { persistor, store } from "@/redux"
import { queryClient } from "@/query"

type AppProvidersProps = {
  children: React.ReactNode
}

const SocketBridge = ({ children }: { children: React.ReactNode }) => {
  useScraperSocket()
  return <>{children}</>
}

export const AppProviders = ({ children }: AppProvidersProps) => {
  return (
    <Provider store={store}>
      <PersistGate loading={null} persistor={persistor}>
        <QueryClientProvider client={queryClient}>
          <ThemeProvider attribute="class" defaultTheme="dark" forcedTheme="dark" enableSystem={false}>
            <TooltipProvider>
              <SocketBridge>
                {children}
                <Toaster richColors position="top-right" />
              </SocketBridge>
            </TooltipProvider>
          </ThemeProvider>
          <ReactQueryDevtools initialIsOpen={false} />
        </QueryClientProvider>
      </PersistGate>
    </Provider>
  )
}

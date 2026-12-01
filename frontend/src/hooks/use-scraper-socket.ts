"use client"

import { useEffect } from "react"
import { useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { ENV } from "@/config/env-config"
import { QUERY_KEYS } from "@/constants"
import type { WsEvent } from "@/types"

export const useScraperSocket = () => {
  const queryClient = useQueryClient()

  useEffect(() => {
    let ws: WebSocket | null = null
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null

    const connect = () => {
      ws = new WebSocket(ENV.WS_URL)

      ws.onmessage = (event) => {
        try {
          const payload = JSON.parse(event.data) as WsEvent
          switch (payload.event) {
            case "status":
              queryClient.setQueryData(QUERY_KEYS.STATUS, payload.data)
              break
            case "profile_update":
              queryClient.invalidateQueries({ queryKey: QUERY_KEYS.PROFILES })
              break
            case "post_update":
              queryClient.invalidateQueries({ queryKey: ["posts"] })
              break
            case "log": {
              const msg = String(payload.data.message ?? "")
              const level = String(payload.data.level ?? "info")
              if (level === "error") toast.error(msg)
              queryClient.invalidateQueries({ queryKey: QUERY_KEYS.LOGS })
              break
            }
            default:
              break
          }
        } catch {
          // ignore malformed messages
        }
      }

      ws.onclose = () => {
        reconnectTimer = setTimeout(connect, 3000)
      }
    }

    connect()

    return () => {
      if (reconnectTimer) clearTimeout(reconnectTimer)
      ws?.close()
    }
  }, [queryClient])
}

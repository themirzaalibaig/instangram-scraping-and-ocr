"use client"

import { useState } from "react"
import { Loader2, PlugZap, Plus, Trash2 } from "lucide-react"
import { toast } from "sonner"

import {
  Alert,
  AlertDescription,
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Switch,
} from "@/components/ui"
import { useTestMcp } from "@/hooks"
import { createBlankMcpServer } from "@/lib/ai/mcp-config"
import type { McpServerConfig } from "@/lib/ai/types"

type McpServersPanelProps = {
  enabled: boolean
  servers: McpServerConfig[]
  onEnabledChange: (enabled: boolean) => void
  onServersChange: (servers: McpServerConfig[]) => void
}

type TestState = Record<string, { ok: boolean; message: string } | "loading">

export const McpServersPanel = ({
  enabled,
  servers,
  onEnabledChange,
  onServersChange,
}: McpServersPanelProps) => {
  const testMcp = useTestMcp()
  const [testState, setTestState] = useState<TestState>({})

  const updateServer = (id: string, patch: Partial<McpServerConfig>) => {
    onServersChange(servers.map((s) => (s.id === id ? { ...s, ...patch } : s)))
  }

  const removeServer = (id: string) => {
    onServersChange(servers.filter((s) => s.id !== id))
  }

  const addServer = () => {
    onServersChange([...servers, createBlankMcpServer()])
  }

  const testOne = async (server: McpServerConfig) => {
    if (!server.url.trim()) {
      toast.error("Enter a server URL first")
      return
    }
    setTestState((prev) => ({ ...prev, [server.id]: "loading" }))
    try {
      const result = await testMcp.mutateAsync(server)
      const row = result.results[0]
      if (row?.ok) {
        setTestState((prev) => ({
          ...prev,
          [server.id]: {
            ok: true,
            message: `${row.toolCount ?? 0} tools discovered`,
          },
        }))
        toast.success(`${server.name}: connected`)
      } else {
        throw new Error(row?.error ?? "Connection failed")
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : "Connection failed"
      setTestState((prev) => ({
        ...prev,
        [server.id]: { ok: false, message },
      }))
      toast.error(message)
    }
  }

  const testAll = async () => {
    const active = servers.filter((s) => s.enabled && s.url.trim())
    if (active.length === 0) {
      toast.error("Enable at least one MCP server with a URL")
      return
    }
    for (const server of active) {
      await testOne(server)
    }
  }

  return (
    <div className="space-y-6">
      <Card className="framer-card-flat border-border/80">
        <CardHeader className="flex flex-row items-center justify-between gap-3 space-y-0">
          <div>
            <CardTitle className="text-base">MCP during prompt generation</CardTitle>
            <CardDescription className="text-xs">
              Attach Model Context Protocol servers so the prompt model can call external tools.
            </CardDescription>
          </div>
          <div className="flex items-center gap-2">
            <Label htmlFor="mcp-enabled" className="text-xs text-muted-foreground">
              Enabled
            </Label>
            <Switch
              id="mcp-enabled"
              checked={enabled}
              onCheckedChange={onEnabledChange}
            />
          </div>
        </CardHeader>
      </Card>

      {!enabled ? (
        <Alert className="border-border/80 bg-canvas">
          <AlertDescription className="text-xs text-muted-foreground">
            MCP is disabled. Your servers stay saved but will not be used during prompt generation.
          </AlertDescription>
        </Alert>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm font-medium">Connections</p>
        <div className="flex gap-2">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            className="rounded-full"
            onClick={testAll}
            disabled={testMcp.isPending}
          >
            {testMcp.isPending ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <PlugZap className="size-4" />
            )}
            Test all enabled
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            className="rounded-full"
            onClick={addServer}
          >
            <Plus className="size-4" />
            Add server
          </Button>
        </div>
      </div>

      {servers.length === 0 ? (
        <Card className="framer-card-flat border-dashed">
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            No MCP servers yet. Add one to connect Context7, internal APIs, or other tool hosts.
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {servers.map((server) => {
            const test = testState[server.id]
            return (
              <Card key={server.id} className="framer-card-flat border-border/80">
                <CardHeader className="flex flex-row items-start justify-between gap-3 space-y-0 pb-3">
                  <div>
                    <CardTitle className="text-sm">{server.name}</CardTitle>
                    <CardDescription className="text-xs uppercase">{server.transport}</CardDescription>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="flex items-center gap-2">
                      <Label htmlFor={`mcp-on-${server.id}`} className="text-xs text-muted-foreground">
                        On
                      </Label>
                      <Switch
                        id={`mcp-on-${server.id}`}
                        checked={server.enabled}
                        onCheckedChange={(checked) => updateServer(server.id, { enabled: checked })}
                      />
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      className="text-muted-foreground hover:text-destructive"
                      onClick={() => removeServer(server.id)}
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  </div>
                </CardHeader>
                <CardContent className="grid gap-4 md:grid-cols-2">
                  <div className="space-y-2">
                    <Label>Name</Label>
                    <Input
                      className="framer-input"
                      value={server.name}
                      onChange={(e) => updateServer(server.id, { name: e.target.value })}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Transport</Label>
                    <Select
                      value={server.transport}
                      onValueChange={(value: "http" | "sse") =>
                        updateServer(server.id, { transport: value })
                      }
                    >
                      <SelectTrigger className="framer-input w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="http">HTTP (streamable)</SelectItem>
                        <SelectItem value="sse">SSE (legacy)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2 md:col-span-2">
                    <Label>Server URL</Label>
                    <Input
                      className="framer-input font-mono text-xs"
                      placeholder="https://mcp.example.com/mcp"
                      value={server.url}
                      onChange={(e) => updateServer(server.id, { url: e.target.value })}
                    />
                  </div>
                  <div className="space-y-2 md:col-span-2">
                    <Label>Bearer token (optional)</Label>
                    <Input
                      type="password"
                      className="framer-input"
                      placeholder="Sent as Authorization header"
                      value={server.authToken ?? ""}
                      onChange={(e) => updateServer(server.id, { authToken: e.target.value })}
                    />
                  </div>
                  <div className="flex flex-wrap items-center gap-2 md:col-span-2">
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      className="rounded-full"
                      disabled={test === "loading"}
                      onClick={() => testOne(server)}
                    >
                      {test === "loading" ? (
                        <Loader2 className="size-4 animate-spin" />
                      ) : (
                        <PlugZap className="size-4" />
                      )}
                      Test connection
                    </Button>
                    {test && test !== "loading" ? (
                      <Badge
                        variant={test.ok ? "secondary" : "destructive"}
                        className="rounded-full text-[10px]"
                      >
                        {test.message}
                      </Badge>
                    ) : null}
                  </div>
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}
    </div>
  )
}

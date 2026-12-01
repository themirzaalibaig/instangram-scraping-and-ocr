"use client"

import { useMemo, useState } from "react"
import { Loader2, PlugZap, Star, Trash2 } from "lucide-react"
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
  Separator,
  Switch,
} from "@/components/ui"
import { useAiModelCapabilities, useTestAiConnection } from "@/hooks"
import {
  createBlankConnection,
  providerOptionsForRole,
  removeConnection,
  setPrimaryConnection,
  type AiProviderRole,
} from "@/lib/ai/providers"
import type { AiProviderConnection } from "@/lib/ai/types"

type AiProvidersPanelProps = {
  connections: AiProviderConnection[]
  onChange: (connections: AiProviderConnection[]) => void
}

type TestState = Record<
  string,
  { ok: boolean; message: string; structuredOk?: boolean; structuredMessage?: string } | "loading"
>

export const AiProvidersPanel = ({ connections, onChange }: AiProvidersPanelProps) => {
  const { data: capabilities } = useAiModelCapabilities()
  const testConnection = useTestAiConnection()
  const [testState, setTestState] = useState<TestState>({})

  const textConnections = useMemo(
    () => connections.filter((c) => c.role === "text"),
    [connections]
  )
  const imageConnections = useMemo(
    () => connections.filter((c) => c.role === "image"),
    [connections]
  )

  const updateConnection = (id: string, patch: Partial<AiProviderConnection>) => {
    onChange(
      connections.map((c) => (c.id === id ? { ...c, ...patch } : c))
    )
  }

  const toggleEnabled = (id: string, enabled: boolean) => {
    updateConnection(id, { enabled })
  }

  const setPrimary = (id: string) => {
    onChange(setPrimaryConnection(connections, id))
  }

  const addConnection = (role: AiProviderRole) => {
    onChange([...connections, createBlankConnection(role)])
  }

  const deleteConnection = (id: string) => {
    onChange(removeConnection(connections, id))
  }

  const runTest = async (connection: AiProviderConnection) => {
    setTestState((prev) => ({ ...prev, [connection.id]: "loading" }))
    try {
      const result = await testConnection.mutateAsync(connection)
      setTestState((prev) => ({
        ...prev,
        [connection.id]: {
          ok: true,
          message: result.message,
          structuredOk: result.structuredOk,
          structuredMessage: result.structuredMessage,
        },
      }))
      if (result.structuredOk === false) {
        toast.warning(result.structuredMessage ?? "Structured prompt output not supported")
      } else {
        toast.success(`${connection.label}: connected`)
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : "Connection failed"
      setTestState((prev) => ({
        ...prev,
        [connection.id]: { ok: false, message },
      }))
      toast.error(message)
    }
  }

  const renderSection = (
    title: string,
    description: string,
    role: AiProviderRole,
    rows: AiProviderConnection[]
  ) => (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-medium">{title}</h3>
          <p className="text-xs text-muted-foreground">{description}</p>
        </div>
        <Button
          type="button"
          variant="secondary"
          size="sm"
          className="rounded-full"
          onClick={() => addConnection(role)}
        >
          Add provider
        </Button>
      </div>

      <div className="space-y-3">
        {rows.map((connection) => {
          const test = testState[connection.id]

          return (
            <Card key={connection.id} className="framer-card-flat border-border/80">
              <CardHeader className="flex flex-row items-start justify-between gap-3 space-y-0 pb-3">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <CardTitle className="text-sm">{connection.label}</CardTitle>
                    {connection.isPrimary ? (
                      <Badge variant="secondary" className="gap-1 rounded-full text-[10px]">
                        <Star className="size-3 fill-current" />
                        Primary
                      </Badge>
                    ) : null}
                    {!connection.enabled ? (
                      <Badge variant="outline" className="rounded-full text-[10px]">
                        Disabled
                      </Badge>
                    ) : null}
                  </div>
                  <CardDescription className="text-xs capitalize">
                    {connection.provider.replace("-", " ")} · {connection.role}
                  </CardDescription>
                </div>
                <div className="flex items-center gap-3">
                  <div className="flex items-center gap-2">
                    <Label htmlFor={`enabled-${connection.id}`} className="text-xs text-muted-foreground">
                      Enabled
                    </Label>
                    <Switch
                      id={`enabled-${connection.id}`}
                      checked={connection.enabled}
                      onCheckedChange={(checked) => toggleEnabled(connection.id, checked)}
                    />
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    className="text-muted-foreground hover:text-destructive"
                    onClick={() => deleteConnection(connection.id)}
                  >
                    <Trash2 className="size-4" />
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <Label>Display name</Label>
                  <Input
                    className="framer-input"
                    value={connection.label}
                    onChange={(e) => updateConnection(connection.id, { label: e.target.value })}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Provider</Label>
                  <Select
                    value={connection.provider}
                    onValueChange={(value) =>
                      updateConnection(connection.id, {
                        provider: value as AiProviderConnection["provider"],
                      })
                    }
                  >
                    <SelectTrigger className="framer-input w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {providerOptionsForRole(role).map((provider) => (
                        <SelectItem key={provider} value={provider}>
                          {provider}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor={`model-${connection.id}`}>Model ID</Label>
                  <Input
                    id={`model-${connection.id}`}
                    className="framer-input font-mono text-xs"
                    placeholder={
                      role === "text" ? "openai/gpt-4o-mini" : "dall-e-3"
                    }
                    value={connection.model}
                    onChange={(e) => updateConnection(connection.id, { model: e.target.value })}
                  />
                </div>
                <div className="space-y-2">
                  <Label>API key</Label>
                  <Input
                    type="password"
                    className="framer-input"
                    placeholder="Leave blank to use server env vars"
                    value={connection.apiKey}
                    onChange={(e) => updateConnection(connection.id, { apiKey: e.target.value })}
                  />
                </div>
                {["openai-compatible", "openai-codex", "anthropic", "google-antigravity", "cursor", "github-copilot"].includes(connection.provider) ? (
                  <div className="space-y-2 md:col-span-2">
                    <Label>Base URL</Label>
                    <Input
                      className="framer-input"
                      placeholder={
                        connection.provider === "openai-compatible"
                          ? "https://api.deepseek.com/v1"
                          : "http://localhost:4000/v1"
                      }
                      value={connection.baseUrl ?? ""}
                      onChange={(e) => updateConnection(connection.id, { baseUrl: e.target.value })}
                    />
                  </div>
                ) : null}
                {role === "image" ? (
                  <div className="space-y-2 md:col-span-2">
                    <Label>Image size</Label>
                    <Input
                      className="framer-input"
                      placeholder="1024x1024 or 16:9_2k"
                      value={connection.imageSize ?? ""}
                      onChange={(e) => updateConnection(connection.id, { imageSize: e.target.value })}
                    />
                  </div>
                ) : null}
                <div className="flex flex-wrap items-center gap-2 md:col-span-2">
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    className="rounded-full"
                    disabled={test === "loading"}
                    onClick={() => runTest(connection)}
                  >
                    {test === "loading" ? (
                      <Loader2 className="size-4 animate-spin" />
                    ) : (
                      <PlugZap className="size-4" />
                    )}
                    Test connection
                  </Button>
                  {!connection.isPrimary ? (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="rounded-full"
                      onClick={() => setPrimary(connection.id)}
                    >
                      Set as primary
                    </Button>
                  ) : null}
                  {test && test !== "loading" ? (
                    <>
                      <Badge
                        variant={test.ok ? "secondary" : "destructive"}
                        className="rounded-full text-[10px]"
                      >
                        {test.message}
                      </Badge>
                      {test.ok && test.structuredOk === false && test.structuredMessage ? (
                        <Badge
                          variant="outline"
                          className="rounded-full text-[10px] text-amber-600 dark:text-amber-400"
                        >
                          {test.structuredMessage}
                        </Badge>
                      ) : null}
                    </>
                  ) : null}
                </div>
              </CardContent>
            </Card>
          )
        })}
      </div>
    </div>
  )

  return (
    <div className="space-y-8">
      {capabilities?.text ? (
        <Alert className="border-border/80 bg-canvas">
          <AlertDescription className="text-xs text-muted-foreground">
            Active text: {String(capabilities.text.provider)}/{String(capabilities.text.model)} ·
            vision {capabilities.text.supportsVision ? "yes" : "no"} · key{" "}
            {capabilities.text.apiKeyPresent ? "present" : "missing"}
          </AlertDescription>
        </Alert>
      ) : null}

      {renderSection(
        "Text providers",
        "Configure multiple LLM providers. Enable the ones you use and mark one as primary for prompt generation.",
        "text",
        textConnections
      )}

      <Separator />

      {renderSection(
        "Image providers",
        "Optional image generation providers. Disabled providers stay configured but are not used.",
        "image",
        imageConnections
      )}
    </div>
  )
}

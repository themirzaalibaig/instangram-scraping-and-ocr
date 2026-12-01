"use client"

import { useEffect, useMemo, useState } from "react"
import Image from "next/image"
import {
  Alert,
  AlertDescription,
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
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  Textarea,
} from "@/components/ui"
import { PageShell } from "@/components/common"
import { mediaUrl } from "@/config/env-config"
import { useBrandAssets, useSettings, useUpdateSettings, useUploadBrandAsset } from "@/hooks"
import type { BrandAssetKind } from "@/hooks/api/use-brand-assets"
import type { AppSettings } from "@/types"
import { parseMcpServers, serializeMcpServers } from "@/lib/ai/mcp-config"
import {
  parseProviderConnections,
  serializeProviderConnections,
  syncLegacyFieldsFromConnections,
} from "@/lib/ai/providers"
import type { AiSettings, AiProviderConnection, McpServerConfig } from "@/lib/ai/types"

import { AiProvidersPanel } from "./ai-providers-panel"
import { McpServersPanel } from "./mcp-servers-panel"

export const SettingsView = () => {
  const { data: settings, isLoading } = useSettings()
  const { data: brandAssets } = useBrandAssets()
  const updateSettings = useUpdateSettings()
  const uploadBrandAsset = useUploadBrandAsset()
  const [form, setForm] = useState<Partial<AppSettings>>({})
  const [connections, setConnections] = useState<AiProviderConnection[]>([])
  const [mcpServers, setMcpServers] = useState<McpServerConfig[]>([])

  useEffect(() => {
    if (!settings) return
    setForm(settings)
    setConnections(parseProviderConnections(settings.ai_providers_json, settings as AiSettings))
    setMcpServers(parseMcpServers(settings.ai_mcp_servers_json))
  }, [settings])

  const set = (key: keyof AppSettings, value: string | boolean | number) => {
    const numKeys: (keyof AppSettings)[] = [
      "scrape_scroll_count",
      "scrape_scroll_idle_max",
      "scrape_scroll_wait",
      "reel_screenshot_wait",
      "post_screenshot_wait",
      "tab_focus_wait",
      "brand_flow_wait_seconds",
      "brand_queue_min_pending",
      "brand_refill_batch_size",
      "brand_daily_hour_utc",
    ]
    setForm((prev) => ({
      ...prev,
      [key]:
        typeof value === "string" && numKeys.includes(key) && value.trim() !== ""
          ? Number(value)
          : value,
    }))
  }

  const onSave = () => {
    const payload = syncLegacyFieldsFromConnections(form as Partial<AiSettings>, connections)
    updateSettings.mutate({
      ...payload,
      ai_mcp_servers_json: serializeMcpServers(mcpServers),
    })
  }

  const onUploadAsset = (kind: BrandAssetKind, file: File | undefined) => {
    if (!file) return
    uploadBrandAsset.mutate({ kind, file })
  }

  const assetKinds: { kind: BrandAssetKind; label: string; hint: string }[] = useMemo(
    () => [
      { kind: "logo", label: "Logo", hint: "Optional overlay on generated images" },
      { kind: "character", label: "Character sheet", hint: "Reference for prompt/image generation" },
      { kind: "pattern", label: "Pattern", hint: "Optional brand texture reference" },
    ],
    []
  )

  if (isLoading || !settings) {
    return (
      <PageShell title="Settings" description="Loading configuration...">
        <div />
      </PageShell>
    )
  }

  const scraperFields: { key: keyof AppSettings; label: string; step?: string }[] = [
    { key: "scrape_scroll_count", label: "Max scroll iterations" },
    { key: "scrape_scroll_idle_max", label: "Idle scrolls before stop" },
    { key: "scrape_scroll_wait", label: "Scroll wait (seconds)", step: "0.1" },
    { key: "reel_screenshot_wait", label: "Reel screenshot wait (seconds)", step: "0.1" },
    { key: "post_screenshot_wait", label: "Post screenshot wait (seconds)", step: "0.1" },
    { key: "tab_focus_wait", label: "Tab focus wait (seconds)", step: "0.1" },
  ]

  return (
    <PageShell
      title="Settings"
      description="Scraper, AI providers, MCP tools, brand prompts, and reference assets."
      action={
        <Button className="framer-pill-primary" onClick={onSave} disabled={updateSettings.isPending}>
          Save settings
        </Button>
      }
    >
      <Tabs defaultValue="general" className="w-full">
        <TabsList
          variant="line"
          className="h-auto w-full justify-start gap-0 border-b border-border bg-transparent p-0"
        >
          <TabsTrigger
            value="general"
            className="rounded-none px-4 py-2.5 after:bottom-0 data-[state=active]:bg-transparent"
          >
            General
          </TabsTrigger>
          <TabsTrigger
            value="brand"
            className="rounded-none px-4 py-2.5 after:bottom-0 data-[state=active]:bg-transparent"
          >
            Brand & prompts
          </TabsTrigger>
          <TabsTrigger
            value="providers"
            className="rounded-none px-4 py-2.5 after:bottom-0 data-[state=active]:bg-transparent"
          >
            AI providers
          </TabsTrigger>
          <TabsTrigger
            value="mcp"
            className="rounded-none px-4 py-2.5 after:bottom-0 data-[state=active]:bg-transparent"
          >
            MCP
          </TabsTrigger>
          <TabsTrigger
            value="assets"
            className="rounded-none px-4 py-2.5 after:bottom-0 data-[state=active]:bg-transparent"
          >
            Assets
          </TabsTrigger>
        </TabsList>

        <TabsContent value="general" className="mt-6 space-y-6">
          <div className="grid gap-6 lg:grid-cols-2">
            <Card className="framer-card-flat">
              <CardHeader>
                <CardTitle className="text-base">Scraper</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {scraperFields.map((f) => (
                  <div key={f.key} className="space-y-2">
                    <Label htmlFor={f.key}>{f.label}</Label>
                    <Input
                      id={f.key}
                      type="number"
                      step={f.step ?? "1"}
                      className="framer-input"
                      value={String(form[f.key] ?? "")}
                      onChange={(e) => set(f.key, e.target.value)}
                    />
                  </div>
                ))}
              </CardContent>
            </Card>

            <Card className="framer-card-flat">
              <CardHeader>
                <CardTitle className="text-base">Integrations</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="webbridge_url">WebBridge URL</Label>
                  <Input
                    id="webbridge_url"
                    className="framer-input"
                    value={String(form.webbridge_url ?? "")}
                    onChange={(e) => set("webbridge_url", e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="scrape_webhook_url">Scrape complete webhook URL</Label>
                  <Input
                    id="scrape_webhook_url"
                    className="framer-input"
                    placeholder="https://your-n8n.com/webhook/..."
                    value={String(form.scrape_webhook_url ?? "")}
                    onChange={(e) => set("scrape_webhook_url", e.target.value)}
                  />
                </div>
              </CardContent>
            </Card>

            <Card className="framer-card-flat lg:col-span-2">
              <CardHeader>
                <CardTitle className="text-base">Brand content pipeline</CardTitle>
                <CardDescription>
                  Flow image generation, n8n social upload, queue refill, and daily automation.
                </CardDescription>
              </CardHeader>
              <CardContent className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2 md:col-span-2">
                  <Label htmlFor="brand_webhook_url">Brand post webhook URL (n8n)</Label>
                  <Input
                    id="brand_webhook_url"
                    className="framer-input"
                    placeholder="https://your-n8n.com/webhook/brand-post"
                    value={String(form.brand_webhook_url ?? "")}
                    onChange={(e) => set("brand_webhook_url", e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="brand_public_base_url">Public API base URL</Label>
                  <Input
                    id="brand_public_base_url"
                    className="framer-input"
                    placeholder="http://127.0.0.1:8000"
                    value={String(form.brand_public_base_url ?? "")}
                    onChange={(e) => set("brand_public_base_url", e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="brand_flow_url">Google Flow landing URL</Label>
                  <Input
                    id="brand_flow_url"
                    className="framer-input"
                    value={String(form.brand_flow_url ?? "")}
                    onChange={(e) => set("brand_flow_url", e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="brand_flow_project_url">Brand flow project URL</Label>
                  <Input
                    id="brand_flow_project_url"
                    className="framer-input"
                    placeholder="https://labs.google/fx/tools/flow/project/..."
                    value={String(form.brand_flow_project_url ?? "")}
                    onChange={(e) => set("brand_flow_project_url", e.target.value)}
                  />
                  <p className="text-xs text-muted-foreground">
                    Paste the URL of your open Flow project (must contain /project/). The prompt box only exists inside a project.
                  </p>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="brand_flow_session">WebBridge session name</Label>
                  <Input
                    id="brand_flow_session"
                    className="framer-input"
                    value={String(form.brand_flow_session ?? "")}
                    onChange={(e) => set("brand_flow_session", e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="brand_flow_wait_seconds">Flow wait (seconds)</Label>
                  <Input
                    id="brand_flow_wait_seconds"
                    type="number"
                    className="framer-input"
                    value={String(form.brand_flow_wait_seconds ?? 25)}
                    onChange={(e) => set("brand_flow_wait_seconds", e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="brand_queue_min_pending">Min pending posts before refill</Label>
                  <Input
                    id="brand_queue_min_pending"
                    type="number"
                    className="framer-input"
                    value={String(form.brand_queue_min_pending ?? 3)}
                    onChange={(e) => set("brand_queue_min_pending", e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="brand_refill_batch_size">Refill batch size</Label>
                  <Input
                    id="brand_refill_batch_size"
                    type="number"
                    className="framer-input"
                    value={String(form.brand_refill_batch_size ?? 5)}
                    onChange={(e) => set("brand_refill_batch_size", e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="brand_daily_hour_utc">Daily run hour (UTC)</Label>
                  <Input
                    id="brand_daily_hour_utc"
                    type="number"
                    className="framer-input"
                    value={String(form.brand_daily_hour_utc ?? 9)}
                    onChange={(e) => set("brand_daily_hour_utc", e.target.value)}
                  />
                </div>
                <div className="flex items-center justify-between rounded-[10px] border border-border bg-canvas px-4 py-3 md:col-span-2">
                  <Label htmlFor="brand_auto_dispatch_n8n">Auto-dispatch to n8n after image</Label>
                  <Switch
                    id="brand_auto_dispatch_n8n"
                    checked={Boolean(form.brand_auto_dispatch_n8n)}
                    onCheckedChange={(checked) => set("brand_auto_dispatch_n8n", checked)}
                  />
                </div>
                <div className="flex items-center justify-between rounded-[10px] border border-border bg-canvas px-4 py-3 md:col-span-2">
                  <Label htmlFor="brand_daily_enabled">Enable in-app daily scheduler</Label>
                  <Switch
                    id="brand_daily_enabled"
                    checked={Boolean(form.brand_daily_enabled)}
                    onCheckedChange={(checked) => set("brand_daily_enabled", checked)}
                  />
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="brand" className="mt-6 space-y-6">
          <Card className="framer-card-flat">
            <CardHeader>
              <CardTitle className="text-base">Brand identity</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-4 lg:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="ai_brand_name">Brand name</Label>
                <Input
                  id="ai_brand_name"
                  className="framer-input"
                  value={String(form.ai_brand_name ?? "")}
                  onChange={(e) => set("ai_brand_name", e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="ai_brand_handle">Brand handle</Label>
                <Input
                  id="ai_brand_handle"
                  className="framer-input"
                  value={String(form.ai_brand_handle ?? "")}
                  onChange={(e) => set("ai_brand_handle", e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="ai_brand_tone">Brand tone</Label>
                <Input
                  id="ai_brand_tone"
                  className="framer-input"
                  value={String(form.ai_brand_tone ?? "")}
                  onChange={(e) => set("ai_brand_tone", e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="ai_brand_colors">Brand colors</Label>
                <Input
                  id="ai_brand_colors"
                  className="framer-input"
                  value={String(form.ai_brand_colors ?? "")}
                  onChange={(e) => set("ai_brand_colors", e.target.value)}
                />
              </div>
            </CardContent>
          </Card>

          <Card className="framer-card-flat">
            <CardHeader>
              <CardTitle className="text-base">Prompt instructions</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="ai_system_prompt">System prompt</Label>
                <Textarea
                  id="ai_system_prompt"
                  className="framer-input min-h-28 font-mono text-xs"
                  value={String(form.ai_system_prompt ?? "")}
                  onChange={(e) => set("ai_system_prompt", e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="ai_prompt_template">Template fallback</Label>
                <Textarea
                  id="ai_prompt_template"
                  className="framer-input min-h-28 font-mono text-xs"
                  value={String(form.ai_prompt_template ?? "")}
                  onChange={(e) => set("ai_prompt_template", e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="ai_negative_instructions">Negative instructions</Label>
                <Textarea
                  id="ai_negative_instructions"
                  className="framer-input min-h-20 text-xs"
                  value={String(form.ai_negative_instructions ?? "")}
                  onChange={(e) => set("ai_negative_instructions", e.target.value)}
                />
              </div>
            </CardContent>
          </Card>

          <Card className="framer-card-flat">
            <CardHeader>
              <CardTitle className="text-base">Reference attachments & overlay</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-4 md:grid-cols-2">
              {(
                [
                  ["ai_attach_competitor", "Attach competitor screenshot"],
                  ["ai_attach_character", "Attach character sheet"],
                  ["ai_attach_logo", "Attach logo reference"],
                  ["ai_overlay_logo_default", "Default logo overlay"],
                  ["brand_character_enabled", "Character asset enabled"],
                ] as const
              ).map(([key, label]) => (
                <div key={key} className="flex items-center justify-between rounded-[10px] border border-border bg-canvas px-4 py-3">
                  <Label htmlFor={key} className="text-sm">
                    {label}
                  </Label>
                  <Switch
                    id={key}
                    checked={Boolean(form[key])}
                    onCheckedChange={(checked) => set(key, checked)}
                  />
                </div>
              ))}
              <div className="space-y-2 md:col-span-2">
                <Label htmlFor="ai_overlay_position_default">Overlay position</Label>
                <Select
                  value={String(form.ai_overlay_position_default ?? "bottom-right")}
                  onValueChange={(value) => set("ai_overlay_position_default", value)}
                >
                  <SelectTrigger className="framer-input w-full max-w-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="top-left">Top left</SelectItem>
                    <SelectItem value="top-right">Top right</SelectItem>
                    <SelectItem value="bottom-left">Bottom left</SelectItem>
                    <SelectItem value="bottom-right">Bottom right</SelectItem>
                    <SelectItem value="center">Center</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="providers" className="mt-6">
          <AiProvidersPanel
            connections={connections}
            onChange={(next) => {
              setConnections(next)
              setForm((prev) => ({
                ...prev,
                ai_providers_json: serializeProviderConnections(next),
              }))
            }}
          />
        </TabsContent>

        <TabsContent value="mcp" className="mt-6">
          <McpServersPanel
            enabled={Boolean(form.ai_mcp_enabled)}
            servers={mcpServers}
            onEnabledChange={(enabled) => set("ai_mcp_enabled", enabled)}
            onServersChange={(next) => {
              setMcpServers(next)
              setForm((prev) => ({
                ...prev,
                ai_mcp_servers_json: serializeMcpServers(next),
              }))
            }}
          />
        </TabsContent>

        <TabsContent value="assets" className="mt-6">
          <Card className="framer-card-flat">
            <CardHeader>
              <CardTitle className="text-base">Brand asset library</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-6 lg:grid-cols-3">
              {assetKinds.map(({ kind, label, hint }) => {
                const entry = brandAssets?.assets[kind]
                const previewUrl = entry?.url ? mediaUrl(entry.url) : null
                return (
                  <div
                    key={kind}
                    className="space-y-3 rounded-[10px] border border-border bg-canvas p-4"
                  >
                    <div>
                      <p className="text-sm font-medium">{label}</p>
                      <p className="text-xs text-muted-foreground">{hint}</p>
                    </div>
                    {previewUrl && entry?.exists ? (
                      <div className="relative aspect-square overflow-hidden rounded-[8px] bg-surface-2">
                        <Image
                          src={previewUrl}
                          alt={label}
                          fill
                          className="object-contain"
                          unoptimized
                        />
                      </div>
                    ) : (
                      <div className="flex aspect-square items-center justify-center rounded-[8px] border border-dashed border-border text-xs text-muted-foreground">
                        No file uploaded
                      </div>
                    )}
                    <Input
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/svg+xml"
                      className="framer-input text-xs"
                      disabled={uploadBrandAsset.isPending}
                      onChange={(e) => onUploadAsset(kind, e.target.files?.[0])}
                    />
                  </div>
                )
              })}
            </CardContent>
          </Card>
          <Alert className="mt-4 border-border/80 bg-canvas">
            <AlertDescription className="text-xs text-muted-foreground">
              Reference images are sent to vision-capable text models and reference-capable image
              models when attachments are enabled under Brand & prompts.
            </AlertDescription>
          </Alert>
        </TabsContent>
      </Tabs>
    </PageShell>
  )
}

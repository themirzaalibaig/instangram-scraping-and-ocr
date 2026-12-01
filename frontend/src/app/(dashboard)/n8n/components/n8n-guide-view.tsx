"use client"

import Link from "next/link"
import { Download, ExternalLink, Workflow } from "lucide-react"
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui"
import { CodeBlock, GradientSpotlight, PageShell } from "@/components/common"
import { ENV } from "@/config/env-config"
import { ROUTES } from "@/constants"
import { useN8nGuide } from "@/hooks"

const CURL_EXAMPLE = `curl -X POST "https://your-n8n.com/webhook/mirza-instagram" \\
  -H "Content-Type: application/json" \\
  -d '{
    "source": "mirza-instagram-scraper",
    "username": "example",
    "shortcode": "ABC123",
    "ocr_text": "Extracted text here",
    "screenshot_url": "http://localhost:8000/screenshots/example/ABC123.png"
  }'`

const ENV_VARS = `MIRZA_BASE_URL=${ENV.SERVER_URL}
NEXT_PUBLIC_API_URL=${ENV.SERVER_URL}
NEXT_PUBLIC_WS_URL=${ENV.WS_URL}`

export const N8nGuideView = () => {
  const { data: guide, isLoading } = useN8nGuide()

  const workflowUrl = `${ENV.API_URL}/api/n8n/workflow`

  return (
    <PageShell
      title="n8n Integration"
      description="Connect Mirza scraped posts to n8n workflows — poll the API, forward OCR data, and automate with AI."
      action={
        <div className="flex flex-wrap gap-2">
          <Button className="framer-pill-primary" asChild>
            <a href={workflowUrl} download="mirza-n8n-workflow.json">
              <Download className="size-4" />
              Download workflow
            </a>
          </Button>
          <Button variant="secondary" className="framer-pill-secondary" asChild>
            <Link href={ROUTES.PROFILES}>
              <Workflow className="size-4" />
              View profiles
            </Link>
          </Button>
        </div>
      }
    >
      <div className="grid gap-4 md:grid-cols-3">
        <GradientSpotlight variant="violet" className="md:col-span-2">
          <p className="text-sm font-medium uppercase tracking-widest text-white/70">Automation</p>
          <h2 className="mt-2 text-2xl font-medium tracking-tight">
            {isLoading ? "Loading guide..." : guide?.title ?? "Mirza → n8n"}
          </h2>
          <p className="mt-3 max-w-xl text-[15px] leading-relaxed text-white/85">
            {guide?.description ??
              "Forward scraped Instagram posts with OCR text and screenshots into your n8n pipelines."}
          </p>
        </GradientSpotlight>
        <GradientSpotlight variant="orange">
          <p className="text-sm font-medium uppercase tracking-widest text-white/70">Webhook</p>
          <p className="mt-2 font-mono text-lg tracking-tight">
            {guide?.webhook_path ?? "/webhook/mirza-instagram"}
          </p>
          <p className="mt-3 text-sm text-white/80">
            Use this path on your n8n Webhook trigger node.
          </p>
        </GradientSpotlight>
      </div>

      <Tabs defaultValue="steps" className="space-y-6">
        <TabsList className="h-auto gap-1 rounded-full bg-surface-1 p-1">
          <TabsTrigger value="steps" className="rounded-full px-4 py-2 data-[state=active]:bg-surface-2">
            Setup steps
          </TabsTrigger>
          <TabsTrigger value="fields" className="rounded-full px-4 py-2 data-[state=active]:bg-surface-2">
            Field reference
          </TabsTrigger>
          <TabsTrigger value="snippets" className="rounded-full px-4 py-2 data-[state=active]:bg-surface-2">
            Snippets
          </TabsTrigger>
          <TabsTrigger value="api" className="rounded-full px-4 py-2 data-[state=active]:bg-surface-2">
            API endpoints
          </TabsTrigger>
        </TabsList>

        <TabsContent value="steps" className="space-y-4">
          {isLoading &&
            Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-24 rounded-xl" />
            ))}
          {guide?.sections.map((section) => (
            <Card key={section.id} className="framer-card-flat overflow-hidden">
              <CardHeader className="border-b border-border/60 pb-4">
                <CardTitle className="framer-headline text-lg font-semibold">{section.title}</CardTitle>
              </CardHeader>
              <CardContent className="pt-5">
                <ol className="space-y-3">
                  {section.steps.map((step, i) => (
                    <li key={i} className="flex gap-3 text-[15px] tracking-tight text-foreground/90">
                      <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-surface-2 text-xs font-medium text-muted-foreground">
                        {i + 1}
                      </span>
                      <span className="leading-relaxed">{step}</span>
                    </li>
                  ))}
                </ol>
              </CardContent>
            </Card>
          ))}
        </TabsContent>

        <TabsContent value="fields">
          <Card className="framer-card-flat">
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow className="border-border/60 hover:bg-transparent">
                    <TableHead>Field</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Description</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {guide?.field_reference.map((field) => (
                    <TableRow key={field.field} className="border-border/40">
                      <TableCell>
                        <code className="rounded bg-surface-2 px-2 py-0.5 font-mono text-xs text-accent-blue">
                          {field.field}
                        </code>
                      </TableCell>
                      <TableCell>
                        <Badge variant="secondary">{field.type}</Badge>
                      </TableCell>
                      <TableCell className="text-muted-foreground">{field.description}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="snippets" className="space-y-6">
          <div>
            <h3 className="mb-3 text-sm font-semibold tracking-tight">Environment variables</h3>
            <CodeBlock value={ENV_VARS} label="Copy env" />
          </div>
          <div>
            <h3 className="mb-3 text-sm font-semibold tracking-tight">Webhook curl example</h3>
            <CodeBlock value={CURL_EXAMPLE} label="Copy curl" maxHeight="240px" />
          </div>
          <div>
            <h3 className="mb-3 text-sm font-semibold tracking-tight">Per-post config API</h3>
            <CodeBlock
              value={`GET ${ENV.API_URL}/api/n8n/config/{shortcode}\n\nReturns HTTP Request node JSON + body payload for that post.`}
              label="Copy"
            />
          </div>
        </TabsContent>

        <TabsContent value="api">
          <Card className="framer-card-flat">
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead>Method</TableHead>
                    <TableHead>Path</TableHead>
                    <TableHead>Description</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {guide?.api_endpoints.map((ep) => (
                    <TableRow key={ep.path} className="border-border/40">
                      <TableCell>
                        <Badge variant={ep.method === "POST" ? "default" : "secondary"}>
                          {ep.method}
                        </Badge>
                      </TableCell>
                      <TableCell className="font-mono text-xs text-accent-blue">{ep.path}</TableCell>
                      <TableCell className="text-muted-foreground">{ep.description}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <div>
        <h2 className="framer-headline mb-4 text-xl font-semibold">FAQ</h2>
        <Accordion type="single" collapsible className="space-y-2">
          <AccordionItem value="ocr" className="framer-card-flat rounded-xl border px-4">
            <AccordionTrigger className="text-[15px] font-medium tracking-tight hover:no-underline">
              Which field should I use for AI processing?
            </AccordionTrigger>
            <AccordionContent className="text-muted-foreground">
              Use <code className="text-accent-blue">ocr_text</code> as the primary text source — it
              contains on-screen text extracted from screenshots. Combine with{" "}
              <code className="text-accent-blue">caption</code> for fuller context.
            </AccordionContent>
          </AccordionItem>
          <AccordionItem value="image" className="framer-card-flat rounded-xl border px-4">
            <AccordionTrigger className="text-[15px] font-medium tracking-tight hover:no-underline">
              How do I fetch the screenshot image in n8n?
            </AccordionTrigger>
            <AccordionContent className="text-muted-foreground">
              Add a second HTTP Request node with GET method and URL set to{" "}
              <code className="text-accent-blue">{"{{ $json.screenshot_url }}"}</code>. Set response
              format to File.
            </AccordionContent>
          </AccordionItem>
          <AccordionItem value="per-post" className="framer-card-flat rounded-xl border px-4">
            <AccordionTrigger className="text-[15px] font-medium tracking-tight hover:no-underline">
              Where do I get per-post node config?
            </AccordionTrigger>
            <AccordionContent className="text-muted-foreground">
              Open any post in the profile grid — the detail dialog includes a copy-ready n8n HTTP
              Request node. Or call{" "}
              <code className="text-accent-blue">GET /api/n8n/config/{"{shortcode}"}</code>.
            </AccordionContent>
          </AccordionItem>
        </Accordion>
      </div>

      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <ExternalLink className="size-4" />
        <span>
          Per-post configs are also available in the{" "}
          <Link href={ROUTES.PROFILES} className="text-accent-blue hover:underline">
            profile post detail dialog
          </Link>
          .
        </span>
      </div>
    </PageShell>
  )
}

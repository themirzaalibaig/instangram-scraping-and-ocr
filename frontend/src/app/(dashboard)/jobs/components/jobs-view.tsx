"use client"

import { Badge, Card, CardContent, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui"
import { PageShell } from "@/components/common"
import { useScrapeJobs } from "@/hooks"

const formatDate = (iso: string | null) => {
  if (!iso) return "—"
  try {
    return new Date(iso).toLocaleString()
  } catch {
    return iso
  }
}

export const JobsView = () => {
  const { data: jobs, isLoading } = useScrapeJobs()

  return (
    <PageShell
      title="Scrape jobs"
      description="History of scrape runs — posts found, processed, and failures."
    >
      <Card className="framer-card-flat overflow-hidden">
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>ID</TableHead>
                <TableHead>Profile</TableHead>
                <TableHead>Started</TableHead>
                <TableHead>Finished</TableHead>
                <TableHead>Found</TableHead>
                <TableHead>Processed</TableHead>
                <TableHead>Failures</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading && (
                <TableRow>
                  <TableCell colSpan={8} className="py-8 text-center text-muted-foreground">
                    Loading...
                  </TableCell>
                </TableRow>
              )}
              {jobs?.map((job) => (
                <TableRow key={job.id} className="border-border/40">
                  <TableCell className="font-mono text-xs">#{job.id}</TableCell>
                  <TableCell>{job.username ? `@${job.username}` : "All profiles"}</TableCell>
                  <TableCell className="text-sm text-muted-foreground">
                    {formatDate(job.started_at)}
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground">
                    {formatDate(job.finished_at)}
                  </TableCell>
                  <TableCell>{job.posts_found}</TableCell>
                  <TableCell>{job.posts_processed}</TableCell>
                  <TableCell>{job.failures}</TableCell>
                  <TableCell>
                    <Badge
                      variant={job.status === "completed" ? "default" : job.status === "cancelled" ? "secondary" : "outline"}
                      className="rounded-full text-[11px] capitalize"
                    >
                      {job.cancelled ? "cancelled" : job.status}
                    </Badge>
                  </TableCell>
                </TableRow>
              ))}
              {!isLoading && jobs?.length === 0 && (
                <TableRow>
                  <TableCell colSpan={8} className="py-12 text-center text-muted-foreground">
                    No scrape jobs yet.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </PageShell>
  )
}

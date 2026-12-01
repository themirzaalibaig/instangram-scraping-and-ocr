"use client"

import { useState } from "react"
import Link from "next/link"
import { Loader2, Play, Plus, Trash2 } from "lucide-react"
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui"
import { PageShell } from "@/components/common"
import { ROUTES } from "@/constants"
import {
  useAddProfile,
  useDeleteProfile,
  useProfiles,
  useScraperStatus,
  useSeedProfiles,
  useTriggerScrape,
} from "@/hooks"

export const ProfilesView = () => {
  const [username, setUsername] = useState("")
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null)
  const { data: profiles, isLoading } = useProfiles()
  const { data: status } = useScraperStatus()
  const addProfile = useAddProfile()
  const deleteProfile = useDeleteProfile()
  const triggerScrape = useTriggerScrape()
  const seedProfiles = useSeedProfiles()

  const onAdd = () => {
    if (!username.trim()) return
    addProfile.mutate(username.trim(), { onSuccess: () => setUsername("") })
  }

  const confirmDelete = () => {
    if (!deleteTarget) return
    deleteProfile.mutate(deleteTarget, { onSuccess: () => setDeleteTarget(null) })
  }

  return (
    <PageShell
      title="Profiles"
      description="Manage Instagram accounts to scrape — add handles, trigger scrapes, and view posts."
      action={
        <Button
          variant="secondary"
          className="framer-pill-secondary"
          onClick={() => seedProfiles.mutate()}
          disabled={seedProfiles.isPending}
        >
          Seed defaults
        </Button>
      }
    >
      <Card className="framer-card-flat">
        <CardHeader>
          <CardTitle className="text-base font-medium tracking-tight">Add profile</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-2 sm:flex-row">
          <Input
            placeholder="@username or instagram.com/username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && onAdd()}
            className="framer-input flex-1"
          />
          <Button className="framer-pill-primary shrink-0" onClick={onAdd} disabled={addProfile.isPending}>
            <Plus className="size-4" /> Add
          </Button>
        </CardContent>
      </Card>

      <Card className="framer-card-flat overflow-hidden">
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow className="border-border/60 hover:bg-transparent">
                <TableHead>Username</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Posts</TableHead>
                <TableHead>Followers</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading && (
                <TableRow>
                  <TableCell colSpan={5} className="py-8 text-center text-muted-foreground">
                    Loading...
                  </TableCell>
                </TableRow>
              )}
              {profiles?.map((p) => (
                <TableRow key={p.username} className="border-border/40">
                  <TableCell>
                    <Link
                      href={ROUTES.PROFILE_DETAIL(p.username)}
                      className="font-medium tracking-tight text-accent-blue hover:underline"
                    >
                      @{p.username}
                    </Link>
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline" className="rounded-full text-[11px]">
                      {p.status}
                    </Badge>
                  </TableCell>
                  <TableCell>{p.posts_count}</TableCell>
                  <TableCell>{p.followers_count ?? "—"}</TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-2">
                      <Button
                        size="sm"
                        variant="secondary"
                        className="rounded-full"
                        disabled={status?.scraping_in_progress || triggerScrape.isPending}
                        onClick={() => triggerScrape.mutate(p.username)}
                      >
                        {status?.current_profile === p.username ? (
                          <Loader2 className="size-4 animate-spin" />
                        ) : (
                          <Play className="size-4" />
                        )}
                      </Button>
                      <Button
                        size="sm"
                        variant="destructive"
                        className="rounded-full"
                        onClick={() => setDeleteTarget(p.username)}
                        disabled={deleteProfile.isPending}
                      >
                        <Trash2 className="size-4" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
              {!isLoading && profiles?.length === 0 && (
                <TableRow>
                  <TableCell colSpan={5} className="py-12 text-center text-muted-foreground">
                    No profiles yet. Add one or seed defaults.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Dialog open={Boolean(deleteTarget)} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <DialogContent className="rounded-[20px] bg-surface-1">
          <DialogHeader>
            <DialogTitle>Delete @{deleteTarget}?</DialogTitle>
            <DialogDescription>
              This removes the profile and all scraped posts, screenshots, and OCR data. This cannot
              be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="secondary" className="rounded-full" onClick={() => setDeleteTarget(null)}>
              Cancel
            </Button>
            <Button variant="destructive" className="rounded-full" onClick={confirmDelete}>
              Delete profile
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </PageShell>
  )
}

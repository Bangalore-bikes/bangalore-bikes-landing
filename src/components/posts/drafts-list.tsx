"use client";

import {
  Check,
  Copy,
  EyeOff,
  MessageSquare,
  ThumbsUp,
  Trash2,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import type { BengaluruArea } from "@/data/workshops";
import type { CommunityRideSummary } from "@/lib/rides/community";

export type DraftRow = {
  id: string;
  slug: string;
  title: string;
  status: string;
  updatedAt: string;
  version: number;
  wordCount: number;
  moderationNote: string | null;
  commentCount?: number;
  usefulCount?: number;
};

export type AuthorWorkshopSubmission = {
  id: string;
  slug: string;
  name: string;
  area: BengaluruArea;
  status: "pending" | "published" | "rejected";
  moderationNote: string | null;
  createdAt: string;
};

type StatusFilter = "all" | "published" | "pending" | "draft" | "attention";

const LABELS: Record<string, string> = {
  draft: "Draft",
  pending: "In review",
  published: "Published",
  rejected: "Rejected",
  unpublished: "Unpublished",
};

const DATE = new Intl.DateTimeFormat("en-IN", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Kolkata",
});

export function DraftsList({
  drafts,
  rides = [],
  workshops = [],
}: {
  drafts: DraftRow[];
  rides?: CommunityRideSummary[];
  workshops?: AuthorWorkshopSubmission[];
}) {
  const router = useRouter();
  const [filter, setFilter] = useState<StatusFilter>("all");
  const [query, setQuery] = useState("");
  const [busyId, setBusyId] = useState("");
  const [copiedId, setCopiedId] = useState("");
  const [error, setError] = useState("");
  const [confirming, setConfirming] = useState<DraftRow | null>(null);
  const [deleting, setDeleting] = useState(false);

  const visibleDrafts = useMemo(() => {
    const q = query.trim().toLowerCase();
    return drafts.filter((draft) => {
      if (filter === "published" && draft.status !== "published") return false;
      if (filter === "pending" && draft.status !== "pending") return false;
      if (filter === "draft" && draft.status !== "draft") return false;
      if (
        filter === "attention" &&
        draft.status !== "rejected" &&
        draft.status !== "unpublished"
      ) {
        return false;
      }
      if (q && !draft.title.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [drafts, filter, query]);

  async function submit(id: string, expectedVersion: number) {
    setBusyId(id);
    setError("");
    try {
      const response = await fetch(`/api/posts/${id}/submit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ expectedVersion, publish: true }),
      });
      if (!response.ok) {
        const data = (await response.json().catch(() => ({}))) as { message?: string };
        setError(data.message ?? "The post could not be submitted");
        return;
      }
      router.refresh();
    } catch {
      setError("The network dropped the request. Try again.");
    } finally {
      setBusyId("");
    }
  }

  async function unpublish(id: string, expectedVersion: number) {
    setBusyId(id);
    setError("");
    try {
      const response = await fetch(`/api/posts/${id}/submit`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ expectedVersion }),
      });
      if (!response.ok) {
        const data = (await response.json().catch(() => ({}))) as { message?: string };
        setError(data.message ?? "The post could not be unpublished");
        return;
      }
      router.refresh();
    } catch {
      setError("The network dropped the request. Try again.");
    } finally {
      setBusyId("");
    }
  }

  async function copyPostLink(id: string, slug: string) {
    const url = `${window.location.origin}/posts/${slug}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(id);
      setTimeout(() => setCopiedId((curr) => (curr === id ? "" : curr)), 2000);
    } catch {
      setError("Could not copy automatically — open View and copy from your address bar.");
    }
  }

  async function remove(id: string) {
    setDeleting(true);
    setError("");
    try {
      const response = await fetch(`/api/posts/${id}`, { method: "DELETE" });
      if (!response.ok) {
        const data = (await response.json().catch(() => ({}))) as { message?: string };
        setError(data.message ?? "The post could not be deleted");
        return;
      }
      setConfirming(null);
      router.refresh();
    } catch {
      setError("The network dropped the request. Try again.");
    } finally {
      setDeleting(false);
    }
  }

  const filterButtons: Array<{ id: StatusFilter; label: string }> = [
    { id: "all", label: `All (${drafts.length})` },
    {
      id: "published",
      label: `Published (${drafts.filter((d) => d.status === "published").length})`,
    },
    {
      id: "pending",
      label: `In review (${drafts.filter((d) => d.status === "pending").length})`,
    },
    {
      id: "draft",
      label: `Drafts (${drafts.filter((d) => d.status === "draft").length})`,
    },
    {
      id: "attention",
      label: `Rejected / Hidden (${drafts.filter((d) => d.status === "rejected" || d.status === "unpublished").length})`,
    },
  ];

  return (
    <div className="space-y-10">
      <section aria-labelledby="author-posts-heading" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="author-posts-heading" className="text-xl font-semibold">
            Posts & drafts
          </h2>
          {drafts.length > 0 && (
            <Input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search your posts…"
              aria-label="Search your posts"
              className="w-full sm:w-64"
            />
          )}
        </div>

        {drafts.length > 0 && (
          <div className="flex flex-wrap gap-2" role="group" aria-label="Filter posts by status">
            {filterButtons.map((item) => (
              <Button
                key={item.id}
                type="button"
                size="sm"
                variant={filter === item.id ? "default" : "outline"}
                onClick={() => setFilter(item.id)}
              >
                {item.label}
              </Button>
            ))}
          </div>
        )}

        {error && (
          <p role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm">
            {error}
          </p>
        )}

        {drafts.length === 0 ? (
          <div className="rounded-xl border bg-card p-8 text-center">
            <p className="text-lg font-medium">Nothing written yet</p>
            <p className="mt-1 text-sm text-muted-foreground">
              A ride report, a route note, a workshop that did right by you. Start with one
              paragraph.
            </p>
            <Button asChild className="mt-4 h-11">
              <Link href="/write">Write your first post</Link>
            </Button>
          </div>
        ) : visibleDrafts.length === 0 ? (
          <p className="rounded-lg border border-dashed border-border p-6 text-sm text-muted-foreground">
            No posts match that filter.
          </p>
        ) : (
          <ul className="space-y-3">
            {visibleDrafts.map((draft) => (
              <li key={draft.id} className="rounded-xl border bg-card p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant={draft.status === "published" ? "default" : "secondary"}>
                        {LABELS[draft.status] ?? draft.status}
                      </Badge>
                      <span className="text-xs text-muted-foreground">
                        Saved {DATE.format(new Date(draft.updatedAt))} · {draft.wordCount} words
                      </span>
                      {(draft.commentCount ?? 0) > 0 && (
                        <span className="inline-flex items-center gap-1 text-xs text-muted-foreground tabular-nums">
                          <MessageSquare className="size-3" aria-hidden="true" />
                          {draft.commentCount}
                        </span>
                      )}
                      {(draft.usefulCount ?? 0) > 0 && (
                        <span className="inline-flex items-center gap-1 text-xs text-muted-foreground tabular-nums">
                          <ThumbsUp className="size-3" aria-hidden="true" />
                          {draft.usefulCount}
                        </span>
                      )}
                    </div>
                    <h3 className="text-lg font-medium">
                      <Link className="underline-offset-4 hover:underline" href={`/write?id=${draft.id}`}>
                        {draft.title}
                      </Link>
                    </h3>
                    {draft.moderationNote && (
                      <p className="text-sm text-muted-foreground">
                        Moderator note: {draft.moderationNote}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <Button asChild variant="outline" className="h-11">
                      <Link href={`/write?id=${draft.id}`}>Edit</Link>
                    </Button>
                    {draft.status === "published" && (
                      <>
                        <Button asChild variant="ghost" className="h-11">
                          <Link href={`/posts/${draft.slug}`}>View</Link>
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          className="h-11 gap-1.5"
                          onClick={() => void copyPostLink(draft.id, draft.slug)}
                        >
                          {copiedId === draft.id ? (
                            <>
                              <Check className="size-4" aria-hidden="true" />
                              Copied
                            </>
                          ) : (
                            <>
                              <Copy className="size-4" aria-hidden="true" />
                              Copy link
                            </>
                          )}
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          className="h-11 gap-1.5"
                          disabled={busyId === draft.id}
                          onClick={() => void unpublish(draft.id, draft.version)}
                        >
                          <EyeOff className="size-4" aria-hidden="true" />
                          {busyId === draft.id ? "Updating…" : "Unpublish"}
                        </Button>
                      </>
                    )}
                    {draft.status !== "pending" && draft.status !== "published" && (
                      <Button
                        type="button"
                        className="h-11"
                        disabled={busyId === draft.id}
                        onClick={() => void submit(draft.id, draft.version)}
                      >
                        {busyId === draft.id ? "Submitting…" : "Submit"}
                      </Button>
                    )}
                    <Button
                      type="button"
                      variant="ghost"
                      className="h-11 text-destructive hover:text-destructive"
                      aria-label={`Delete ${draft.title}`}
                      onClick={() => setConfirming(draft)}
                    >
                      <Trash2 className="size-4" aria-hidden="true" />
                    </Button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {rides.length > 0 && (
        <section aria-labelledby="author-rides-heading" className="space-y-3 border-t border-border pt-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id="author-rides-heading" className="text-xl font-semibold">
              Rides you organised ({rides.length})
            </h2>
            <Button asChild size="sm" variant="outline">
              <Link href="/rides/new">Post a ride</Link>
            </Button>
          </div>
          <ul className="divide-y divide-border rounded-xl border border-border bg-card">
            {rides.map((ride) => (
              <li
                key={ride.slug}
                className="flex flex-wrap items-center justify-between gap-4 p-4"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant={ride.status === "scheduled" ? "default" : "secondary"}>
                      {ride.status}
                    </Badge>
                    <Link
                      href={`/rides/${ride.slug}`}
                      className="font-medium underline-offset-4 hover:underline"
                    >
                      {ride.title}
                    </Link>
                  </div>
                  <p className="text-xs text-muted-foreground tabular-nums">
                    {ride.destination} (~{ride.distanceKm} km) · {ride.goingCount} going ·{" "}
                    {ride.interestedCount} interested
                  </p>
                </div>
                <Button asChild size="sm" variant="ghost">
                  <Link href={`/rides/${ride.slug}`}>Manage</Link>
                </Button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {workshops.length > 0 && (
        <section aria-labelledby="author-workshops-heading" className="space-y-3 border-t border-border pt-6">
          <h2 id="author-workshops-heading" className="text-xl font-semibold">
            Your workshop suggestions ({workshops.length})
          </h2>
          <ul className="divide-y divide-border rounded-xl border border-border bg-card">
            {workshops.map((w) => (
              <li
                key={w.id}
                className="flex flex-wrap items-center justify-between gap-4 p-4"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge
                      variant={
                        w.status === "published"
                          ? "default"
                          : w.status === "pending"
                            ? "outline"
                            : "secondary"
                      }
                    >
                      {w.status}
                    </Badge>
                    <span className="font-medium">{w.name}</span>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {w.area}
                    {w.moderationNote ? ` · Note: ${w.moderationNote}` : ""}
                  </p>
                </div>
                {w.status === "published" && (
                  <Button asChild size="sm" variant="ghost">
                    <Link href="/maintenance/garages">View directory</Link>
                  </Button>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      <Dialog open={Boolean(confirming)} onOpenChange={(open) => !open && setConfirming(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Delete “{confirming?.title}”?</DialogTitle>
            <DialogDescription>
              This removes the post and its comments for good. There is no undo from the
              website.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirming(null)} disabled={deleting}>
              Keep it
            </Button>
            <Button
              variant="destructive"
              disabled={deleting}
              onClick={() => confirming && void remove(confirming.id)}
            >
              {deleting ? "Deleting…" : "Delete post"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

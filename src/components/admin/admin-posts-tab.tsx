"use client";

import { ExternalLink, MessageSquare, ThumbsUp, Trash2 } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { AdminCommentRow, AdminPostSummary } from "@/lib/posts/repository";

export function AdminPostsTab({ onMutated }: { onMutated?: () => void }) {
  const [posts, setPosts] = useState<AdminPostSummary[]>([]);
  const [comments, setComments] = useState<AdminCommentRow[]>([]);
  const [status, setStatus] = useState("all");
  const [query, setQuery] = useState("");
  const [submittedQuery, setSubmittedQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState("");
  const [note, setNote] = useState<{ kind: "error" | "ok"; text: string } | null>(null);

  const load = useCallback(async (st: string, q: string) => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ status: st, q });
      const response = await fetch(`/api/admin/posts?${params.toString()}`, {
        cache: "no-store",
      });
      const data = await response.json().catch(() => ({}));
      if (response.ok) {
        setPosts(data.posts ?? []);
        setComments(data.comments ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load(status, submittedQuery);
  }, [status, submittedQuery, load]);

  function submitSearch(event: FormEvent) {
    event.preventDefault();
    setSubmittedQuery(query.trim());
  }

  async function moderate(
    post: AdminPostSummary,
    action: "approve" | "reject" | "unpublish",
  ) {
    let reason: string | undefined;
    if (action === "reject") {
      reason = window.prompt(`Rejection reason for "${post.title}"?`) ?? undefined;
      if (!reason?.trim()) return;
    }
    setBusyId(post.id);
    setNote(null);
    try {
      const response = await fetch(`/api/moderation/${post.id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          expectedVersion: post.version,
          ...(reason ? { note: reason } : {}),
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setNote({ kind: "error", text: data.message ?? "Moderation action failed." });
        return;
      }
      setNote({ kind: "ok", text: `${action}d "${post.title}".` });
      await load(status, submittedQuery);
      onMutated?.();
    } finally {
      setBusyId("");
    }
  }

  async function removePost(post: AdminPostSummary) {
    if (!window.confirm(`Permanently delete "${post.title}" and all its comments?`)) return;
    setBusyId(post.id);
    try {
      const response = await fetch(
        `/api/admin/posts?postId=${encodeURIComponent(post.id)}`,
        { method: "DELETE" },
      );
      if (response.ok) {
        setNote({ kind: "ok", text: `Deleted "${post.title}".` });
        await load(status, submittedQuery);
        onMutated?.();
      }
    } finally {
      setBusyId("");
    }
  }

  async function removeComment(commentId: string) {
    setBusyId(commentId);
    try {
      const response = await fetch(
        `/api/admin/posts?commentId=${encodeURIComponent(commentId)}`,
        { method: "DELETE" },
      );
      if (response.ok) {
        setComments((prev) => prev.filter((c) => c.id !== commentId));
        onMutated?.();
      }
    } finally {
      setBusyId("");
    }
  }

  return (
    <div className="space-y-8">
      <div className="space-y-4">
        <form onSubmit={submitSearch} className="flex flex-wrap items-end gap-3">
          <div className="space-y-1.5">
            <Label htmlFor="admin-posts-q">Search rider posts</Label>
            <Input
              id="admin-posts-q"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Title or @handle…"
              className="w-64"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="admin-posts-status">Status</Label>
            <Select value={status} onValueChange={setStatus}>
              <SelectTrigger id="admin-posts-status" className="w-44">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All statuses</SelectItem>
                <SelectItem value="pending">Pending review</SelectItem>
                <SelectItem value="published">Published</SelectItem>
                <SelectItem value="draft">Drafts</SelectItem>
                <SelectItem value="rejected">Rejected</SelectItem>
                <SelectItem value="unpublished">Unpublished</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <Button type="submit" variant="outline" className="h-9">
            Filter
          </Button>
        </form>

        {note && (
          <p
            role={note.kind === "error" ? "alert" : "status"}
            className={
              note.kind === "error"
                ? "rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm"
                : "rounded-md border border-border bg-secondary p-3 text-sm"
            }
          >
            {note.text}
          </p>
        )}

        {loading ? (
          <p className="text-sm text-muted-foreground">Loading rider posts…</p>
        ) : posts.length === 0 ? (
          <p className="rounded-lg border border-dashed border-border p-6 text-sm text-muted-foreground">
            No rider posts match that filter.
          </p>
        ) : (
          <ul className="divide-y divide-border rounded-xl border border-border bg-card">
            {posts.map((post) => (
              <li
                key={post.id}
                className="flex flex-wrap items-center justify-between gap-4 p-4"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge
                      variant={
                        post.status === "published"
                          ? "default"
                          : post.status === "pending"
                            ? "outline"
                            : "secondary"
                      }
                    >
                      {post.status}
                    </Badge>
                    <span className="font-medium">{post.title}</span>
                  </div>
                  <p className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                    <span>by @{post.authorHandle}</span>
                    <span className="inline-flex items-center gap-1">
                      <MessageSquare className="size-3" aria-hidden="true" />
                      {post.commentCount}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <ThumbsUp className="size-3" aria-hidden="true" />
                      {post.usefulCount}
                    </span>
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {post.status === "published" && (
                    <>
                      <Button asChild size="sm" variant="ghost">
                        <Link href={`/posts/${post.slug}`}>
                          View <ExternalLink className="ml-1 size-3.5" aria-hidden="true" />
                        </Link>
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={busyId === post.id}
                        onClick={() => void moderate(post, "unpublish")}
                      >
                        Unpublish
                      </Button>
                    </>
                  )}
                  {post.status === "pending" && (
                    <>
                      <Button
                        type="button"
                        size="sm"
                        disabled={busyId === post.id}
                        onClick={() => void moderate(post, "approve")}
                      >
                        Approve
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={busyId === post.id}
                        onClick={() => void moderate(post, "reject")}
                      >
                        Reject
                      </Button>
                    </>
                  )}
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    className="text-destructive hover:text-destructive"
                    disabled={busyId === post.id}
                    onClick={() => void removePost(post)}
                    aria-label={`Delete ${post.title}`}
                  >
                    <Trash2 className="size-4" aria-hidden="true" />
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      <section className="space-y-3 border-t border-border pt-6">
        <h3 className="text-lg font-semibold">Recent rider comments ({comments.length})</h3>
        {comments.length === 0 ? (
          <p className="text-sm text-muted-foreground">No published comments yet.</p>
        ) : (
          <ul className="divide-y divide-border rounded-xl border border-border bg-card">
            {comments.map((comment) => (
              <li
                key={comment.id}
                className="flex flex-wrap items-start justify-between gap-4 p-4"
              >
                <div className="min-w-0 space-y-1">
                  <p className="text-xs text-muted-foreground">
                    @{comment.authorHandle} on{" "}
                    <Link
                      href={`/posts/${comment.postSlug}`}
                      className="font-medium text-foreground underline underline-offset-4"
                    >
                      {comment.postTitle}
                    </Link>
                  </p>
                  <p className="line-clamp-2 text-sm">{comment.body}</p>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className="text-destructive hover:text-destructive"
                  disabled={busyId === comment.id}
                  onClick={() => void removeComment(comment.id)}
                  aria-label="Delete comment"
                >
                  <Trash2 className="size-4" aria-hidden="true" />
                </Button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

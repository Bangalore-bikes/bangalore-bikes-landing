"use client";

import { Pencil, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { useViewer } from "@/hooks/use-viewer";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

/**
 * Author controls on a published post. Ownership is checked by asking the API
 * for the editable record: it returns 200 for the author and a moderator, and
 * 403 for everyone else, so the public page stays statically cached.
 */
export function PostOwnerActions({ postId }: { postId: string }) {
  const router = useRouter();
  const viewer = useViewer();
  const [authorHandle, setAuthorHandle] = useState<string | null>(null);
  const [allowed, setAllowed] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    // Asking while signed out only produces a 401 and a console error on a
    // public page, so wait until the store knows who is looking.
    if (!viewer) return;
    let cancelled = false;
    fetch(`/api/posts/${postId}`, { cache: "no-store" })
      .then(async (response) => {
        if (cancelled) return;
        if (!response.ok) {
          setAllowed(false);
          return;
        }
        const data = (await response.json().catch(() => ({}))) as {
          post?: { author?: { handle?: string } | null };
        };
        if (cancelled) return;
        setAllowed(true);
        setAuthorHandle(data.post?.author?.handle ?? null);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [postId, viewer]);

  const canEdit = Boolean(viewer && authorHandle && viewer.handle === authorHandle);

  async function remove() {
    setDeleting(true);
    setError("");
    try {
      const response = await fetch(`/api/posts/${postId}`, { method: "DELETE" });
      if (!response.ok) {
        const data = (await response.json().catch(() => ({}))) as { message?: string };
        setError(data.message ?? "The post could not be deleted");
        return;
      }
      setConfirming(false);
      router.push("/drafts");
      router.refresh();
    } catch {
      setError("The network dropped the request. Try again.");
    } finally {
      setDeleting(false);
    }
  }

  if (!allowed) return null;

  return (
    <div className="flex items-center gap-1">
      {canEdit && (
        <Button asChild variant="ghost" size="sm" className="h-9">
          <Link href={`/write?id=${postId}`}>
            <Pencil className="size-4" aria-hidden="true" />
            Edit
          </Link>
        </Button>
      )}
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="h-9 text-destructive hover:text-destructive"
        onClick={() => setConfirming(true)}
      >
        <Trash2 className="size-4" aria-hidden="true" />
        Delete
      </Button>

      <Dialog open={confirming} onOpenChange={setConfirming}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Delete this post?</DialogTitle>
            <DialogDescription>
              The post disappears from the site immediately. This cannot be undone from the
              website.
            </DialogDescription>
          </DialogHeader>
          {error && (
            <p role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm">
              {error}
            </p>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirming(false)} disabled={deleting}>
              Keep post
            </Button>
            <Button variant="destructive" onClick={() => void remove()} disabled={deleting}>
              {deleting ? "Deleting…" : "Delete post"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

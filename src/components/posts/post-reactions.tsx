"use client";

import { ThumbsUp } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";

export function PostReactions({ postId, slug }: { postId: string; slug: string }) {
  const endpoint = `/api/posts/${postId}/reactions`;
  const [usefulCount, setUsefulCount] = useState(0);
  const [viewerUseful, setViewerUseful] = useState(false);
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    fetch(endpoint, { cache: "no-store" })
      .then((res) => res.json())
      .then((data) => {
        if (!active) return;
        setUsefulCount(Number(data.usefulCount ?? 0));
        setViewerUseful(Boolean(data.viewerUseful));
        setSignedIn(Boolean(data.signedIn));
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [endpoint]);

  async function toggle() {
    setBusy(true);
    try {
      const response = await fetch(endpoint, { method: "POST" });
      if (!response.ok) return;
      const data = await response.json();
      setUsefulCount(Number(data.usefulCount ?? 0));
      setViewerUseful(Boolean(data.viewerUseful));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-3 pt-2">
      {signedIn ? (
        <Button
          type="button"
          size="sm"
          variant={viewerUseful ? "secondary" : "outline"}
          disabled={busy}
          aria-pressed={viewerUseful}
          onClick={() => void toggle()}
          className="h-10 gap-2"
        >
          <ThumbsUp className="size-4" aria-hidden="true" />
          <span>{viewerUseful ? "Marked useful" : "Found this useful"}</span>
          {usefulCount > 0 && (
            <span className="tabular-nums text-muted-foreground">({usefulCount})</span>
          )}
        </Button>
      ) : (
        <div className="flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
          {usefulCount > 0 && (
            <span className="inline-flex items-center gap-1.5 tabular-nums">
              <ThumbsUp className="size-4" aria-hidden="true" />
              {usefulCount} {usefulCount === 1 ? "rider found" : "riders found"} this useful
            </span>
          )}
          {signedIn === false && (
            <Link
              href={`/login?next=${encodeURIComponent(`/posts/${slug}`)}`}
              className="underline underline-offset-4 hover:text-foreground"
            >
              Sign in to mark useful
            </Link>
          )}
        </div>
      )}
    </div>
  );
}

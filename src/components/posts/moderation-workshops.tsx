"use client";

import { MapPin } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { CoverImage } from "@/components/posts/cover-image";
import { Avatar } from "@/components/user/avatar";
import { Button } from "@/components/ui/button";
import type { SubmittedWorkshopRow } from "@/lib/workshops/submissions";

export function ModerationWorkshops({
  items,
}: {
  items: SubmittedWorkshopRow[];
}) {
  const router = useRouter();
  const [busyId, setBusyId] = useState("");
  const [error, setError] = useState("");

  async function decide(id: string, action: "approve" | "reject") {
    setBusyId(id);
    setError("");
    try {
      const response = await fetch(`/api/moderation/workshops/${id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      if (!response.ok) {
        const data = (await response.json().catch(() => ({}))) as {
          message?: string;
        };
        setError(data.message ?? "Could not update workshop submission.");
        return;
      }
      router.refresh();
    } catch {
      setError("Network error while moderating workshop.");
    } finally {
      setBusyId("");
    }
  }

  if (items.length === 0) {
    return (
      <div className="rounded-xl border bg-card p-6 text-center text-sm text-muted-foreground">
        No workshop suggestions waiting.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {error && (
        <p role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm">
          {error}
        </p>
      )}
      <ul className="space-y-4">
        {items.map((item) => (
          <li key={item.id} className="space-y-3 rounded-xl border bg-card p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-lg font-semibold">{item.name}</h3>
                <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <MapPin className="size-3.5" aria-hidden="true" />
                  <span>{item.area}</span>
                  <span>· {item.specialities.join(", ")}</span>
                </p>
              </div>
              <div className="flex items-center gap-2 text-xs">
                <Avatar
                  name={item.author.displayName}
                  handle={item.author.handle}
                  src={item.author.avatarUrl}
                  size="xs"
                />
                <Link
                  href={`/writers/${item.author.handle}`}
                  className="font-medium hover:underline"
                >
                  @{item.author.handle}
                </Link>
              </div>
            </div>
            <div className={item.imageUrl ? "grid gap-4 sm:grid-cols-[180px_1fr] sm:items-start" : "space-y-2"}>
              {item.imageUrl && (
                <div className="aspect-[4/3] w-full overflow-hidden rounded-lg border border-border bg-muted">
                  <CoverImage
                    src={item.imageUrl}
                    alt={item.name}
                    width={540}
                    height={405}
                    className="h-full w-full object-cover"
                  />
                </div>
              )}
              <div className="space-y-2">
                <p className="text-sm leading-relaxed">{item.summary}</p>
                {item.mapUrl && (
                  <p className="text-xs">
                    <a
                      href={item.mapUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="underline underline-offset-4"
                    >
                      Map link provided
                    </a>
                  </p>
                )}
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                size="sm"
                disabled={busyId === item.id}
                onClick={() => void decide(item.id, "approve")}
              >
                Approve &amp; publish
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={busyId === item.id}
                onClick={() => void decide(item.id, "reject")}
              >
                Reject
              </Button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

"use client";

import { ExternalLink, Trash2 } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

import { AdminDashboard } from "@/components/admin/admin-dashboard";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { CommunityRideSummary } from "@/lib/rides/community";

export function AdminRidesTab({
  actor,
  onMutated,
}: {
  actor: string;
  onMutated?: () => void;
}) {
  const [rides, setRides] = useState<CommunityRideSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [busySlug, setBusySlug] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch("/api/admin/rides", { cache: "no-store" });
      const data = await response.json().catch(() => ({}));
      if (response.ok) setRides(data.rides ?? []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function toggleStatus(ride: CommunityRideSummary) {
    const action = ride.status === "cancelled" ? "reopen" : "cancel";
    let reason = "";
    if (action === "cancel") {
      reason = window.prompt(`Cancellation reason for "${ride.title}"?`) ?? "";
      if (reason.trim().length < 3) return;
    }
    setBusySlug(ride.slug);
    setError("");
    try {
      const response = await fetch("/api/admin/rides", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slug: ride.slug, action, reason }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(data.message ?? "Could not update ride.");
        return;
      }
      await load();
      onMutated?.();
    } finally {
      setBusySlug("");
    }
  }

  async function remove(ride: CommunityRideSummary) {
    if (!window.confirm(`Permanently delete ride "${ride.title}" and its RSVPs?`)) return;
    setBusySlug(ride.slug);
    try {
      const response = await fetch(
        `/api/admin/rides?slug=${encodeURIComponent(ride.slug)}`,
        { method: "DELETE" },
      );
      if (response.ok) {
        await load();
        onMutated?.();
      }
    } finally {
      setBusySlug("");
    }
  }

  return (
    <div className="space-y-10">
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-lg font-semibold">Community-organized rides</h3>
            <p className="text-sm text-muted-foreground">
              Rides submitted via <code>/rides/new</code> with live RSVP headcounts.
            </p>
          </div>
          <Button asChild size="sm" variant="outline">
            <Link href="/rides/new">Post a ride</Link>
          </Button>
        </div>

        {error && (
          <p role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm">
            {error}
          </p>
        )}

        {loading ? (
          <p className="text-sm text-muted-foreground">Loading community rides…</p>
        ) : rides.length === 0 ? (
          <p className="rounded-lg border border-dashed border-border p-6 text-sm text-muted-foreground">
            No community-organized rides recorded yet.
          </p>
        ) : (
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
                    <span className="font-medium">{ride.title}</span>
                  </div>
                  <p className="text-xs text-muted-foreground tabular-nums">
                    @{ride.authorHandle} · {ride.destination} ({ride.distanceKm} km) ·{" "}
                    {ride.goingCount} going · {ride.interestedCount} interested
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Button asChild size="sm" variant="ghost">
                    <Link href={`/rides/${ride.slug}`}>
                      Open <ExternalLink className="ml-1 size-3.5" aria-hidden="true" />
                    </Link>
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={busySlug === ride.slug}
                    onClick={() => void toggleStatus(ride)}
                  >
                    {ride.status === "cancelled" ? "Reopen" : "Cancel"}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    className="text-destructive hover:text-destructive"
                    disabled={busySlug === ride.slug}
                    onClick={() => void remove(ride)}
                    aria-label={`Delete ${ride.title}`}
                  >
                    <Trash2 className="size-4" aria-hidden="true" />
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="space-y-3 border-t border-border pt-6">
        <div>
          <h3 className="text-lg font-semibold">Managed static collections</h3>
          <p className="text-sm text-muted-foreground">
            Curated community stories, featured rides, and resource links stored in{" "}
            <code>content_records</code>.
          </p>
        </div>
        <AdminDashboard actor={actor} />
      </section>
    </div>
  );
}

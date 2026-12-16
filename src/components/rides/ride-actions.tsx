"use client";

import { Check, Copy, Trash2, Users } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { Avatar } from "@/components/user/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAppDispatch, useViewerState } from "@/hooks/use-viewer";
import { notifyViewerChanged } from "@/lib/viewer-events";
import { clearViewer } from "@/store/viewer-slice";
import type { MergedRide, RideRsvpRow } from "@/lib/rides/community";
import { formatRideDate } from "@/lib/rides";

export function RideActions({
  ride,
  siteOrigin,
}: {
  ride: MergedRide;
  siteOrigin: string;
}) {
  const router = useRouter();
  const endpoint = `/api/rides/${ride.slug}/rsvp`;
  const dispatch = useAppDispatch();
  const { status: viewerStatus, user: reduxViewer } = useViewerState();
  const [rsvps, setRsvps] = useState<RideRsvpRow[] | null>(null);
  const [apiViewer, setApiViewer] = useState<{
    id: string;
    bikeFlair: string | null;
    role: string;
  } | null>(null);
  const [enabled, setEnabled] = useState(true);
  const [bike, setBike] = useState("");
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const viewer =
    viewerStatus === "ready"
      ? reduxViewer
        ? {
            id: reduxViewer.id ?? "",
            bikeFlair: reduxViewer.bikeFlair ?? null,
            role: reduxViewer.role,
          }
        : null
      : apiViewer;

  useEffect(() => {
    let active = true;
    fetch(endpoint, { cache: "no-store" })
      .then((res) => res.json())
      .then((data) => {
        if (!active) return;
        setRsvps(data.rsvps ?? []);
        setApiViewer(data.viewer ?? null);
        setEnabled(data.enabled !== false);
        const existing = (data.rsvps as RideRsvpRow[] | undefined)?.find(
          (item) => item.userId === data.viewer?.id,
        );
        setBike(existing?.bike ?? data.viewer?.bikeFlair ?? "");
      })
      .catch(() => {
        if (active) setRsvps([]);
      });
    return () => {
      active = false;
    };
  }, [endpoint]);

  const currentRsvp = viewer
    ? rsvps?.find((item) => item.userId === viewer.id) ?? null
    : null;
  const goingCount = rsvps?.filter((item) => item.status === "going").length ?? 0;
  const interestedCount =
    rsvps?.filter((item) => item.status === "interested").length ?? 0;

  async function saveRsvp(status: "going" | "interested") {
    setBusy(true);
    setError(null);
    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status, bike: bike.trim() || undefined }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        if (response.status === 401) {
          dispatch(clearViewer());
          notifyViewerChanged({ local: false });
        }
        setError(data.message ?? "Could not update RSVP.");
        return;
      }
      setRsvps(data.rsvps ?? []);
    } catch {
      setError("Network error. Try again.");
    } finally {
      setBusy(false);
    }
  }

  async function leaveRsvp() {
    setBusy(true);
    setError(null);
    try {
      const response = await fetch(endpoint, { method: "DELETE" });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        if (response.status === 401) {
          dispatch(clearViewer());
          notifyViewerChanged({ local: false });
        }
        setError(data.message ?? "Could not remove RSVP.");
        return;
      }
      setRsvps(data.rsvps ?? []);
    } catch {
      setError("Network error. Try again.");
    } finally {
      setBusy(false);
    }
  }

  async function deleteRide() {
    setBusy(true);
    setError(null);
    try {
      const response = await fetch(`/api/rides/${ride.slug}`, {
        method: "DELETE",
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(data.message ?? "Could not delete this ride.");
        return;
      }
      router.push("/rides");
      router.refresh();
    } catch {
      setError("Network error while deleting ride.");
    } finally {
      setBusy(false);
    }
  }

  async function copyWhatsAppInvite() {
    const rideUrl = `${siteOrigin}/rides/${ride.slug}`;
    const lines = [
      `*${ride.title}*`,
      `When: ${formatRideDate(ride.startsAt)}`,
      `Meetup: ${ride.meetingPoint}`,
      `Destination: ${ride.destination} (~${ride.distanceKm} km)`,
      `Pace: ${ride.experience}`,
      ...(ride.directionsUrl ? [`Maps: ${ride.directionsUrl}`] : []),
      `Mandatory gear: Certified helmet, riding jacket, gloves, sturdy boots.`,
      `Details & RSVP: ${rideUrl}`,
    ];
    try {
      await navigator.clipboard.writeText(lines.join("\n"));
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setError("Could not copy automatically — copy the URL from your browser bar.");
    }
  }

  const canManage =
    ride.source === "community" &&
    viewer &&
    (viewer.id === ride.authorId || viewer.role === "moderator");

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-3">
        <Button
          type="button"
          variant="outline"
          className="min-h-11 gap-2"
          onClick={() => void copyWhatsAppInvite()}
        >
          {copied ? (
            <Check className="size-4 text-emerald-600" aria-hidden="true" />
          ) : (
            <Copy className="size-4" aria-hidden="true" />
          )}
          <span>{copied ? "Copied for WhatsApp" : "Copy WhatsApp invite"}</span>
        </Button>

        {canManage && (
          <Button
            type="button"
            variant="ghost"
            disabled={busy}
            onClick={() => void deleteRide()}
            className="min-h-11 gap-2 text-destructive hover:text-destructive"
          >
            <Trash2 className="size-4" aria-hidden="true" />
            <span>Delete ride</span>
          </Button>
        )}
      </div>

      {enabled && (
        <section
          aria-labelledby="ride-rsvp-title"
          className="space-y-4 rounded-xl border border-border bg-card p-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id="ride-rsvp-title" className="flex items-center gap-2 text-lg font-semibold">
              <Users className="size-4" aria-hidden="true" />
              <span>Who&apos;s rolling out</span>
            </h2>
            <p className="text-sm text-muted-foreground tabular-nums">
              {goingCount} going{interestedCount > 0 ? ` · ${interestedCount} interested` : ""}
            </p>
          </div>

          {ride.status !== "cancelled" &&
            (viewer ? (
              <div className="space-y-3 border-b border-border pb-4">
                <div className="flex flex-wrap items-center gap-2">
                  <Input
                    value={bike}
                    maxLength={60}
                    onChange={(event) => setBike(event.target.value)}
                    placeholder="Bike you're riding (optional)"
                    aria-label="Motorcycle you are riding"
                    className="h-10 max-w-xs"
                  />
                  <Button
                    type="button"
                    size="sm"
                    disabled={busy}
                    variant={currentRsvp?.status === "going" ? "secondary" : "default"}
                    onClick={() => void saveRsvp("going")}
                    className="h-10"
                  >
                    {currentRsvp?.status === "going" ? "Going ✓" : "I'm in"}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    disabled={busy}
                    variant={currentRsvp?.status === "interested" ? "secondary" : "outline"}
                    onClick={() => void saveRsvp("interested")}
                    className="h-10"
                  >
                    Interested
                  </Button>
                  {currentRsvp && (
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      disabled={busy}
                      onClick={() => void leaveRsvp()}
                      className="h-10 text-muted-foreground"
                    >
                      Leave
                    </Button>
                  )}
                </div>
              </div>
            ) : viewerStatus === "ready" && rsvps !== null ? (
              <p className="text-sm text-muted-foreground">
                <Link
                  href={`/login?next=${encodeURIComponent(`/rides/${ride.slug}`)}`}
                  className="font-medium underline underline-offset-4"
                >
                  Sign in
                </Link>{" "}
                to RSVP so organizers know the headcount, or coordinate directly in WhatsApp.
              </p>
            ) : null)}

          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}

          {rsvps && rsvps.length > 0 && (
            <ul className="flex flex-wrap gap-3">
              {rsvps.map((entry) => (
                <li
                  key={entry.userId}
                  className="inline-flex items-center gap-2 rounded-full border border-border px-3 py-1.5 text-xs"
                >
                  <Avatar
                    name={entry.rider.displayName}
                    handle={entry.rider.handle}
                    src={entry.rider.avatarUrl}
                    size="xs"
                  />
                  <Link
                    href={`/writers/${entry.rider.handle}`}
                    className="font-medium hover:underline"
                  >
                    {entry.rider.displayName}
                  </Link>
                  {(entry.bike || entry.rider.bikeFlair) && (
                    <span className="text-muted-foreground">
                      · {entry.bike || entry.rider.bikeFlair}
                    </span>
                  )}
                  <span className="text-muted-foreground">
                    ({entry.status})
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}

"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

import { ImageUrlField } from "@/components/media/image-url-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

function toIstIso(localDateTime: string): string {
  if (!localDateTime) return "";
  return localDateTime.length === 16
    ? `${localDateTime}:00+05:30`
    : `${localDateTime}+05:30`;
}

export function RideForm() {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [startsAt, setStartsAt] = useState("");
  const [endsAt, setEndsAt] = useState("");
  const [meetingPoint, setMeetingPoint] = useState("");
  const [destination, setDestination] = useState("");
  const [distanceKm, setDistanceKm] = useState("120");
  const [pace, setPace] = useState("Cruising 80–90 km/h · all bikes welcome");
  const [directionsUrl, setDirectionsUrl] = useState("");
  const [discussionUrl, setDiscussionUrl] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [description, setDescription] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const response = await fetch("/api/rides", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          startsAt: toIstIso(startsAt),
          endsAt: toIstIso(endsAt),
          meetingPoint,
          destination,
          distanceKm: Number(distanceKm),
          pace,
          directionsUrl: directionsUrl.trim() || undefined,
          discussionUrl: discussionUrl.trim() || undefined,
          imageUrl: imageUrl.trim() || undefined,
          description,
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data.ride?.slug) {
        setError(data.message ?? "Could not publish ride.");
        return;
      }
      router.push(`/rides/${data.ride.slug}`);
      router.refresh();
    } catch {
      setError("Network error while creating ride. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-6 max-w-2xl">
      <div className="space-y-2">
        <Label htmlFor="ride-title">Ride title</Label>
        <Input
          id="ride-title"
          required
          minLength={6}
          maxLength={120}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Sunday breakfast run to DD Hills"
          className="h-11"
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="ride-starts">Roll-out time (IST)</Label>
          <Input
            id="ride-starts"
            type="datetime-local"
            required
            value={startsAt}
            onChange={(e) => setStartsAt(e.target.value)}
            className="h-11"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="ride-ends">Estimated wrap-up (IST)</Label>
          <Input
            id="ride-ends"
            type="datetime-local"
            required
            value={endsAt}
            onChange={(e) => setEndsAt(e.target.value)}
            className="h-11"
          />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="ride-meetup">Meeting point</Label>
          <Input
            id="ride-meetup"
            required
            value={meetingPoint}
            onChange={(e) => setMeetingPoint(e.target.value)}
            placeholder="Hebbal Esteem Mall / Kaggalipura Shell"
            className="h-11"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="ride-dest">Destination</Label>
          <Input
            id="ride-dest"
            required
            value={destination}
            onChange={(e) => setDestination(e.target.value)}
            placeholder="Devarayanadurga (DD Hills)"
            className="h-11"
          />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="ride-distance">Round-trip distance (km)</Label>
          <Input
            id="ride-distance"
            type="number"
            min={5}
            max={2000}
            required
            value={distanceKm}
            onChange={(e) => setDistanceKm(e.target.value)}
            className="h-11"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="ride-pace">Pace &amp; experience level</Label>
          <Input
            id="ride-pace"
            required
            value={pace}
            onChange={(e) => setPace(e.target.value)}
            placeholder="Cruising 80–90 km/h · beginners welcome"
            className="h-11"
          />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="ride-maps">Google Maps route / pin (optional)</Label>
          <Input
            id="ride-maps"
            type="url"
            value={directionsUrl}
            onChange={(e) => setDirectionsUrl(e.target.value)}
            placeholder="https://maps.app.goo.gl/…"
            className="h-11"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="ride-thread">WhatsApp or Reddit thread link (optional)</Label>
          <Input
            id="ride-thread"
            type="url"
            value={discussionUrl}
            onChange={(e) => setDiscussionUrl(e.target.value)}
            placeholder="https://chat.whatsapp.com/… or reddit.com/…"
            className="h-11"
          />
        </div>
      </div>

      <ImageUrlField
        id="ride-image"
        label="Route or bike photo URL (optional)"
        value={imageUrl}
        onChange={setImageUrl}
        placeholder="https://… (scenic road, meetup spot, or motorcycle photo)"
        pickerTitle="Choose a ride cover photo"
        defaultQuery="motorcycle mountain road"
        previewAspect="16/9"
      />

      <div className="space-y-2">
        <Label htmlFor="ride-desc">Plan, stops &amp; gear requirements</Label>
        <Textarea
          id="ride-desc"
          required
          minLength={20}
          maxLength={2000}
          rows={4}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Tank up before meeting point, breakfast stop details, gear rules (full-face helmet, jacket, gloves, boots), return timing…"
        />
      </div>

      {error && (
        <p role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm">
          {error}
        </p>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={busy} className="min-h-11">
          {busy ? "Publishing…" : "Publish ride"}
        </Button>
        <Button asChild variant="outline" className="min-h-11">
          <Link href="/rides">Cancel</Link>
        </Button>
      </div>
    </form>
  );
}

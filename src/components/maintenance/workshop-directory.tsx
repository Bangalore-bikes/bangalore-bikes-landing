"use client";

import {
  Camera,
  ExternalLink,
  MapPin,
  MessageSquarePlus,
  Plus,
  Search,
  Star,
  Trash2,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useId, useState, type FormEvent } from "react";

import { ImageUrlField } from "@/components/media/image-url-field";
import { CoverImage } from "@/components/posts/cover-image";
import { Avatar } from "@/components/user/avatar";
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
import { Textarea } from "@/components/ui/textarea";
import { BENGALURU_AREAS, type BengaluruArea, type WorkshopEntry } from "@/data/workshops";
import { useAppDispatch, useViewerState } from "@/hooks/use-viewer";
import { notifyViewerChanged } from "@/lib/viewer-events";
import { clearViewer } from "@/store/viewer-slice";
import type { WorkshopReviewRow, WorkshopReviewSummary } from "@/lib/workshops/reviews";

const AREAS: Array<"All" | BengaluruArea> = [
  "All",
  ...BENGALURU_AREAS,
];

function formatReviewDate(iso: string): string {
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  }).format(new Date(iso));
}

function WorkshopReviewsPanel({
  workshopSlug,
  workshopName,
  onSummaryChange,
}: {
  workshopSlug: string;
  workshopName: string;
  onSummaryChange: (summary: WorkshopReviewSummary) => void;
}) {
  const endpoint = `/api/workshops/${workshopSlug}/reviews`;
  const dispatch = useAppDispatch();
  const { status: viewerStatus, user: reduxViewer } = useViewerState();
  const [reviews, setReviews] = useState<WorkshopReviewRow[] | null>(null);
  const [apiViewer, setApiViewer] = useState<{ id: string; role: string } | null>(null);
  const [enabled, setEnabled] = useState(true);
  const [rating, setRating] = useState(5);
  const [bikeModel, setBikeModel] = useState("");
  const [visitMonth, setVisitMonth] = useState("");
  const [reviewImageUrl, setReviewImageUrl] = useState("");
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const viewer =
    viewerStatus === "ready"
      ? reduxViewer
        ? { id: reduxViewer.id ?? "", role: reduxViewer.role }
        : null
      : apiViewer;

  const syncSummary = useCallback(
    (rows: WorkshopReviewRow[]) => {
      const latestPhoto = rows.find((item) => item.imageUrl)?.imageUrl ?? null;
      if (rows.length === 0) {
        onSummaryChange({
          workshopSlug,
          count: 0,
          averageRating: 0,
          coverImageUrl: null,
        });
        return;
      }
      const total = rows.reduce((sum, item) => sum + item.rating, 0);
      onSummaryChange({
        workshopSlug,
        count: rows.length,
        averageRating: Math.round((total / rows.length) * 10) / 10,
        coverImageUrl: latestPhoto,
      });
    },
    [onSummaryChange, workshopSlug],
  );

  useEffect(() => {
    let active = true;
    fetch(endpoint, { cache: "no-store" })
      .then((res) => res.json())
      .then((data) => {
        if (!active) return;
        const rows = (data.reviews ?? []) as WorkshopReviewRow[];
        setReviews(rows);
        setApiViewer(data.viewer ?? null);
        setEnabled(data.enabled !== false);
      })
      .catch(() => {
        if (!active) return;
        setReviews([]);
      });
    return () => {
      active = false;
    };
  }, [endpoint]);

  async function submitReview(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          rating,
          bikeModel: bikeModel.trim() || undefined,
          visitMonth: visitMonth.trim() || undefined,
          imageUrl: reviewImageUrl.trim() || undefined,
          body: body.trim(),
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        if (response.status === 401) {
          dispatch(clearViewer());
          notifyViewerChanged({ local: false });
        }
        setError(data.message ?? "Could not save your review.");
        return;
      }
      const rows = (data.reviews ?? []) as WorkshopReviewRow[];
      setReviews(rows);
      syncSummary(rows);
      setBody("");
      setBikeModel("");
      setVisitMonth("");
      setReviewImageUrl("");
      setRating(5);
    } catch {
      setError("Network error while saving review. Try again.");
    } finally {
      setBusy(false);
    }
  }

  async function removeReview(reviewId: string) {
    setBusy(true);
    setError(null);
    try {
      const response = await fetch(
        `${endpoint}?reviewId=${encodeURIComponent(reviewId)}`,
        { method: "DELETE" },
      );
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(data.message ?? "Could not delete the review.");
        return;
      }
      const rows = (data.reviews ?? []) as WorkshopReviewRow[];
      setReviews(rows);
      syncSummary(rows);
    } catch {
      setError("Network error while deleting review. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-4 space-y-5 border-t border-border pt-5">
      {reviews === null ? (
        <p className="text-sm text-muted-foreground">Loading rider experiences…</p>
      ) : reviews.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          No website rider reviews for {workshopName} yet. Share yours below after a visit.
        </p>
      ) : (
        <ul className="space-y-3">
          {reviews.map((review) => (
            <li
              key={review.id}
              className="space-y-2 rounded-lg border border-border bg-background/60 p-4"
            >
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                <Avatar
                  name={review.author.displayName}
                  handle={review.author.handle}
                  src={review.author.avatarUrl}
                  size="xs"
                />
                <Link
                  href={`/writers/${review.author.handle}`}
                  className="font-medium hover:underline"
                >
                  {review.author.displayName}
                </Link>
                {review.author.bikeFlair && (
                  <span className="rounded-full bg-secondary px-2 py-0.5 text-[11px] text-secondary-foreground">
                    {review.author.bikeFlair}
                  </span>
                )}
                <span className="inline-flex items-center gap-1 font-semibold text-foreground tabular-nums">
                  <Star className="size-3.5 fill-dixie text-dixie" aria-hidden="true" />
                  {review.rating}/5
                </span>
                {review.bikeModel && (
                  <span className="text-muted-foreground">Bike: {review.bikeModel}</span>
                )}
                {review.visitMonth && (
                  <span className="text-muted-foreground">Visited {review.visitMonth}</span>
                )}
                <time className="text-muted-foreground" dateTime={review.createdAt}>
                  {formatReviewDate(review.createdAt)}
                </time>
                {viewer && (viewer.id === review.author.id || viewer.role === "moderator") && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void removeReview(review.id)}
                    className="ml-auto inline-flex items-center gap-1 text-muted-foreground hover:text-destructive"
                  >
                    <Trash2 className="size-3.5" aria-hidden="true" />
                    <span>Delete</span>
                  </button>
                )}
              </div>
              <div className={review.imageUrl ? "grid gap-3 sm:grid-cols-[160px_1fr] sm:items-start" : ""}>
                {review.imageUrl && (
                  <div className="aspect-[4/3] w-full overflow-hidden rounded-lg border border-border bg-muted">
                    <CoverImage
                      src={review.imageUrl}
                      alt={`${workshopName} review photo by ${review.author.displayName}`}
                      width={480}
                      height={360}
                      className="h-full w-full object-cover"
                    />
                  </div>
                )}
                <p className="text-sm leading-relaxed whitespace-pre-wrap">{review.body}</p>
              </div>
            </li>
          ))}
        </ul>
      )}

      {enabled &&
        (viewer ? (
          <form onSubmit={submitReview} className="space-y-4 rounded-lg border border-border p-4">
            <p className="text-sm font-medium">Share your experience at {workshopName}</p>
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor={`rating-${workshopSlug}`}>Rating</Label>
                <Select
                  value={String(rating)}
                  onValueChange={(value) => setRating(Number(value))}
                >
                  <SelectTrigger id={`rating-${workshopSlug}`} className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {[5, 4, 3, 2, 1].map((value) => (
                      <SelectItem key={value} value={String(value)}>
                        {value} / 5
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor={`bike-${workshopSlug}`}>Motorcycle serviced</Label>
                <Input
                  id={`bike-${workshopSlug}`}
                  value={bikeModel}
                  maxLength={60}
                  onChange={(event) => setBikeModel(event.target.value)}
                  placeholder="e.g. Interceptor 650"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor={`visit-${workshopSlug}`}>Visit month</Label>
                <Input
                  id={`visit-${workshopSlug}`}
                  value={visitMonth}
                  maxLength={24}
                  onChange={(event) => setVisitMonth(event.target.value)}
                  placeholder="e.g. Nov 2026"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor={`body-${workshopSlug}`}>What work was done and how was it?</Label>
              <Textarea
                id={`body-${workshopSlug}`}
                value={body}
                rows={3}
                maxLength={1200}
                onChange={(event) => setBody(event.target.value)}
                placeholder="Mention diagnostics, communication, estimate clarity and work quality (20+ chars)."
              />
            </div>

            <ImageUrlField
              id={`review-image-${workshopSlug}`}
              label="Garage or bike service photo URL (optional)"
              value={reviewImageUrl}
              onChange={setReviewImageUrl}
              placeholder="https://… (photo of the bay, bike, or bill)"
              pickerTitle="Choose a workshop or motorcycle photo"
              defaultQuery="motorcycle workshop garage"
              previewAspect="4/3"
            />

            {error && (
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
            )}

            <Button type="submit" disabled={busy || body.trim().length < 20} className="min-h-10">
              {busy ? "Posting…" : "Post workshop review"}
            </Button>
          </form>
        ) : viewerStatus === "ready" && reviews !== null ? (
          <p className="text-sm text-muted-foreground">
            <Link
              href="/login?next=/maintenance/garages"
              className="font-medium underline underline-offset-4"
            >
              Sign in
            </Link>{" "}
            to share your workshop review or service experience.
          </p>
        ) : null)}
    </div>
  );
}

export function WorkshopDirectory({
  workshops,
  initialSummaries,
}: {
  workshops: readonly WorkshopEntry[];
  initialSummaries: Record<string, WorkshopReviewSummary>;
}) {
  const router = useRouter();
  const searchId = useId();
  const [query, setQuery] = useState("");
  const [area, setArea] = useState<"All" | BengaluruArea>("All");
  const [openSlug, setOpenSlug] = useState<string | null>(workshops[0]?.slug ?? null);
  const [summaries, setSummaries] =
    useState<Record<string, WorkshopReviewSummary>>(initialSummaries);
  const [suggestOpen, setSuggestOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [newArea, setNewArea] = useState<BengaluruArea>("South / JP Nagar & Jayanagar");
  const [newSpecs, setNewSpecs] = useState("General Service, Multi-brand");
  const [newMap, setNewMap] = useState("");
  const [newImage, setNewImage] = useState("");
  const [newSummary, setNewSummary] = useState("");
  const [suggestBusy, setSuggestBusy] = useState(false);
  const [suggestMsg, setSuggestMsg] = useState("");
  const [suggestErr, setSuggestErr] = useState("");

  async function submitSuggestion(event: FormEvent) {
    event.preventDefault();
    setSuggestBusy(true);
    setSuggestErr("");
    setSuggestMsg("");
    try {
      const specialities = newSpecs
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean)
        .slice(0, 4);
      const response = await fetch("/api/workshops", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newName.trim(),
          area: newArea,
          specialities,
          summary: newSummary.trim(),
          mapUrl: newMap.trim() || undefined,
          imageUrl: newImage.trim() || undefined,
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (response.status === 401) {
        setSuggestErr("Sign in first to suggest a Bengaluru workshop.");
        return;
      }
      if (!response.ok) {
        setSuggestErr(data.message ?? "Could not submit workshop.");
        return;
      }
      setNewName("");
      setNewMap("");
      setNewImage("");
      setNewSummary("");
      setSuggestMsg(
        data.status === "published"
          ? "Workshop added to the directory."
          : "Submitted for moderator review — it will appear once approved.",
      );
      if (data.status === "published") router.refresh();
    } catch {
      setSuggestErr("Network error while submitting workshop.");
    } finally {
      setSuggestBusy(false);
    }
  }

  const updateSummary = useCallback((summary: WorkshopReviewSummary) => {
    setSummaries((prev) => ({ ...prev, [summary.workshopSlug]: summary }));
  }, []);

  const normalized = query.trim().toLocaleLowerCase("en");
  const visible = workshops.filter((workshop) => {
    const matchesArea = area === "All" || workshop.area === area;
    if (!matchesArea) return false;
    if (!normalized) return true;
    const text = [
      workshop.name,
      workshop.area,
      workshop.summary,
      ...workshop.specialities,
    ]
      .join(" ")
      .toLocaleLowerCase("en");
    return text.includes(normalized);
  });

  return (
    <div className="space-y-6">
      <div className="space-y-4">
        <div className="max-w-md space-y-2">
          <label htmlFor={searchId} className="block text-sm font-medium">
            Search workshop, area or speciality
          </label>
          <div className="relative">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              id={searchId}
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Try HSR, Royal Enfield, ABS..."
              className="min-h-11 pl-9"
            />
          </div>
        </div>

        <fieldset>
          <legend className="mb-2 text-sm font-medium">Bengaluru area</legend>
          <div className="flex flex-wrap gap-2">
            {AREAS.map((item) => (
              <Button
                key={item}
                type="button"
                variant={area === item ? "secondary" : "outline"}
                className="min-h-10"
                aria-pressed={area === item}
                onClick={() => setArea(item)}
              >
                {item === "All" ? "All areas" : item}
              </Button>
            ))}
          </div>
        </fieldset>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
        <p role="status" aria-live="polite" className="text-sm text-muted-foreground">
          {visible.length} {visible.length === 1 ? "workshop" : "workshops"} listed
        </p>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="gap-1.5"
          aria-expanded={suggestOpen}
          onClick={() => setSuggestOpen((prev) => !prev)}
        >
          <Plus className="size-4" aria-hidden="true" />
          <span>{suggestOpen ? "Close form" : "Suggest a workshop"}</span>
        </Button>
      </div>

      {suggestOpen && (
        <form
          onSubmit={submitSuggestion}
          className="space-y-4 rounded-xl border border-border bg-card p-5"
        >
          <div className="space-y-1">
            <h3 className="text-lg font-semibold">Suggest a Bengaluru workshop</h3>
            <p className="text-xs text-muted-foreground">
              Only add garages you have visited yourself. Trusted authors publish
              immediately; new accounts go through moderation.
            </p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="suggest-name">Workshop name</Label>
              <Input
                id="suggest-name"
                required
                minLength={3}
                maxLength={80}
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="e.g. Torque Garage Koramangala"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="suggest-area">Bengaluru area</Label>
              <Select
                value={newArea}
                onValueChange={(value) => setNewArea(value as BengaluruArea)}
              >
                <SelectTrigger id="suggest-area" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {AREAS.filter((item) => item !== "All").map((item) => (
                    <SelectItem key={item} value={item}>
                      {item}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="suggest-specs">Specialities (comma-separated)</Label>
              <Input
                id="suggest-specs"
                required
                value={newSpecs}
                onChange={(e) => setNewSpecs(e.target.value)}
                placeholder="General Service, Suspension, KTM"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="suggest-map">Google Maps link (optional)</Label>
              <Input
                id="suggest-map"
                type="url"
                value={newMap}
                onChange={(e) => setNewMap(e.target.value)}
                placeholder="https://maps.app.goo.gl/…"
              />
            </div>
          </div>
          <ImageUrlField
            id="suggest-image"
            label="Workshop photo URL (optional)"
            value={newImage}
            onChange={setNewImage}
            placeholder="https://… (storefront, service bay, or link from public photos)"
            pickerTitle="Choose a workshop photo"
            defaultQuery="motorcycle mechanic garage"
            previewAspect="4/3"
          />
          <div className="space-y-1.5">
            <Label htmlFor="suggest-summary">Your service experience</Label>
            <Textarea
              id="suggest-summary"
              required
              minLength={25}
              maxLength={600}
              rows={3}
              value={newSummary}
              onChange={(e) => setNewSummary(e.target.value)}
              placeholder="Which bike did you take, what work was done, and what should other riders check upfront? (25+ chars)"
            />
          </div>
          {suggestErr && (
            <p role="alert" className="text-sm text-destructive">
              {suggestErr}
            </p>
          )}
          {suggestMsg && (
            <p role="status" className="text-sm text-emerald-600">
              {suggestMsg}
            </p>
          )}
          <Button type="submit" disabled={suggestBusy}>
            {suggestBusy ? "Submitting…" : "Submit workshop"}
          </Button>
        </form>
      )}

      {visible.length === 0 ? (
        <div className="rounded-xl border bg-card p-8 text-center">
          <h3 className="text-lg font-semibold">No matching workshops</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            Clear your search or choose another area of Bengaluru.
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {visible.map((workshop) => {
            const summary = summaries[workshop.slug];
            const isOpen = openSlug === workshop.slug;
            const photoUrl = workshop.imageUrl ?? summary?.coverImageUrl ?? null;
            return (
              <article
                key={workshop.slug}
                className="overflow-hidden rounded-xl border border-border bg-card p-5 sm:p-6"
              >
                <div className="grid gap-5 md:grid-cols-[240px_1fr] lg:grid-cols-[270px_1fr] md:items-start">
                  <div className="overflow-hidden rounded-lg border border-border bg-muted">
                    {photoUrl ? (
                      <div className="aspect-[4/3] w-full">
                        <CoverImage
                          src={photoUrl}
                          alt={`${workshop.name} motorcycle workshop in ${workshop.area}`}
                          width={720}
                          height={540}
                          className="h-full w-full object-cover"
                        />
                      </div>
                    ) : (
                      <div className="flex aspect-[4/3] w-full flex-col items-center justify-center gap-2.5 bg-gradient-to-br from-charcoal-800 via-charcoal-900 to-charcoal-950 p-4 text-center text-white/85">
                        <Camera className="size-6 text-dixie" aria-hidden="true" />
                        <div className="space-y-0.5">
                          <p className="text-xs font-medium text-white">No workshop photo yet</p>
                          <p className="text-[11px] text-white/65">
                            Add a photo URL via a review below
                          </p>
                        </div>
                        <Button
                          type="button"
                          size="sm"
                          variant="secondary"
                          className="h-8 text-xs"
                          onClick={() => setOpenSlug(workshop.slug)}
                        >
                          Add photo URL
                        </Button>
                      </div>
                    )}
                  </div>

                  <div className="min-w-0">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-1">
                        <h3 className="text-2xl font-semibold tracking-tight">
                          <Link
                            href={`/maintenance/garages/${workshop.slug}`}
                            className="underline decoration-border underline-offset-4 hover:decoration-current"
                          >
                            {workshop.name}
                          </Link>
                        </h3>
                        <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="size-3.5" aria-hidden="true" />
                            {workshop.area}
                          </span>
                          <span>· {workshop.attribution}</span>
                        </p>
                      </div>

                      <div className="text-sm font-medium tabular-nums">
                        {summary && summary.count > 0 ? (
                          <span className="inline-flex items-center gap-1.5 rounded-full border border-border px-3 py-1">
                            <Star className="size-3.5 fill-dixie text-dixie" aria-hidden="true" />
                            {summary.averageRating}/5 ({summary.count}{" "}
                            {summary.count === 1 ? "review" : "reviews"})
                          </span>
                        ) : (
                          <span className="text-xs text-muted-foreground">No rider reviews yet</span>
                        )}
                      </div>
                    </div>

                    <div className="mt-3 flex flex-wrap gap-2">
                      {workshop.specialities.map((tag) => (
                        <span
                          key={tag}
                          className="rounded-md border border-border px-2.5 py-0.5 text-xs text-muted-foreground"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>

                    <p className="mt-4 leading-relaxed">{workshop.summary}</p>
                    <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                      {workshop.disclaimer}
                    </p>

                    <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
                      <Link
                        href={`/maintenance/garages/${workshop.slug}`}
                        className="inline-flex min-h-10 items-center font-medium underline underline-offset-4"
                      >
                        Full garage page
                      </Link>

                      <Button
                        type="button"
                        variant="outline"
                        className="min-h-10 gap-2"
                        aria-expanded={isOpen}
                        onClick={() => setOpenSlug(isOpen ? null : workshop.slug)}
                      >
                        <MessageSquarePlus className="size-4" aria-hidden="true" />
                        <span>
                          {isOpen ? "Hide reviews" : "Reviews & share experience"}
                        </span>
                      </Button>

                      {workshop.mapUrl && (
                        <a
                          href={workshop.mapUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex min-h-10 items-center gap-1 underline underline-offset-4"
                        >
                          <span>Map linked by the author</span>
                          <ExternalLink className="size-3.5" aria-hidden="true" />
                        </a>
                      )}

                      {workshop.sourceUrl && (
                        <a
                          href={workshop.sourceUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex min-h-10 items-center gap-1 text-muted-foreground underline underline-offset-4 hover:text-foreground"
                        >
                          <span>{workshop.sourceLabel ?? "Original discussion"}</span>
                          <ExternalLink className="size-3.5" aria-hidden="true" />
                        </a>
                      )}
                    </div>
                  </div>
                </div>

                {isOpen && (
                  <WorkshopReviewsPanel
                    workshopSlug={workshop.slug}
                    workshopName={workshop.name}
                    onSummaryChange={updateSummary}
                  />
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function WorkshopSlugReviews({
  workshopSlug,
  workshopName,
  initialSummary,
}: {
  workshopSlug: string;
  workshopName: string;
  initialSummary: WorkshopReviewSummary | null;
}) {
  const [summary, setSummary] = useState<WorkshopReviewSummary | null>(initialSummary);
  return (
    <section aria-labelledby="workshop-reviews-heading" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="workshop-reviews-heading" className="text-2xl font-semibold">
          Rider reviews for {workshopName}
        </h2>
        {summary && summary.count > 0 ? (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-border px-3 py-1 text-sm font-medium tabular-nums">
            <Star className="size-3.5 fill-dixie text-dixie" aria-hidden="true" />
            {summary.averageRating}/5 ({summary.count}{" "}
            {summary.count === 1 ? "review" : "reviews"})
          </span>
        ) : (
          <span className="text-xs text-muted-foreground">No rider reviews yet</span>
        )}
      </div>
      <WorkshopReviewsPanel
        workshopSlug={workshopSlug}
        workshopName={workshopName}
        onSummaryChange={setSummary}
      />
    </section>
  );
}

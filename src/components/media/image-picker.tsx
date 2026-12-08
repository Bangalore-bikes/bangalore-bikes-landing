"use client";

import { Loader2, Search } from "lucide-react";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import type { PublicImage } from "@/lib/images/openverse";

export type PickedImage = {
  url: string;
  /** A ready-made credit line, or null when the source is unknown. */
  credit: string | null;
  alt: string;
  sourceUrl?: string | null;
};

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSelect: (image: PickedImage) => void;
  title?: string;
  description?: string;
  defaultQuery?: string;
};

type SearchState = {
  results: PublicImage[];
  query: string;
  licenseNote: string;
};

function creditFor(image: PublicImage): string | null {
  if (!image.creator) return null;
  return `Photo: ${image.creator} · ${image.license}`;
}

export function ImagePicker({
  open,
  onOpenChange,
  onSelect,
  title = "Find a photo",
  description = "Search a library of public-domain photographs. Nothing is uploaded — the image stays where it lives and we save its link.",
  defaultQuery = "",
}: Props) {
  const [term, setTerm] = useState(defaultQuery);
  const [state, setState] = useState<SearchState | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [manualUrl, setManualUrl] = useState("");
  const request = useRef<AbortController | null>(null);
  const searchedFor = useRef("");

  const runSearch = useCallback(async (query: string) => {
    const trimmed = query.trim();
    if (trimmed.length < 2) return;
    searchedFor.current = trimmed;
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setLoading(true);
    setError("");
    try {
      const response = await fetch(
        `/api/images/search?q=${encodeURIComponent(trimmed)}`,
        { signal: controller.signal, cache: "no-store" },
      );
      const data = (await response.json().catch(() => ({}))) as {
        results?: PublicImage[];
        query?: string;
        licenseNote?: string;
        message?: string;
      };
      if (!response.ok) {
        setState({ results: [], query: trimmed, licenseNote: "" });
        setError(data.message ?? "The search failed. Try another word.");
        return;
      }
      setState({
        results: data.results ?? [],
        query: data.query ?? trimmed,
        licenseNote: data.licenseNote ?? "",
      });
    } catch (caught) {
      if (caught instanceof Error && caught.name === "AbortError") return;
      setError("Could not reach the photo library. Check your connection.");
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!open) {
      request.current?.abort();
      setLoading(false);
      return;
    }
    setTerm((current) => current || defaultQuery);
    if (defaultQuery.trim().length >= 2 && searchedFor.current !== defaultQuery.trim()) {
      void runSearch(defaultQuery);
    }
  }, [defaultQuery, open, runSearch]);

  function submit(event: FormEvent) {
    event.preventDefault();
    void runSearch(term);
  }

  function pickFromUrl() {
    const url = manualUrl.trim();
    if (!/^https:\/\/\S+$/i.test(url)) {
      setError("Paste a full https:// image link.");
      return;
    }
    onSelect({ url, credit: null, alt: "" });
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-4xl">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>

        <form onSubmit={submit} className="flex gap-2">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              value={term}
              onChange={(event) => setTerm(event.target.value)}
              placeholder="Nandi Hills, Western Ghats, motorcycle…"
              aria-label="Search public-domain photos"
              className="h-11 pl-9"
              autoFocus
            />
          </div>
          <Button type="submit" className="h-11" disabled={loading || term.trim().length < 2}>
            {loading ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : "Search"}
          </Button>
        </form>

        {error && (
          <p role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm">
            {error}
          </p>
        )}

        <div className="-mx-1 min-h-56 flex-1 overflow-y-auto px-1">
          {loading && !state ? (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {Array.from({ length: 6 }).map((_, index) => (
                <div key={index} className="aspect-[4/3] animate-pulse rounded-lg bg-muted" />
              ))}
            </div>
          ) : state && state.results.length > 0 ? (
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {state.results.map((image) => (
                <li key={image.id}>
                  <button
                    type="button"
                    onClick={() => {
                      onSelect({
                        url: image.url,
                        credit: creditFor(image),
                        alt: image.title,
                        sourceUrl: image.sourceUrl,
                      });
                      onOpenChange(false);
                    }}
                    className="group block w-full overflow-hidden rounded-lg border bg-card text-left transition-colors hover:border-dixie focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                  >
                    <span className="block aspect-[4/3] overflow-hidden bg-muted">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={image.thumbnail}
                        alt=""
                        loading="lazy"
                        decoding="async"
                        referrerPolicy="no-referrer"
                        className="size-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                      />
                    </span>
                    <span className="block p-2">
                      <span className="line-clamp-1 text-xs font-medium">{image.title}</span>
                      <span className="mt-0.5 flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
                        <span className="truncate">{image.creator ?? "Unknown photographer"}</span>
                        <span className="shrink-0 rounded-full bg-muted px-1.5 py-0.5 text-[10px] uppercase tracking-wide">
                          {image.license}
                        </span>
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          ) : state ? (
            <div className="flex h-56 flex-col items-center justify-center gap-2 rounded-lg border border-dashed px-6 text-center">
              <p className="font-medium">No public-domain photos for “{state.query}”</p>
              <p className="max-w-md text-sm text-muted-foreground">
                Try a place, a region, or a broader word — “Karnataka”, “Western Ghats”,
                “motorcycle”. You can also paste a direct image link below.
              </p>
            </div>
          ) : (
            <div className="flex h-56 flex-col items-center justify-center gap-2 rounded-lg border border-dashed px-6 text-center">
              <p className="font-medium">Search by place or subject</p>
              <p className="max-w-md text-sm text-muted-foreground">
                Results are CC0 or public-domain, so they are safe to publish. The
                photographer is credited when their name is available.
              </p>
            </div>
          )}
        </div>

        <div className="space-y-2 border-t pt-4">
          <label htmlFor="manual-image-url" className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Or paste a direct image link
          </label>
          <div className="flex gap-2">
            <Input
              id="manual-image-url"
              value={manualUrl}
              onChange={(event) => setManualUrl(event.target.value)}
              placeholder="https://images.example.com/ride.jpg"
              className="h-10"
            />
            <Button type="button" variant="outline" className="h-10" onClick={pickFromUrl}>
              Use link
            </Button>
          </div>
          <p className="text-[11px] text-muted-foreground">
            Search provided by Openverse. Only CC0 and public-domain marks are shown.
          </p>
        </div>
      </DialogContent>
    </Dialog>
  );
}

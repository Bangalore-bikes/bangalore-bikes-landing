"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowUpRight, Compass } from "lucide-react";

import { CoverImage } from "@/components/posts/cover-image";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { fallbackDestinationPhoto } from "@/lib/destinations/fallback-photo";

export type PickerDestination = {
  name: string;
  slug: string;
  href: string;
  km: number;
  kind: string;
  imageUrl?: string | null;
  from: string;
  to: string;
};

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const DISTANCES = [
  { label: "Under 60 km", max: 60 },
  { label: "Under 100 km", max: 100 },
  { label: "Under 150 km", max: 150 },
  { label: "Any distance", max: Infinity },
];

function inSeason(item: PickerDestination, month: number): boolean {
  const from = MONTHS.indexOf(item.from);
  const to = MONTHS.indexOf(item.to);
  if (from === -1 || to === -1) return true;
  return from <= to ? month >= from && month <= to : month >= from || month <= to;
}

/** Filters the 2010 destination record by distance, month and type. Not current advice. */
export function RidePicker({
  items,
  directoryTotal,
  archiveTotal,
}: {
  items: PickerDestination[];
  directoryTotal: number | null;
  archiveTotal: number;
}) {
  const [maxIndex, setMaxIndex] = useState(1);
  const [month, setMonth] = useState(() => new Date().getMonth());
  const [kind, setKind] = useState("all");

  const kinds = useMemo(
    () => Array.from(new Set(items.map((item) => item.kind))).sort(),
    [items],
  );

  const results = useMemo(() => {
    const max = DISTANCES[maxIndex].max;
    return items
      .filter(
        (item) =>
          item.km <= max &&
          inSeason(item, month) &&
          (kind === "all" || item.kind === kind),
      )
      .sort((a, b) => a.km - b.km);
  }, [items, maxIndex, month, kind]);

  return (
    <div>
      <div className="flex flex-wrap items-end gap-3">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Distance">
          {DISTANCES.map((option, index) => (
            <button
              key={option.label}
              type="button"
              aria-pressed={maxIndex === index}
              onClick={() => setMaxIndex(index)}
              className={`min-h-11 rounded-full border px-4 text-sm font-medium transition-colors ${
                maxIndex === index
                  ? "border-dixie bg-dixie text-black"
                  : "border-border hover:border-dixie"
              }`}
            >
              {option.label}
            </button>
          ))}
        </div>
        <div className="flex flex-col gap-1.5 text-xs text-muted-foreground">
          <span id="ride-picker-month-label">Month</span>
          <Select
            value={String(month)}
            onValueChange={(value) => setMonth(Number(value))}
          >
            <SelectTrigger
              aria-labelledby="ride-picker-month-label"
              className="min-h-11 w-[108px]"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {MONTHS.map((name, index) => (
                <SelectItem key={name} value={String(index)}>
                  {name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="flex flex-col gap-1.5 text-xs text-muted-foreground">
          <span id="ride-picker-type-label">Type</span>
          <Select value={kind} onValueChange={setKind}>
            <SelectTrigger
              aria-labelledby="ride-picker-type-label"
              className="min-h-11 min-w-[160px]"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Anything</SelectItem>
              {kinds.map((name) => (
                <SelectItem key={name} value={name}>
                  {name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <p className="mt-5 text-sm text-muted-foreground" aria-live="polite">
        {results.length} {results.length === 1 ? "place" : "places"} match. Confirm
        current road and weather conditions before riding.
      </p>

      {results.length === 0 ? (
        <p className="mt-6 flex items-center gap-2 rounded-lg border border-dashed border-border p-6 text-muted-foreground">
          <Compass className="size-5" aria-hidden="true" /> Nothing fits. Try a longer distance
          or another month.
        </p>
      ) : (
        <ul className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {results.slice(0, 9).map((item) => {
            const photo = item.imageUrl || fallbackDestinationPhoto(item.kind, item.name);
            return (
              <li key={item.slug}>
                <Link
                  href={item.href}
                  className="lift group flex h-full flex-col overflow-hidden rounded-xl border border-border bg-card transition-shadow duration-200 hover:shadow-md"
                >
                  <div className="aspect-[16/10] w-full overflow-hidden bg-muted">
                    <CoverImage
                      src={photo}
                      alt={`${item.name} — ${item.kind} ride near Bangalore`}
                      width={720}
                      height={450}
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                  </div>
                  <div className="flex flex-1 items-start justify-between gap-3 p-4">
                    <span>
                      <span className="block font-semibold leading-snug group-hover:underline group-hover:underline-offset-4">
                        {item.name}
                      </span>
                      <span className="mt-1 block text-sm text-muted-foreground tabular-nums">
                        {item.km} km · {item.kind}
                      </span>
                    </span>
                    <ArrowUpRight
                      className="mt-1 size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-dixie"
                      aria-hidden="true"
                    />
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}

      <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-2">
        <Link
          href="/destinations"
          className="inline-flex min-h-11 items-center gap-2 font-medium underline underline-offset-4"
        >
          {directoryTotal !== null
            ? `Browse all ${directoryTotal} destinations`
            : "Browse all destinations"}
        </Link>
        <Link
          href="/destinations/archive"
          className="inline-flex min-h-11 items-center text-sm text-muted-foreground underline underline-offset-4 hover:text-foreground"
        >
          View the {archiveTotal}-place 2010 worksheet
        </Link>
      </div>
    </div>
  );
}

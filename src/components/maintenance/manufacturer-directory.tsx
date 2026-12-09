"use client";

import { ExternalLink, Search } from "lucide-react";
import { useId, useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type {
  ManufacturerCategory,
  ManufacturerEntry,
} from "@/data/manufacturers";

const CATEGORIES: Array<"All" | ManufacturerCategory> = [
  "All",
  "Everyday & Touring",
  "Performance & Sport",
  "Big Bikes & ADV",
  "Electric",
];

export function ManufacturerDirectory({
  entries,
}: {
  entries: readonly ManufacturerEntry[];
}) {
  const searchId = useId();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<"All" | ManufacturerCategory>("All");

  const normalized = query.trim().toLocaleLowerCase("en");
  const filtered = entries.filter((entry) => {
    const matchesCategory = category === "All" || entry.category === category;
    if (!matchesCategory) return false;
    if (!normalized) return true;
    const haystack = [
      entry.name,
      entry.category,
      entry.lookupMethod,
      entry.serviceNotes,
      ...entry.popularModels,
    ]
      .join(" ")
      .toLocaleLowerCase("en");
    return haystack.includes(normalized);
  });

  const hasFilters = query.length > 0 || category !== "All";

  return (
    <div className="space-y-6">
      <div className="grid gap-4 lg:grid-cols-[minmax(0,22rem)_1fr] lg:items-end">
        <div className="space-y-2">
          <label htmlFor={searchId} className="block text-sm font-medium">
            Search brand, model or keyword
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
              placeholder="Try Himalayan, KTM, VIN, coolant..."
              className="min-h-11 pl-9"
            />
          </div>
        </div>

        <fieldset>
          <legend className="mb-2 text-sm font-medium">Category</legend>
          <div className="flex flex-wrap gap-2">
            {CATEGORIES.map((item) => (
              <Button
                key={item}
                type="button"
                variant={category === item ? "secondary" : "outline"}
                className="min-h-10"
                aria-pressed={category === item}
                onClick={() => setCategory(item)}
              >
                {item === "All" ? "All brands" : item}
              </Button>
            ))}
          </div>
        </fieldset>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
        <p role="status" aria-live="polite" className="text-sm text-muted-foreground">
          {filtered.length} {filtered.length === 1 ? "manufacturer" : "manufacturers"} listed
        </p>
        {hasFilters && (
          <Button
            type="button"
            variant="ghost"
            className="h-9"
            onClick={() => {
              setQuery("");
              setCategory("All");
            }}
          >
            Clear filters
          </Button>
        )}
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-xl border bg-card p-8 text-center">
          <h3 className="text-lg font-semibold">No matching manufacturers</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            Try searching another model name or reset the category filter.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {filtered.map((brand) => (
            <article
              key={brand.slug}
              className="flex flex-col justify-between gap-4 rounded-xl border border-border bg-card p-5"
            >
              <div className="space-y-3">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h3 className="text-xl font-semibold tracking-tight">{brand.name}</h3>
                  <span className="text-xs font-medium text-muted-foreground">
                    {brand.category}
                  </span>
                </div>
                <p className="text-sm text-muted-foreground">{brand.lookupMethod}</p>
                <div className="space-y-1">
                  <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                    Common on Bengaluru rides
                  </p>
                  <p className="text-sm leading-relaxed">
                    {brand.popularModels.join(" · ")}
                  </p>
                </div>
                <p className="text-xs leading-relaxed text-muted-foreground">
                  {brand.serviceNotes}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-border pt-3 text-sm">
                <a
                  href={brand.manualPortalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-10 items-center gap-1.5 font-medium underline underline-offset-4"
                >
                  <span>{brand.manualPortalLabel}</span>
                  <ExternalLink className="size-3.5" aria-hidden="true" />
                </a>
                {brand.officialPortalUrl !== brand.manualPortalUrl && (
                  <a
                    href={brand.officialPortalUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-10 items-center gap-1.5 text-muted-foreground underline underline-offset-4 hover:text-foreground"
                  >
                    <span>Support home</span>
                    <ExternalLink className="size-3.5" aria-hidden="true" />
                  </a>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

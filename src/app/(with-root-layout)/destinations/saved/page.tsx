import type { Metadata } from "next";
import Link from "next/link";

import { savedPlaces, savedPlacePages } from "@/data/saved-places";
import {
  destinationPath,
  destinationSlugIndex,
  baseDestinationSlug,
} from "@/lib/destinations";
import { destinationArchive } from "@/data/wiki";
import {
  savedPlaceKind,
  savedPlaceMapsUrl,
  savedPlacePath,
} from "@/lib/savedPlaces";
import { itemListJsonLd, jsonLdScript } from "@/lib/seo/jsonld";
import { createPageMetadata } from "@/lib/siteMetadata";

export const metadata: Metadata = createPageMetadata("/destinations/saved");

const PAGE_SIZE = 60;

const listIds = savedPlaces.lists.map((list) => list.id);
const listById = new Map(savedPlaces.lists.map((list) => [list.id, list]));
const publishedIds = new Set(savedPlacePages.map((place) => place.id));

// Places that already have a 2010 worksheet page link there instead of to Maps.
const archiveSlugs = destinationSlugIndex(destinationArchive.rows);
const archiveByKey = new Map(
  destinationArchive.rows.map((row) => [
    baseDestinationSlug(row.name).replace(/-/g, ""),
    archiveSlugs[row.id],
  ]),
);
function archivePathFor(name: string): string | null {
  const key = baseDestinationSlug(name).replace(/-/g, "");
  for (const [slug, path] of archiveByKey) {
    if (slug.length >= 6 && key.includes(slug)) return destinationPath(path);
  }
  return null;
}

function pageHref(list: string, query: string, page: number): string {
  const params = new URLSearchParams();
  if (list !== "all") params.set("list", list);
  if (query) params.set("q", query);
  if (page > 1) params.set("page", String(page));
  const search = params.toString();
  return "/destinations/saved" + (search ? "?" + search : "");
}

export default async function SavedPlacesPage({
  searchParams,
}: {
  searchParams: Promise<{ list?: string; q?: string; page?: string }>;
}) {
  const raw = await searchParams;
  const list = listIds.includes(raw.list ?? "") ? raw.list! : "all";
  const query = (raw.q ?? "").trim().slice(0, 120);
  const requestedPage = Math.max(1, Number.parseInt(raw.page ?? "1", 10) || 1);

  const needle = query.toLowerCase();
  const matches = savedPlaces.places.filter((place) => {
    if (list !== "all" && !place.lists.includes(list)) return false;
    if (!needle) return true;
    return (
      place.name.toLowerCase().includes(needle) ||
      place.address.toLowerCase().includes(needle) ||
      savedPlaceKind(place).includes(needle)
    );
  });

  const totalPages = Math.max(1, Math.ceil(matches.length / PAGE_SIZE));
  const page = Math.min(requestedPage, totalPages);
  const start = (page - 1) * PAGE_SIZE;
  const visible = matches.slice(start, start + PAGE_SIZE);
  const filtered = list !== "all" || query.length > 0;

  return (
    <main className="w-full space-y-9 py-10 sm:py-16">
      {!filtered && page === 1 && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: jsonLdScript(
              itemListJsonLd({
                name: "Saved motorcycle places near Bengaluru",
                path: "/destinations/saved",
                items: visible
                  .map((place) => ({
                    name: place.name,
                    path: publishedIds.has(place.id)
                      ? savedPlacePath(place.id)
                      : savedPlaceMapsUrl(place),
                  }))
                  .slice(0, 20),
              }),
            ),
          }}
        />
      )}

      <header>
        <nav aria-label="Breadcrumb" className="text-sm">
          <ol className="flex flex-wrap items-center gap-2 text-muted-foreground">
            <li>
              <Link
                href="/destinations"
                className="min-h-11 inline-flex items-center underline underline-offset-4"
              >
                Destinations
              </Link>
            </li>
            <li aria-hidden="true">/</li>
            <li aria-current="page">Saved places</li>
          </ol>
        </nav>
        <h1 className="mt-4 text-4xl font-bold tracking-tight sm:text-5xl">
          Saved places, mapped.
        </h1>
        <p className="mt-5 max-w-prose text-lg leading-relaxed text-muted-foreground">
          {savedPlaces.places.length} pins from three public Google Maps lists,
          kept by riders in Bengaluru. Each pin has coordinates, a straight-line
          distance and a direct map link. Where one of us wrote something about
          the place, it has a page on this site.
        </p>
      </header>

      <aside
        aria-label="About this data"
        className="rounded-xl bg-secondary p-6 text-secondary-foreground"
      >
        <h2 className="text-lg font-semibold">What these numbers are</h2>
        <p className="mt-2 max-w-prose leading-relaxed">
          Distances are measured in a straight line from central Bengaluru, so
          they are always shorter than the road. Bookmarks are not
          recommendations: nobody checked opening hours, access or conditions.
          The three lists belong to their authors and stay on Google Maps.
        </p>
      </aside>

      <section aria-labelledby="saved-filter-title">
        <h2 id="saved-filter-title" className="sr-only">
          Filter saved places
        </h2>
        <form
          action="/destinations/saved"
          method="get"
          className="grid gap-4 sm:grid-cols-[2fr_1fr_auto] sm:items-end"
        >
          <div>
            <label htmlFor="saved-q" className="text-sm font-medium">
              Search by name, address or type
            </label>
            <input
              id="saved-q"
              name="q"
              type="search"
              defaultValue={query}
              maxLength={120}
              placeholder="Try Chunchi, dam or breakfast"
              className="mt-2 min-h-11 w-full rounded-md border border-input bg-background px-3 text-base"
            />
          </div>
          <div>
            <label htmlFor="saved-list" className="text-sm font-medium">
              List
            </label>
            <select
              id="saved-list"
              name="list"
              defaultValue={list}
              className="mt-2 min-h-11 w-full rounded-md border border-input bg-background px-3 text-base"
            >
              <option value="all">All three lists</option>
              {savedPlaces.lists.map((entry) => (
                <option key={entry.id} value={entry.id}>
                  {entry.title} ({entry.placeCount})
                </option>
              ))}
            </select>
          </div>
          <button
            type="submit"
            className="min-h-11 rounded-md bg-dixie px-5 font-semibold text-black"
          >
            Apply
          </button>
        </form>
        {filtered && (
          <p className="mt-3 text-sm">
            <Link
              href="/destinations/saved"
              className="inline-flex min-h-11 items-center underline underline-offset-4"
            >
              Clear filters and show every saved place
            </Link>
          </p>
        )}
      </section>

      <section aria-labelledby="saved-results-title">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <h2 id="saved-results-title" className="text-2xl font-semibold">
            {filtered ? "Matching places" : "Every saved place"}
          </h2>
          <p
            role="status"
            aria-live="polite"
            className="text-sm text-muted-foreground"
          >
            {matches.length === 0
              ? "No places match"
              : `Showing ${start + 1}–${start + visible.length} of ${matches.length}`}
          </p>
        </div>

        {matches.length === 0 ? (
          <div className="mt-6 space-y-4 rounded-xl border border-border p-6">
            <p className="text-muted-foreground">
              No saved place matches “{query}”
              {list !== "all" ? " in that list" : ""}. Try a shorter search, or
              clear the filters.
            </p>
            <Link
              href="/destinations/saved"
              className="inline-flex min-h-11 items-center font-medium underline underline-offset-4"
            >
              Show every saved place
            </Link>
          </div>
        ) : (
          <ol className="mt-6 divide-y divide-border border-y border-border">
            {visible.map((place) => {
              const archivePath = archivePathFor(place.name);
              const internal =
                publishedIds.has(place.id) || Boolean(archivePath);
              const href = publishedIds.has(place.id)
                ? savedPlacePath(place.id)
                : (archivePath ?? savedPlaceMapsUrl(place));
              return (
                <li
                  key={place.id}
                  id={"saved-" + place.id}
                  className="grid gap-x-6 gap-y-2 py-5 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_auto]"
                >
                  <div className="min-w-0">
                    <a
                      href={href}
                      {...(internal ? {} : { rel: "noopener noreferrer" })}
                      className="text-lg font-semibold underline decoration-border underline-offset-4 hover:decoration-current"
                    >
                      {place.name}
                    </a>
                    <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">
                      {place.address || "No address recorded by Google"}
                    </p>
                    <p className="mt-2 flex flex-wrap gap-2 text-xs">
                      {place.lists.map((id) => (
                        <span
                          key={id}
                          className="rounded-full border border-border px-2 py-0.5 text-muted-foreground"
                        >
                          {listById.get(id)?.title ?? id}
                        </span>
                      ))}
                    </p>
                  </div>
                  <div className="text-sm text-muted-foreground sm:text-right">
                    <p className="font-medium text-foreground">
                      {savedPlaceKind(place)}
                    </p>
                    <p className="mt-1 tabular-nums">
                      {place.distanceKm} km straight line
                    </p>
                  </div>
                  <div className="sm:self-center">
                    <a
                      href={href}
                      {...(internal ? {} : { rel: "noopener noreferrer" })}
                      className="inline-flex min-h-11 items-center text-sm font-medium underline underline-offset-4"
                    >
                      {internal ? "Read more" : "Open in Google Maps"}
                    </a>
                  </div>
                </li>
              );
            })}
          </ol>
        )}

        {totalPages > 1 && (
          <nav
            aria-label="Saved places pages"
            className="mt-6 flex flex-wrap items-center gap-3"
          >
            {page > 1 && (
              <Link
                href={pageHref(list, query, page - 1)}
                rel="prev"
                className="inline-flex min-h-11 items-center rounded-md border border-border px-4 text-sm font-medium"
              >
                Previous
              </Link>
            )}
            <span className="text-sm text-muted-foreground">
              Page {page} of {totalPages}
            </span>
            {page < totalPages && (
              <Link
                href={pageHref(list, query, page + 1)}
                rel="next"
                className="inline-flex min-h-11 items-center rounded-md border border-border px-4 text-sm font-medium"
              >
                Next
              </Link>
            )}
          </nav>
        )}
      </section>

      <section className="border-t border-border pt-7">
        <h2 className="text-xl font-semibold">The three lists</h2>
        <ul className="mt-4 space-y-4 text-sm">
          {savedPlaces.lists.map((entry) => (
            <li key={entry.id}>
              <a
                href={entry.shareUrl}
                rel="noopener noreferrer"
                className="font-medium underline underline-offset-4"
              >
                {entry.title}
              </a>{" "}
              <span className="text-muted-foreground">
                — {entry.placeCount} places, kept by {entry.author}
                {entry.note ? `: “${entry.note}”` : ""}
              </span>
            </li>
          ))}
        </ul>
        <p className="mt-4 max-w-prose text-sm text-muted-foreground">
          Lists change on Google Maps and this copy does not follow along
          automatically. The checked-in data comes from a one-off import; see{" "}
          <span className="font-mono text-xs">
            scripts/import-saved-places.mjs
          </span>
          .
        </p>
      </section>
    </main>
  );
}

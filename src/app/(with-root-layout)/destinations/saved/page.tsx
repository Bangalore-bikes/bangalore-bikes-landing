import type { Metadata } from "next";
import Link from "next/link";

import { getPostsClient, hasDatabaseConfig } from "@/lib/db";
import {
  savedPlaceKind,
  savedPlaceMapsUrl,
  savedPlacePath,
} from "@/lib/destinations/model";
import {
  countDestinations,
  listDestinationLists,
  listDestinations,
  type DestinationList,
  type DestinationRecord,
} from "@/lib/destinations/repository";
import { itemListJsonLd, jsonLdScript } from "@/lib/seo/jsonld";
import { createPageMetadata } from "@/lib/siteMetadata";

export const metadata: Metadata = createPageMetadata("/destinations/saved");

const PAGE_SIZE = 60;

function pageHref(list: string, query: string, page: number): string {
  const params = new URLSearchParams();
  if (list !== "all") params.set("list", list);
  if (query) params.set("q", query);
  if (page > 1) params.set("page", String(page));
  const search = params.toString();
  return "/destinations/saved" + (search ? "?" + search : "");
}

function internalHref(place: DestinationRecord): string | null {
  if (place.published) return savedPlacePath(place.id);
  return place.archivePath;
}

export default async function SavedPlacesPage({
  searchParams,
}: {
  searchParams: Promise<{ list?: string; q?: string; page?: string }>;
}) {
  const raw = await searchParams;
  const query = (raw.q ?? "").trim().slice(0, 120);
  const requestedPage = Math.max(1, Number.parseInt(raw.page ?? "1", 10) || 1);

  let lists: DestinationList[] = [];
  let places: DestinationRecord[] = [];
  let total = 0;
  let libraryTotal = 0;
  let databaseReady = hasDatabaseConfig();

  if (databaseReady) {
    try {
      const client = getPostsClient();
      lists = await listDestinationLists(client);
      const list = lists.some((entry) => entry.id === raw.list)
        ? raw.list!
        : "all";
      // "all" is the UI's sentinel for no list filter, not a list id.
      const listFilter = list === "all" ? undefined : list;
      libraryTotal = await countDestinations(client);
      total = await countDestinations(client, { list: listFilter, query });
      const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
      const page = Math.min(requestedPage, totalPages);
      places = await listDestinations(client, {
        list: listFilter,
        query,
        limit: PAGE_SIZE,
        offset: (page - 1) * PAGE_SIZE,
      });
    } catch {
      databaseReady = false;
      lists = [];
      places = [];
      total = 0;
      libraryTotal = 0;
    }
  }

  const list = lists.some((entry) => entry.id === raw.list) ? raw.list! : "all";
  const filtered = list !== "all" || query.length > 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const page = Math.min(requestedPage, totalPages);
  const start = (page - 1) * PAGE_SIZE;
  const listById = new Map(lists.map((entry) => [entry.id, entry]));
  const jsonLdPlaces = places
    .map((place) => ({ place, href: internalHref(place) }))
    .filter((entry): entry is { place: DestinationRecord; href: string } =>
      Boolean(entry.href),
    );

  return (
    <main className="w-full space-y-9 py-10 sm:py-16">
      {!filtered && page === 1 && jsonLdPlaces.length > 0 && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: jsonLdScript(
              itemListJsonLd({
                name: "Saved motorcycle places near Bengaluru",
                path: "/destinations/saved",
                items: jsonLdPlaces.slice(0, 20).map(({ place, href }) => ({
                  name: place.name,
                  path: href,
                })),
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
                className="inline-flex min-h-11 items-center underline underline-offset-4"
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
          {libraryTotal > 0 ? `${libraryTotal} pins` : "Pins"} from three public
          Google Maps lists, kept by riders in Bengaluru. Each pin has
          coordinates, a straight-line distance and a direct map link. Where one
          of us wrote something about the place, it has a page on this site.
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

      {!databaseReady ? (
        <p className="max-w-prose text-muted-foreground">
          The saved-places directory is not available on this deployment yet.
          The rest of the destination archive is unaffected.
        </p>
      ) : (
        <>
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
                  {lists.map((entry) => (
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
                {total === 0
                  ? "No places match"
                  : `Showing ${start + 1}–${start + places.length} of ${total}`}
              </p>
            </div>

            {total === 0 ? (
              <div className="mt-6 space-y-4 rounded-xl border border-border p-6">
                <p className="text-muted-foreground">
                  No saved place matches “{query}”
                  {list !== "all" ? " in that list" : ""}. Try a shorter search,
                  or clear the filters.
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
                {places.map((place) => {
                  const href = internalHref(place);
                  return (
                    <li
                      key={place.id}
                      id={"saved-" + place.id}
                      className="grid gap-x-6 gap-y-2 py-5 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_auto]"
                    >
                      <div className="min-w-0">
                        <a
                          href={href ?? savedPlaceMapsUrl(place)}
                          {...(href ? {} : { rel: "noopener noreferrer" })}
                          className="text-lg font-semibold underline decoration-border underline-offset-4 hover:decoration-current"
                        >
                          {place.name}
                        </a>
                        <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">
                          {place.address || "No address recorded by Google"}
                        </p>
                        <p className="mt-2 flex flex-wrap gap-2 text-xs">
                          {place.lists.map((entry) => (
                            <span
                              key={entry.id}
                              className="rounded-full border border-border px-2 py-0.5 text-muted-foreground"
                            >
                              {listById.get(entry.id)?.title ?? entry.title}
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
                          href={href ?? savedPlaceMapsUrl(place)}
                          {...(href ? {} : { rel: "noopener noreferrer" })}
                          className="inline-flex min-h-11 items-center text-sm font-medium underline underline-offset-4"
                        >
                          {href ? "Read more" : "Open in Google Maps"}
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
              {lists.map((entry) => (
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
              automatically. The directory reads the community database, which
              is refreshed with{" "}
              <span className="font-mono text-xs">npm run places:import</span>
              .
            </p>
          </section>
        </>
      )}
    </main>
  );
}

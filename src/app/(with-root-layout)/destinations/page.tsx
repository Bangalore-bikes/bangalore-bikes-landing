import type { Metadata } from "next";
import Link from "next/link";

import { ROUTE_COLLECTIONS } from "@/lib/destinations/collections";
import { fallbackDestinationPhoto } from "@/lib/destinations/fallback-photo";
import { CoverImage } from "@/components/posts/cover-image";
import { PlacesFilters } from "@/components/destinations/places-filters";
import { getPostsClient, hasDatabaseConfig } from "@/lib/db";
import {
  placeKind,
  placeMapsUrl,
  placePath,
} from "@/lib/destinations/model";
import {
  countDestinations,
  listDestinationKinds,
  listDestinationLists,
  listDestinations,
  type DestinationList,
  type DestinationRecord,
} from "@/lib/destinations/repository";
import { itemListJsonLd, jsonLdScript } from "@/lib/seo/jsonld";
import { createPageMetadata } from "@/lib/siteMetadata";

export const metadata: Metadata = createPageMetadata("/destinations");

const PAGE_SIZE = 30;

type Filters = { list: string; kind: string; query: string };

function pageHref(filters: Filters, page: number): string {
  const params = new URLSearchParams();
  if (filters.list !== "all") params.set("list", filters.list);
  if (filters.kind !== "all") params.set("kind", filters.kind);
  if (filters.query) params.set("q", filters.query);
  if (page > 1) params.set("page", String(page));
  const search = params.toString();
  return "/destinations" + (search ? "?" + search : "");
}

/** A place with written copy has a page; everything else opens in Maps. */
function internalHref(place: DestinationRecord): string | null {
  if (place.published) return placePath(place.id);
  return place.archivePath;
}

export default async function DestinationsPage({
  searchParams,
}: {
  searchParams: Promise<{ list?: string; kind?: string; q?: string; page?: string }>;
}) {
  const raw = await searchParams;
  const query = (raw.q ?? "").trim().slice(0, 120);
  const requestedPage = Math.max(1, Number.parseInt(raw.page ?? "1", 10) || 1);

  let lists: DestinationList[] = [];
  let kinds: string[] = [];
  let places: DestinationRecord[] = [];
  let total = 0;
  let libraryTotal = 0;
  let databaseReady = hasDatabaseConfig();

  if (databaseReady) {
    try {
      const client = getPostsClient();
      [lists, kinds] = await Promise.all([
        listDestinationLists(client),
        listDestinationKinds(client),
      ]);
      // "all" is the sentinel for no filter, not a real list or kind.
      const list = lists.some((entry) => entry.id === raw.list) ? raw.list : undefined;
      const kind = kinds.includes(raw.kind ?? "") ? raw.kind : undefined;
      libraryTotal = await countDestinations(client);
      total = await countDestinations(client, { list, kind, query });
      const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
      const page = Math.min(requestedPage, totalPages);
      places = await listDestinations(client, {
        list,
        kind,
        query,
        limit: PAGE_SIZE,
        offset: (page - 1) * PAGE_SIZE,
      });
    } catch {
      databaseReady = false;
      lists = [];
      kinds = [];
      places = [];
      total = 0;
      libraryTotal = 0;
    }
  }

  const list = lists.some((entry) => entry.id === raw.list) ? raw.list! : "all";
  const kind = kinds.includes(raw.kind ?? "") ? raw.kind! : "all";
  const filters: Filters = { list, kind, query };
  const filtered = list !== "all" || kind !== "all" || query.length > 0;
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
                name: "Motorcycle destinations near Bengaluru",
                path: "/destinations",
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
        <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">
          Places to ride to from Bengaluru.
        </h1>
        <p className="mt-5 max-w-prose text-lg leading-relaxed text-muted-foreground">
          {libraryTotal > 0 ? `${libraryTotal} places` : "Places"} from three
          public Google Maps lists kept by riders in Bengaluru. Every entry has
          coordinates, a straight-line distance and a direct map link. Where one
          of us wrote something about the place, it has a page here.
        </p>
      </header>

      <aside
        aria-label="About this data"
        className="rounded-xl bg-secondary p-6 text-secondary-foreground"
      >
        <h2 className="text-lg font-semibold">What these numbers are</h2>
        <p className="mt-2 max-w-prose leading-relaxed">
          Distances are measured in a straight line from central Bengaluru, so
          they are always shorter than the road. A bookmark is not a
          recommendation: nobody checked opening hours, access or conditions.
          The three lists belong to their authors and stay on Google Maps.
        </p>
      </aside>

      {!databaseReady ? (
        <p className="max-w-prose text-muted-foreground">
          The place directory is not available on this deployment, so only the
          historical archive is readable.{" "}
          <Link
            href="/destinations/archive"
            className="underline underline-offset-4"
          >
            Browse the 2010 record
          </Link>
          .
        </p>
      ) : (
        <>
          <section aria-labelledby="place-filter-title">
            <h2 id="place-filter-title" className="sr-only">
              Search and filter places
            </h2>
            <PlacesFilters
              initialQuery={query}
              initialList={list}
              initialKind={kind}
              lists={lists.map((entry) => ({
                id: entry.id,
                title: entry.title,
                placeCount: entry.placeCount,
              }))}
              kinds={kinds}
            />
            {filtered && (
              <p className="mt-3 text-sm">
                <Link
                  href="/destinations"
                  className="inline-flex min-h-11 items-center underline underline-offset-4"
                >
                  Clear filters and show every place
                </Link>
              </p>
            )}
            {kinds.length > 0 && (
              <div className="mt-4 flex flex-wrap items-center gap-2 text-xs">
                <span className="text-muted-foreground">Browse by type:</span>
                {kinds.slice(0, 8).map((k) => (
                  <Link
                    key={k}
                    href={`/destinations?kind=${encodeURIComponent(k)}`}
                    className="rounded-full border border-border px-3 py-1.5 text-muted-foreground transition-colors hover:border-foreground hover:text-foreground"
                  >
                    {k}
                  </Link>
                ))}
              </div>
            )}
            <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
              <span className="text-muted-foreground">Ride collections:</span>
              {ROUTE_COLLECTIONS.map((col) => (
                <Link
                  key={col.slug}
                  href={`/routes/${col.slug}`}
                  className="rounded-full border border-border px-3 py-1.5 text-muted-foreground transition-colors hover:border-foreground hover:text-foreground"
                >
                  {col.label}
                </Link>
              ))}
            </div>
          </section>

          <section aria-labelledby="place-results-title">
            <div className="flex flex-wrap items-baseline justify-between gap-3">
              <h2 id="place-results-title" className="text-2xl font-semibold">
                {filtered ? "Matching places" : "Every place"}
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
                  No place matches{query ? ` “${query}”` : " these filters"}.
                  Try a shorter search, or clear the filters.
                </p>
                <Link
                  href="/destinations"
                  className="inline-flex min-h-11 items-center font-medium underline underline-offset-4"
                >
                  Show every place
                </Link>
              </div>
            ) : (
              <ol className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {places.map((place) => {
                  const href = internalHref(place);
                  const photo = place.imageUrl ?? fallbackDestinationPhoto(place.kind, place.name);
                  return (
                    <li
                      key={place.id}
                      id={"place-" + place.id}
                      className="flex flex-col overflow-hidden rounded-xl border border-border bg-card lift transition-shadow duration-200 hover:shadow-md"
                    >
                      <a
                        href={href ?? placeMapsUrl(place)}
                        {...(href ? {} : { target: "_blank", rel: "noopener noreferrer" })}
                        className="group block aspect-[16/10] w-full overflow-hidden bg-muted"
                      >
                        <CoverImage
                          src={photo}
                          alt={`${place.name} — ${placeKind(place)} bike ride near Bangalore`}
                          width={720}
                          height={450}
                          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                        />
                      </a>
                      <div className="flex flex-1 flex-col gap-2.5 p-5">
                        <div className="flex items-baseline justify-between gap-2 text-xs text-muted-foreground">
                          <span className="font-medium text-foreground">{placeKind(place)}</span>
                          <span className="tabular-nums">{place.distanceKm} km straight line</span>
                        </div>
                        <a
                          href={href ?? placeMapsUrl(place)}
                          {...(href ? {} : { target: "_blank", rel: "noopener noreferrer" })}
                          className="text-lg font-semibold leading-snug underline decoration-border underline-offset-4 hover:decoration-current"
                        >
                          {place.name}
                        </a>
                        <p className="line-clamp-2 text-sm text-muted-foreground">
                          {place.description || place.address || "Rider-mapped place near Bengaluru"}
                        </p>
                        {place.lists.length > 0 && (
                          <div className="flex flex-wrap gap-1.5 pt-1 text-xs">
                            {place.lists.slice(0, 2).map((entry) => (
                              <span
                                key={entry.id}
                                className="rounded-full border border-border px-2 py-0.5 text-muted-foreground"
                              >
                                {listById.get(entry.id)?.title ?? entry.title}
                              </span>
                            ))}
                          </div>
                        )}
                        <div className="mt-auto pt-2">
                          <a
                            href={href ?? placeMapsUrl(place)}
                            {...(href ? {} : { target: "_blank", rel: "noopener noreferrer" })}
                            className="inline-flex min-h-10 items-center text-sm font-medium underline underline-offset-4"
                          >
                            {href ? "View route details" : "Open in Google Maps"}
                          </a>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ol>
            )}

            {totalPages > 1 && (
              <nav
                aria-label="Destination pages"
                className="mt-6 flex flex-wrap items-center gap-3"
              >
                {page > 1 && (
                  <Link
                    href={pageHref(filters, page - 1)}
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
                    href={pageHref(filters, page + 1)}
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
              <span className="font-mono text-xs">npm run places:import</span>.
            </p>
          </section>
        </>
      )}

      <section className="border-t border-border pt-7">
        <h2 className="text-xl font-semibold">The 2010 community record</h2>
        <p className="mt-2 max-w-prose text-muted-foreground">
          Before the maps lists, riders kept a 109-place Karnataka worksheet.
          It has its own pages, with the recorded distances, facilities and
          months.
        </p>
        <Link
          href="/destinations/archive"
          className="mt-4 inline-flex min-h-11 items-center font-medium underline underline-offset-4"
        >
          Browse the 109-record archive
        </Link>
      </section>
    </main>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { ShareStrip } from "@/components/common/share-strip";
import { CoverImage } from "@/components/posts/cover-image";
import { destinationArchive } from "@/data/wiki";
import { getPostsClient, hasDatabaseConfig } from "@/lib/db";
import { destinationKindLabel, destinationPath, destinationSlugIndex } from "@/lib/destinations";
import {
  filterCollectionPlaces,
  getRouteCollection,
  ROUTE_COLLECTIONS,
  type CollectionPlaceItem,
} from "@/lib/destinations/collections";
import { fallbackDestinationPhoto } from "@/lib/destinations/fallback-photo";
import { placeKind, placeMapsUrl, placePath } from "@/lib/destinations/model";
import { listDestinations } from "@/lib/destinations/repository";
import {
  breadcrumbJsonLd,
  faqItemsJsonLd,
  itemListJsonLd,
  jsonLdScript,
} from "@/lib/seo/jsonld";
import { ogImageUrl } from "@/lib/seo/og";
import { isPreviewDeployment, siteName, siteOrigin } from "@/lib/siteMetadata";

export const revalidate = 300;
export const dynamicParams = false;

type Props = { params: Promise<{ slug: string }> };

const archiveSlugs = destinationSlugIndex(destinationArchive.rows);

function fallbackArchiveItems(): CollectionPlaceItem[] {
  return destinationArchive.rows.flatMap((row) =>
    row.distanceKm === null
      ? []
      : [
          {
            id: archiveSlugs[row.id],
            name: row.name,
            kind: destinationKindLabel(row.kind),
            distanceKm: row.distanceKm,
            address: row.cells[5]?.trim() ? `Direction: ${row.cells[5].trim()}` : undefined,
            description: null,
            imageUrl: null,
            href: destinationPath(archiveSlugs[row.id]),
            external: false,
          },
        ],
  );
}

async function loadAllPlaceItems(): Promise<CollectionPlaceItem[]> {
  if (!hasDatabaseConfig()) return fallbackArchiveItems();
  try {
    const rows = await listDestinations(getPostsClient(), { limit: 1000, offset: 0 });
    if (rows.length === 0) return fallbackArchiveItems();

    const mapped = new Map<string, CollectionPlaceItem>();
    for (const row of rows) {
      if (row.distanceKm <= 0) continue;
      // Keep published custom pages OR archive-backed spots cleanly deduped by URL/slug.
      const targetHref = row.published
        ? placePath(row.id)
        : row.archivePath
          ? row.archivePath
          : placeMapsUrl(row);
      const isExternal = !row.published && !row.archivePath;
      if (isExternal && !row.published) {
        // Prioritize pages with written routes first; only include top pins when no duplicate href exists.
      }
      const key = row.published ? row.id : row.archivePath ?? row.id;
      if (!mapped.has(key) || row.published) {
        mapped.set(key, {
          id: row.id,
          name: row.name,
          kind: placeKind(row),
          distanceKm: row.distanceKm,
          address: row.address || undefined,
          description: row.description,
          imageUrl: row.imageUrl ?? null,
          href: targetHref,
          external: isExternal,
        });
      }
    }
    return [...mapped.values()];
  } catch {
    return fallbackArchiveItems();
  }
}

export function generateStaticParams() {
  return ROUTE_COLLECTIONS.map((item) => ({ slug: item.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const collection = getRouteCollection(slug);
  if (!collection) {
    return { title: "Route collection not found", robots: { index: false } };
  }

  const path = `/routes/${collection.slug}`;
  const url = `${siteOrigin}${path}`;
  const image = ogImageUrl({
    title: collection.heading,
    subtitle: collection.description,
    kind: collection.ogKind,
  });

  return {
    title: { absolute: collection.title },
    description: collection.description,
    alternates: { canonical: url },
    robots: { index: !isPreviewDeployment, follow: true },
    openGraph: {
      type: "website",
      siteName,
      locale: "en_IN",
      title: collection.title,
      description: collection.description,
      url,
      images: [{ url: image, width: 1200, height: 630, alt: collection.heading }],
    },
    twitter: {
      card: "summary_large_image",
      title: collection.title,
      description: collection.description,
      images: [image],
    },
  };
}

export default async function RouteCollectionPage({ params }: Props) {
  const { slug } = await params;
  const collection = getRouteCollection(slug);
  if (!collection) notFound();

  const allItems = await loadAllPlaceItems();
  const matched = filterCollectionPlaces(collection, allItems);
  const internalMatched = matched.filter((item) => !item.external).slice(0, 25);
  const visible = [
    ...matched.filter((item) => !item.external),
    ...matched.filter((item) => item.external),
  ].slice(0, 60);

  const path = `/routes/${collection.slug}`;
  const canonicalUrl = `${siteOrigin}${path}`;

  return (
    <main className="w-full space-y-10 py-10 sm:py-14">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: jsonLdScript([
            breadcrumbJsonLd([
              { name: "Home", path: "/" },
              { name: "Destinations", path: "/destinations" },
              { name: collection.label, path },
            ]),
            ...(internalMatched.length > 0
              ? [
                  itemListJsonLd({
                    name: collection.heading,
                    path,
                    items: internalMatched.map((item) => ({
                      name: item.name,
                      path: item.href,
                    })),
                  }),
                ]
              : []),
            faqItemsJsonLd(collection.faqs, canonicalUrl),
          ]),
        }}
      />

      <nav aria-label="Breadcrumb" className="text-sm text-muted-foreground">
        <ol className="flex flex-wrap items-center gap-2">
          <li>
            <Link href="/" className="underline underline-offset-4">
              Home
            </Link>
          </li>
          <li aria-hidden="true">/</li>
          <li>
            <Link href="/destinations" className="underline underline-offset-4">
              Destinations
            </Link>
          </li>
          <li aria-hidden="true">/</li>
          <li aria-current="page" className="text-foreground">
            {collection.label}
          </li>
        </ol>
      </nav>

      <header className="space-y-4">
        <h1 className="font-display max-w-3xl text-3xl font-bold tracking-tight sm:text-5xl">
          {collection.heading}
        </h1>
        <p className="max-w-2xl text-base leading-relaxed text-muted-foreground sm:text-lg">
          {collection.intro}
        </p>
      </header>

      <ShareStrip url={canonicalUrl} title={collection.heading} />

      <section aria-labelledby="collection-list-title" className="space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <h2 id="collection-list-title" className="text-2xl font-semibold">
            {matched.length} matching destinations from Bengaluru
          </h2>
          <Link
            href="/destinations"
            className="text-sm font-medium underline underline-offset-4"
          >
            Search all destinations
          </Link>
        </div>

        <ol className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {visible.map((item) => {
            const photo = item.imageUrl || fallbackDestinationPhoto(item.kind, item.name);
            return (
              <li
                key={`${item.id}-${item.href}`}
                className="flex flex-col overflow-hidden rounded-xl border border-border bg-card lift transition-shadow duration-200 hover:shadow-md"
              >
                {item.external ? (
                  <a
                    href={item.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group block aspect-[16/10] w-full overflow-hidden bg-muted"
                  >
                    <CoverImage
                      src={photo}
                      alt={`${item.name} bike ride destination`}
                      width={720}
                      height={450}
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                  </a>
                ) : (
                  <Link
                    href={item.href}
                    className="group block aspect-[16/10] w-full overflow-hidden bg-muted"
                  >
                    <CoverImage
                      src={photo}
                      alt={`${item.name} bike ride destination`}
                      width={720}
                      height={450}
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                  </Link>
                )}

                <div className="flex flex-1 flex-col gap-2.5 p-5">
                  <div className="flex items-baseline justify-between gap-2 text-xs text-muted-foreground">
                    <span className="font-medium text-foreground">{item.kind}</span>
                    <span className="tabular-nums">{item.distanceKm} km straight line</span>
                  </div>
                  {item.external ? (
                    <a
                      href={item.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-lg font-semibold leading-snug underline decoration-border underline-offset-4 hover:decoration-current"
                    >
                      {item.name}
                    </a>
                  ) : (
                    <Link
                      href={item.href}
                      className="text-lg font-semibold leading-snug underline decoration-border underline-offset-4 hover:decoration-current"
                    >
                      {item.name}
                    </Link>
                  )}
                  {(item.description || item.address) && (
                    <p className="line-clamp-2 text-sm text-muted-foreground">
                      {item.description ?? item.address}
                    </p>
                  )}
                  <div className="mt-auto pt-2">
                    {item.external ? (
                      <a
                        href={item.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-10 items-center text-sm font-medium underline underline-offset-4"
                      >
                        Open in Google Maps
                      </a>
                    ) : (
                      <Link
                        href={item.href}
                        className="inline-flex min-h-10 items-center text-sm font-medium underline underline-offset-4"
                      >
                        Route details
                      </Link>
                    )}
                  </div>
                </div>
              </li>
            );
          })}
        </ol>
      </section>

      <section aria-labelledby="collection-faq-title" className="border-t border-border pt-8">
        <h2 id="collection-faq-title" className="text-2xl font-semibold">
          Rider notes
        </h2>
        <dl className="mt-4 space-y-4">
          {collection.faqs.map((faq) => (
            <div key={faq.question}>
              <dt className="font-medium">{faq.question}</dt>
              <dd className="mt-1 text-sm leading-relaxed text-muted-foreground">
                {faq.answer}
              </dd>
            </div>
          ))}
        </dl>
      </section>

      <section aria-labelledby="more-collections-title" className="border-t border-border pt-8">
        <h2 id="more-collections-title" className="text-xl font-semibold">
          More Bangalore ride collections
        </h2>
        <div className="mt-4 flex flex-wrap gap-2">
          {ROUTE_COLLECTIONS.filter((other) => other.slug !== collection.slug).map((other) => (
            <Link
              key={other.slug}
              href={`/routes/${other.slug}`}
              className="rounded-full border border-border px-3.5 py-2 text-sm text-muted-foreground transition-colors hover:border-foreground hover:text-foreground"
            >
              {other.label}
            </Link>
          ))}
        </div>
      </section>
    </main>
  );
}

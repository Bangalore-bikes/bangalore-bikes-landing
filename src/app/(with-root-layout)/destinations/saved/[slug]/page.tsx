import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { getPostsClient, hasDatabaseConfig } from "@/lib/db";
import {
  savedPlaceDescription,
  savedPlaceKind,
  savedPlaceMapsUrl,
  savedPlacePageTitle,
  savedPlacePath,
} from "@/lib/places/model";
import {
  getPublishedSavedPlace,
  listPublishedSavedPlaceIds,
  listSavedPlaceLists,
  nearbyPublishedSavedPlaces,
  type SavedPlaceListRecord,
  type SavedPlaceRecord,
} from "@/lib/places/repository";
import { breadcrumbJsonLd, jsonLdScript, WEBSITE_ID } from "@/lib/seo/jsonld";
import { ogImageUrl } from "@/lib/seo/og";
import { isPreviewDeployment, siteOrigin } from "@/lib/siteMetadata";

type Props = { params: Promise<{ slug: string }> };

export const revalidate = 300;
export const dynamicParams = true;

export async function generateStaticParams() {
  if (!hasDatabaseConfig()) return [];
  try {
    const ids = await listPublishedSavedPlaceIds(getPostsClient());
    return ids.map((slug) => ({ slug }));
  } catch {
    return [];
  }
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  if (!hasDatabaseConfig()) {
    return { title: "Saved place not found", robots: { index: false } };
  }

  let place: SavedPlaceRecord | null = null;
  try {
    place = await getPublishedSavedPlace(getPostsClient(), slug);
  } catch {
    place = null;
  }
  if (!place) {
    return { title: "Saved place not found", robots: { index: false } };
  }

  const url = siteOrigin + savedPlacePath(place.id);
  const title = savedPlacePageTitle(place);
  const description = savedPlaceDescription(place);
  const image = ogImageUrl({
    title: place.name,
    subtitle: description,
    kind: "Saved place",
  });

  return {
    title: { absolute: title },
    description,
    alternates: { canonical: url },
    robots: { index: !isPreviewDeployment, follow: true },
    openGraph: {
      type: "website",
      title,
      description,
      url,
      images: [{ url: image, alt: place.name }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [image],
    },
  };
}

export default async function SavedPlacePage({ params }: Props) {
  const { slug } = await params;
  if (!hasDatabaseConfig()) notFound();

  const client = getPostsClient();
  let place: SavedPlaceRecord | null = null;
  let lists: SavedPlaceListRecord[] = [];
  let nearby: Awaited<ReturnType<typeof nearbyPublishedSavedPlaces>> = [];
  try {
    place = await getPublishedSavedPlace(client, slug);
    if (place) {
      [lists, nearby] = await Promise.all([
        listSavedPlaceLists(client),
        nearbyPublishedSavedPlaces(client, place, 5, 90),
      ]);
    }
  } catch {
    place = null;
  }
  if (!place) notFound();

  const url = siteOrigin + savedPlacePath(place.id);
  const description = savedPlaceDescription(place);
  const kind = savedPlaceKind(place);
  const listById = new Map(lists.map((list) => [list.id, list]));

  return (
    <main className="w-full space-y-9 py-10 sm:py-16">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: jsonLdScript([
            {
              "@context": "https://schema.org",
              "@type": "TouristAttraction",
              "@id": `${url}#place`,
              name: place.name,
              description,
              url,
              touristType: kind,
              geo: {
                "@type": "GeoCoordinates",
                latitude: place.latitude,
                longitude: place.longitude,
              },
              ...(place.address
                ? {
                    address: {
                      "@type": "PostalAddress",
                      streetAddress: place.address,
                      addressCountry: "IN",
                    },
                  }
                : {}),
              isPartOf: { "@id": WEBSITE_ID },
            },
            breadcrumbJsonLd([
              { name: "Home", path: "/" },
              { name: "Destinations", path: "/destinations" },
              { name: "Saved places", path: "/destinations/saved" },
              { name: place.name, path: savedPlacePath(place.id) },
            ]),
          ]),
        }}
      />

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
          <li>
            <Link
              href="/destinations/saved"
              className="inline-flex min-h-11 items-center underline underline-offset-4"
            >
              Saved places
            </Link>
          </li>
          <li aria-hidden="true">/</li>
          <li aria-current="page">{place.name}</li>
        </ol>
      </nav>

      <header>
        <p className="text-sm font-medium uppercase tracking-wider text-muted-foreground">
          {kind} · {place.distanceKm} km straight line
        </p>
        <h1 className="mt-3 text-4xl font-bold tracking-tight sm:text-5xl">
          {place.name}
        </h1>
        <p className="mt-5 max-w-prose text-lg leading-relaxed text-muted-foreground">
          {place.description}
        </p>
      </header>

      <section
        aria-labelledby="facts-title"
        className="border-y border-border py-7"
      >
        <h2 id="facts-title" className="sr-only">
          Recorded details
        </h2>
        <dl className="grid gap-x-8 gap-y-5 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <dt className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Distance from central Bengaluru
            </dt>
            <dd className="mt-1 text-lg font-semibold tabular-nums">
              {place.distanceKm} km
              <span className="ml-2 text-sm font-normal text-muted-foreground">
                straight line, not by road
              </span>
            </dd>
          </div>
          <div>
            <dt className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Type as recorded
            </dt>
            <dd className="mt-1 text-lg font-semibold">{kind}</dd>
          </div>
          <div>
            <dt className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Coordinates
            </dt>
            <dd className="mt-1 font-mono text-sm tabular-nums">
              {place.latitude}, {place.longitude}
            </dd>
          </div>
          <div className="sm:col-span-2">
            <dt className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Address as Google records it
            </dt>
            <dd className="mt-1 text-base">
              {place.address || "Not recorded"}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Where this pin came from
            </dt>
            <dd className="mt-1 text-base">
              {place.lists.length === 0 ? (
                <span className="text-muted-foreground">
                  The community places record
                </span>
              ) : (
                <ul className="space-y-1">
                  {place.lists.map((id) => {
                    const list = listById.get(id);
                    return (
                      <li key={id}>
                        {list ? (
                          <a
                            href={list.shareUrl}
                            rel="noopener noreferrer"
                            className="underline underline-offset-4"
                          >
                            {list.title}
                          </a>
                        ) : (
                          id
                        )}
                        {list?.author ? (
                          <span className="text-muted-foreground">
                            {" "}
                            — {list.author}
                          </span>
                        ) : null}
                      </li>
                    );
                  })}
                </ul>
              )}
            </dd>
          </div>
        </dl>
        <a
          href={savedPlaceMapsUrl(place)}
          rel="noopener noreferrer"
          className="mt-7 inline-flex min-h-11 items-center rounded-md bg-dixie px-5 font-semibold text-black"
        >
          Open this pin in Google Maps
        </a>
      </section>

      {nearby.length > 0 && (
        <section aria-labelledby="nearby-title">
          <h2 id="nearby-title" className="text-2xl font-semibold">
            Saved places within 90 km
          </h2>
          <ul className="mt-4 divide-y divide-border border-y border-border">
            {nearby.map(({ place: other, km }) => (
              <li key={other.id} className="py-4">
                <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
                  <div>
                    <Link
                      href={savedPlacePath(other.id)}
                      className="text-lg font-semibold underline underline-offset-4"
                    >
                      {other.name}
                    </Link>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {savedPlaceKind(other)}
                    </p>
                  </div>
                  <p className="text-sm tabular-nums text-muted-foreground">
                    {Math.round(km)} km away
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="rounded-xl bg-secondary p-6 text-secondary-foreground">
        <h2 className="text-lg font-semibold">Before you ride out</h2>
        <p className="mt-2 max-w-prose leading-relaxed">
          This page repeats a bookmark and a pin, nothing more. The distance is
          a straight line, so it undercuts every road. Nobody has verified
          access, timings, fuel or the surface. Check the route with someone who
          rode it recently, and treat a pin on a map as a starting point.
        </p>
        <Link
          href="/destinations"
          className="mt-4 inline-flex min-h-11 items-center text-sm font-medium underline underline-offset-4"
        >
          Read the 2010 community destination record instead
        </Link>
      </section>
    </main>
  );
}

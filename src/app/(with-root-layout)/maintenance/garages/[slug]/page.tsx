import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ExternalLink, MapPin } from "lucide-react";

import { ShareStrip } from "@/components/common/share-strip";
import { CoverImage } from "@/components/posts/cover-image";
import { WorkshopSlugReviews } from "@/components/maintenance/workshop-directory";
import { WORKSHOPS, type WorkshopEntry } from "@/data/workshops";
import { getPostsClient, hasDatabaseConfig } from "@/lib/db";
import {
  breadcrumbJsonLd,
  jsonLdScript,
  workshopDetailJsonLd,
} from "@/lib/seo/jsonld";
import { ogImageUrl } from "@/lib/seo/og";
import { isPreviewDeployment, siteName, siteOrigin } from "@/lib/siteMetadata";
import {
  getWorkshopBySlug,
  listWorkshopsForDirectory,
} from "@/lib/workshops/directory";
import {
  listWorkshopSummaries,
  type WorkshopReviewSummary,
} from "@/lib/workshops/reviews";

export const dynamicParams = true;
export const revalidate = 60;

type Props = { params: Promise<{ slug: string }> };

async function loadWorkshop(slug: string): Promise<{
  workshop: WorkshopEntry | null;
  others: WorkshopEntry[];
  summary: WorkshopReviewSummary | null;
}> {
  if (!hasDatabaseConfig()) {
    const workshop = WORKSHOPS.find((item) => item.slug === slug) ?? null;
    const others = WORKSHOPS.filter((item) => item.slug !== slug).slice(0, 4);
    return { workshop, others, summary: null };
  }

  try {
    const client = getPostsClient();
    const [workshop, allWorkshops, summaries] = await Promise.all([
      getWorkshopBySlug(client, slug),
      listWorkshopsForDirectory(client),
      listWorkshopSummaries(client),
    ]);
    if (!workshop) return { workshop: null, others: [], summary: null };
    const others = allWorkshops
      .filter((item) => item.slug !== workshop.slug)
      .sort((a, b) => Number(b.area === workshop.area) - Number(a.area === workshop.area))
      .slice(0, 4);
    return {
      workshop,
      others,
      summary: summaries[workshop.slug] ?? null,
    };
  } catch {
    const workshop = WORKSHOPS.find((item) => item.slug === slug) ?? null;
    const others = WORKSHOPS.filter((item) => item.slug !== slug).slice(0, 4);
    return { workshop, others, summary: null };
  }
}

export async function generateStaticParams() {
  if (!hasDatabaseConfig()) {
    return WORKSHOPS.map((item) => ({ slug: item.slug }));
  }
  try {
    const all = await listWorkshopsForDirectory(getPostsClient());
    return all.map((item) => ({ slug: item.slug }));
  } catch {
    return WORKSHOPS.map((item) => ({ slug: item.slug }));
  }
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const { workshop } = await loadWorkshop(slug);
  if (!workshop) {
    return { title: "Workshop not found", robots: { index: false } };
  }

  const path = `/maintenance/garages/${workshop.slug}`;
  const url = `${siteOrigin}${path}`;
  const title = `${workshop.name} — Bike Mechanic in ${workshop.area} | ${siteName}`;
  const description = `${workshop.name} (${workshop.area}) in Bengaluru: ${workshop.specialities.join(", ")}. ${workshop.summary}`.slice(0, 158);
  const ogFallback = ogImageUrl({
    title: workshop.name,
    subtitle: `${workshop.area} · ${workshop.specialities.join(", ")}`,
    kind: "Bengaluru Workshop",
  });
  const socialImage = workshop.imageUrl ?? ogFallback;

  return {
    title: { absolute: title },
    description,
    alternates: { canonical: url },
    robots: { index: !isPreviewDeployment, follow: true },
    openGraph: {
      type: "website",
      siteName,
      locale: "en_IN",
      title,
      description,
      url,
      images: [{ url: socialImage, alt: `${workshop.name} motorcycle garage in ${workshop.area}` }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [socialImage],
    },
  };
}

export default async function WorkshopDetailPage({ params }: Props) {
  const { slug } = await params;
  const { workshop, others, summary } = await loadWorkshop(slug);
  if (!workshop) notFound();

  const path = `/maintenance/garages/${workshop.slug}`;
  const coverUrl = workshop.imageUrl ?? summary?.coverImageUrl ?? null;

  return (
    <main className="w-full space-y-10 py-10 sm:py-14">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: jsonLdScript([
            workshopDetailJsonLd({
              ...workshop,
              imageUrl: coverUrl ?? undefined,
            }),
            breadcrumbJsonLd([
              { name: "Home", path: "/" },
              { name: "Maintenance", path: "/maintenance" },
              { name: "Bike garages in Bangalore", path: "/maintenance/garages" },
              { name: workshop.name, path },
            ]),
          ]),
        }}
      />

      <nav aria-label="Breadcrumb" className="text-sm text-muted-foreground">
        <ol className="flex flex-wrap items-center gap-2">
          <li>
            <Link href="/maintenance" className="underline underline-offset-4">
              Maintenance
            </Link>
          </li>
          <li aria-hidden="true">/</li>
          <li>
            <Link href="/maintenance/garages" className="underline underline-offset-4">
              Garages in Bangalore
            </Link>
          </li>
          <li aria-hidden="true">/</li>
          <li aria-current="page" className="text-foreground">
            {workshop.name}
          </li>
        </ol>
      </nav>

      <header className="grid gap-8 lg:grid-cols-[1.2fr_0.8fr] lg:items-start">
        <div className="space-y-4">
          <p className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground">
            <MapPin className="size-4" aria-hidden="true" />
            <span>{workshop.area} · Bengaluru</span>
          </p>
          <h1 className="font-display text-3xl font-bold tracking-tight sm:text-5xl">
            {workshop.name}
          </h1>
          <p className="text-sm text-muted-foreground">{workshop.attribution}</p>
          <div className="flex flex-wrap gap-2">
            {workshop.specialities.map((item) => (
              <span
                key={item}
                className="rounded-md border border-border px-2.5 py-1 text-xs text-muted-foreground"
              >
                {item}
              </span>
            ))}
          </div>
          <p className="max-w-prose text-base leading-relaxed text-foreground sm:text-lg">
            {workshop.summary}
          </p>
          <p className="max-w-prose text-sm leading-relaxed text-muted-foreground">
            {workshop.disclaimer}
          </p>

          <div className="flex flex-wrap items-center gap-4 pt-2 text-sm">
            {workshop.mapUrl && (
              <a
                href={workshop.mapUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-11 items-center gap-1.5 rounded-md bg-dixie px-4 font-semibold text-black"
              >
                <span>Open location in Google Maps</span>
                <ExternalLink className="size-4" aria-hidden="true" />
              </a>
            )}
            {workshop.sourceUrl && (
              <a
                href={workshop.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-11 items-center gap-1.5 underline underline-offset-4"
              >
                <span>{workshop.sourceLabel ?? "Original community mention"}</span>
                <ExternalLink className="size-3.5" aria-hidden="true" />
              </a>
            )}
          </div>
        </div>

        {coverUrl && (
          <div className="overflow-hidden rounded-xl border border-border bg-muted">
            <div className="aspect-[4/3] w-full">
              <CoverImage
                src={coverUrl}
                alt={`${workshop.name} motorcycle workshop in ${workshop.area}`}
                width={960}
                height={720}
                className="h-full w-full object-cover"
              />
            </div>
          </div>
        )}
      </header>

      <ShareStrip
        url={`${siteOrigin}${path}`}
        title={`${workshop.name} — ${workshop.area} bike mechanic`}
      />

      <WorkshopSlugReviews
        workshopSlug={workshop.slug}
        workshopName={workshop.name}
        initialSummary={summary}
      />

      {others.length > 0 && (
        <section aria-labelledby="other-garages-title" className="border-t border-border pt-8">
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <h2 id="other-garages-title" className="text-2xl font-semibold">
              Other Bengaluru workshops
            </h2>
            <Link
              href="/maintenance/garages"
              className="text-sm font-medium underline underline-offset-4"
            >
              All workshops in Bangalore
            </Link>
          </div>
          <ul className="mt-4 divide-y divide-border border-y border-border">
            {others.map((other) => (
              <li
                key={other.slug}
                className="flex flex-wrap items-baseline justify-between gap-3 py-4"
              >
                <div>
                  <Link
                    href={`/maintenance/garages/${other.slug}`}
                    className="text-lg font-semibold underline underline-offset-4"
                  >
                    {other.name}
                  </Link>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {other.specialities.join(" · ")}
                  </p>
                </div>
                <span className="text-sm text-muted-foreground">{other.area}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}

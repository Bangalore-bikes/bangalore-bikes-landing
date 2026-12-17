import Link from "next/link";

import { CommunityPosts } from "@/components/home/CommunityPosts";
import { UpcomingRides } from "@/components/home/UpcomingRides";
import { LatestArticles } from "@/components/home/LatestArticles";
import { WikiHighlights } from "@/components/home/WikiHighlights";
import { HomeHero } from "@/components/home/HomeHero";
import { SectionHeading } from "@/components/home/SectionHeading";
import { QuickActions } from "@/components/home/QuickActions";
import { RidePicker, type PickerDestination } from "@/components/home/RidePicker";
import { PostCard } from "@/components/posts/post-card";
import { Reveal } from "@/components/motion/reveal";
import { WhatsAppJoin } from "@/components/common/whatsapp-join";
import { destinationArchive, wikiGuides } from "@/data/wiki";
import { getArticles, getRides } from "@/lib/content-source";
import { ROUTE_COLLECTIONS } from "@/lib/destinations/collections";
import { fallbackDestinationPhoto } from "@/lib/destinations/fallback-photo";
import { countDestinations, listDestinationsForPicker } from "@/lib/destinations/repository";
import { getPostsClient, hasDatabaseConfig } from "@/lib/db";
import { destinationSlugIndex } from "@/lib/destinations";
import { listPublished, type PostRow } from "@/lib/posts/repository";
import { rideState } from "@/lib/rides";
import { faqItemsJsonLd, jsonLdScript } from "@/lib/seo/jsonld";
import { createPageMetadata, siteOrigin } from "@/lib/siteMetadata";

export const revalidate = 60;
export const metadata = createPageMetadata("/");

const slugs = destinationSlugIndex(destinationArchive.rows);
const archiveSeasonBySlug = new Map(
  destinationArchive.rows.map((row) => [
    slugs[row.id],
    { from: row.cells[15]?.trim() ?? "", to: row.cells[16]?.trim() ?? "" },
  ]),
);
const staticPickerItems: PickerDestination[] = destinationArchive.rows.flatMap((row) =>
  row.distanceKm === null
    ? []
    : [
        {
          name: row.name,
          slug: slugs[row.id],
          href: `/destinations/${slugs[row.id]}`,
          km: row.distanceKm,
          kind: row.kind,
          imageUrl: fallbackDestinationPhoto(row.kind, row.name),
          from: row.cells[15]?.trim() ?? "",
          to: row.cells[16]?.trim() ?? "",
        },
      ],
);

const HOME_FAQS = [
  {
    question: "What are the best weekend bike rides near Bangalore?",
    answer:
      "Popular morning rides under 100 km include Nandi Hills, Skandagiri, Avalabetta, Savandurga, Manchanabele Reservoir, Chunchi Falls, Antharagange, and Devarayanadurga. Longer rides cover Shivanasamudra, B.R. Hills, Yelagiri, Horsley Hills, Coorg, Sakleshpura, and Chikkamagaluru.",
  },
  {
    question: "How do I join a motorcycle riding group in Bangalore?",
    answer:
      "Join r/BangaloreBikes on Reddit or request an invite to the community WhatsApp group on the Join page, review the Sunday ride rules, and check the Rides page for upcoming meeting points and start times.",
  },
  {
    question: "Where can I find trusted bike mechanics and garages in Bangalore?",
    answer:
      "Browse the Workshops & Garages directory for community-cited motorcycle repair shops across Koramangala, HSR Layout, JP Nagar, Jayanagar, and Whitefield, along with first-hand rider reviews and OEM owner manual links.",
  },
  {
    question: "What bikes are welcome on Bangalore Bikes rides?",
    answer:
      "Every brand, engine size, and riding pace is welcome—from 110cc–150cc commuters and scooters to 300cc–650cc tourers, adventure motorcycles, and superbikes—as long as riders wear a full-face helmet, riding jacket, gloves, sturdy trousers, and closed boots.",
  },
] as const;

export default async function Home() {
  const [rides, articles] = await Promise.all([getRides(), getArticles()]);
  const now = new Date();
  // With no confirmed ride, an empty "upcoming rides" block is worse than no
  // block at all; the quick-links strip still points to the rides page.
  const hasUpcomingRides = rides.some((ride) => {
    const state = rideState(ride, now);
    return state === "upcoming" || state === "in-progress";
  });

  let riderPosts: PostRow[] = [];
  let liveDestinationCount: number | null = null;
  let pickerItems: PickerDestination[] = staticPickerItems;
  if (hasDatabaseConfig()) {
    const client = getPostsClient();
    const [postsResult, countResult, dbDestinations] = await Promise.all([
      listPublished(client, { limit: 3 }).catch(() => [] as PostRow[]),
      countDestinations(client).catch(() => 0),
      listDestinationsForPicker(client, 1000).catch(() => []),
    ]);
    riderPosts = postsResult;
    if (countResult > 0) liveDestinationCount = countResult;
    if (dbDestinations.length > 0) {
      pickerItems = dbDestinations.map((place) => {
        const archiveSlug = place.archivePath?.replace(/^\/destinations\//, "") ?? place.id;
        const season = archiveSeasonBySlug.get(archiveSlug);
        return {
          name: place.name,
          slug: place.id,
          href: place.published
            ? `/destinations/${place.id}`
            : place.archivePath ?? `/destinations?q=${encodeURIComponent(place.name)}`,
          km: place.distanceKm,
          kind: place.kind,
          imageUrl: place.imageUrl ?? fallbackDestinationPhoto(place.kind, place.name),
          from: season?.from ?? "",
          to: season?.to ?? "",
        };
      });
    }
  }

  return (
    <main className="flex w-full flex-col gap-12 pb-12 lg:gap-16">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: jsonLdScript(faqItemsJsonLd(HOME_FAQS, `${siteOrigin}/`)),
        }}
      />
      <noscript>
        <style>{".reveal{opacity:1!important;transform:none!important}"}</style>
      </noscript>
      <HomeHero
        destinationCount={liveDestinationCount}
        guideCount={wikiGuides.length}
      />
      <QuickActions />

      <Reveal as="section" className="scroll-mt-24">
        <div id="plan" className="scroll-mt-24">
          <SectionHeading
            id="where-to-ride-title"
            eyebrow="Plan"
            title="Where to ride"
            description="Set how far you want to go, a month, and a place type."
            action={
              <Link
                href="/destinations"
                className="text-sm font-medium underline underline-offset-4"
              >
                {liveDestinationCount !== null
                  ? `All ${liveDestinationCount} destinations`
                  : "All destinations"}
              </Link>
            }
          />
          <RidePicker
            items={pickerItems}
            directoryTotal={liveDestinationCount}
            archiveTotal={destinationArchive.rows.length}
          />
          <div className="mt-6 flex flex-wrap items-center gap-2 text-xs">
            <span className="font-medium text-muted-foreground">Explore route collections:</span>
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
        </div>
      </Reveal>

      {riderPosts.length > 0 && (
        <Reveal as="section" aria-labelledby="rider-posts-title">
          <SectionHeading
            id="rider-posts-title"
            eyebrow="Writing"
            title="Rider posts"
            description="Ride reports, workshop notes and road updates written by Bangalore riders."
            action={
              <div className="flex flex-wrap gap-4 text-sm font-medium">
                <Link href="/posts" className="underline underline-offset-4">
                  All posts
                </Link>
                <Link href="/write" className="underline underline-offset-4">
                  Write a post
                </Link>
              </div>
            }
          />
          <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {riderPosts.map((post) => (
              <li key={post.id}>
                <PostCard post={post} />
              </li>
            ))}
          </ul>
        </Reveal>
      )}

      <Reveal><CommunityPosts /></Reveal>
      {hasUpcomingRides && <Reveal><UpcomingRides /></Reveal>}
      <Reveal><WikiHighlights destinationCount={liveDestinationCount} /></Reveal>
      {articles.length > 0 && <Reveal><LatestArticles /></Reveal>}

      <Reveal as="section" aria-labelledby="home-faq-title" className="border-t border-border pt-10">
        <div className="grid gap-8 lg:grid-cols-[1fr_1.4fr] lg:gap-14">
          <div>
            <h2
              id="home-faq-title"
              className="font-display text-3xl font-bold tracking-tight text-balance sm:text-4xl"
            >
              Common questions
            </h2>
            <p className="mt-4 max-w-md text-sm leading-relaxed text-muted-foreground sm:text-base">
              Quick answers on routes out of Bengaluru, Sunday ride rules, and local workshop notes.
            </p>
          </div>
          <div className="divide-y divide-border border-y border-border">
            {HOME_FAQS.map((item) => (
              <details key={item.question} className="group py-4">
                <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-4 text-left text-base font-semibold sm:text-lg">
                  <span>{item.question}</span>
                  <span aria-hidden="true" className="text-muted-foreground transition-transform group-open:rotate-45">+</span>
                </summary>
                <p className="pt-2 pb-1 text-sm leading-relaxed text-muted-foreground sm:text-base">
                  {item.answer}
                </p>
              </details>
            ))}
          </div>
        </div>
      </Reveal>

      <Reveal><WhatsAppJoin /></Reveal>
    </main>
  );
}

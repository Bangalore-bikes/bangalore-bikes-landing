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
import { countDestinations, listDestinationsForPicker } from "@/lib/destinations/repository";
import { getPostsClient, hasDatabaseConfig } from "@/lib/db";
import { destinationSlugIndex } from "@/lib/destinations";
import { listPublished, type PostRow } from "@/lib/posts/repository";
import { rideState } from "@/lib/rides";
import { createPageMetadata } from "@/lib/siteMetadata";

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
          from: row.cells[15]?.trim() ?? "",
          to: row.cells[16]?.trim() ?? "",
        },
      ],
);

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
          from: season?.from ?? "",
          to: season?.to ?? "",
        };
      });
    }
  }

  return (
    <main className="flex w-full flex-col gap-12 pb-12 lg:gap-16">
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
      <Reveal><WhatsAppJoin /></Reveal>
    </main>
  );
}

import Link from "next/link";

import { CommunityPosts } from "@/components/home/CommunityPosts";
import { UpcomingRides } from "@/components/home/UpcomingRides";
import { LatestArticles } from "@/components/home/LatestArticles";
import { WikiHighlights } from "@/components/home/WikiHighlights";
import { HomeHero } from "@/components/home/HomeHero";
import { QuickActions } from "@/components/home/QuickActions";
import { RidePicker, type PickerDestination } from "@/components/home/RidePicker";
import { PostCard } from "@/components/posts/post-card";
import { Reveal } from "@/components/motion/reveal";
import { WhatsAppJoin } from "@/components/common/whatsapp-join";
import { destinationArchive, wikiGuides } from "@/data/wiki";
import { getArticles, getRides } from "@/lib/content-source";
import { getPostsClient, hasDatabaseConfig } from "@/lib/db";
import { destinationSlugIndex } from "@/lib/destinations";
import { listPublished, type PostRow } from "@/lib/posts/repository";
import { rideState } from "@/lib/rides";
import { createPageMetadata } from "@/lib/siteMetadata";

export const revalidate = 60;
export const metadata = createPageMetadata("/");

const slugs = destinationSlugIndex(destinationArchive.rows);
const pickerItems: PickerDestination[] = destinationArchive.rows.flatMap((row) =>
  row.distanceKm === null
    ? []
    : [
        {
          name: row.name,
          slug: slugs[row.id],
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
  if (hasDatabaseConfig()) {
    try {
      riderPosts = await listPublished(getPostsClient(), { limit: 3 });
    } catch {
      riderPosts = [];
    }
  }

  return (
    <main className="flex w-full flex-col gap-12 pb-12 lg:gap-16">
      <noscript>
        <style>{".reveal{opacity:1!important;transform:none!important}"}</style>
      </noscript>
      <HomeHero
        stats={[
          { label: "Destinations", value: destinationArchive.rows.length },
          { label: "Guides", value: wikiGuides.length },
        ]}
      />
      <QuickActions />

      <Reveal as="section" className="scroll-mt-24">
        <div id="plan" className="scroll-mt-24">
          <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">Where to ride</h2>
              <p className="mt-2 max-w-prose text-muted-foreground">
                Set how far you want to go and when. We filter the community&apos;s destination
                record for you.
              </p>
            </div>
            <Link
              href="/destinations"
              className="text-sm font-medium underline underline-offset-4"
            >
              All {destinationArchive.rows.length} destinations
            </Link>
          </div>
          <RidePicker items={pickerItems} total={destinationArchive.rows.length} />
        </div>
      </Reveal>

      {riderPosts.length > 0 && (
        <Reveal as="section" aria-labelledby="rider-posts-title">
          <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 id="rider-posts-title" className="text-3xl font-bold tracking-tight sm:text-4xl">
                Rider posts
              </h2>
              <p className="mt-2 max-w-prose text-muted-foreground">
                Ride reports, workshop notes and road updates written by Bangalore riders.
              </p>
            </div>
            <div className="flex flex-wrap gap-4 text-sm font-medium">
              <Link href="/posts" className="underline underline-offset-4">
                All posts
              </Link>
              <Link href="/write" className="underline underline-offset-4">
                Write a post
              </Link>
            </div>
          </div>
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
      <Reveal><WikiHighlights /></Reveal>
      {articles.length > 0 && <Reveal><LatestArticles /></Reveal>}
      <Reveal><WhatsAppJoin /></Reveal>
    </main>
  );
}

import { wikiGuides } from "@/data/wiki";
import { WORKSHOPS } from "@/data/workshops";
import { getRides } from "@/lib/content-source";
import { getPostsClient, hasDatabaseConfig } from "@/lib/db";
import { listDestinations } from "@/lib/destinations/repository";
import { listPublished } from "@/lib/posts/repository";
import { llmsTxt } from "@/lib/seo/content-mirrors";
import { siteOrigin } from "@/lib/siteMetadata";
import { listWorkshopsForDirectory } from "@/lib/workshops/directory";

/**
 * A discovery file for language models. Generated from the same guide, ride,
 * destination, workshop, and post data the pages render, so it cannot advertise a dead URL.
 */
export const revalidate = 300;

export async function GET() {
  const rides = (await getRides().catch(() => []))
    .filter((ride) => ride.status !== "cancelled")
    .slice(0, 10)
    .map(({ slug, title, destination, distanceKm }) => ({
      slug,
      title,
      destination,
      distanceKm,
    }));

  let posts: Array<{ slug: string; title: string; summary: string }> = [];
  let destinations: Array<{
    id: string;
    name: string;
    distanceKm: number;
    kind: string;
  }> = [];
  let workshops: Array<{
    slug: string;
    name: string;
    area: string;
    specialities: string[];
  }> = WORKSHOPS.map(({ slug, name, area, specialities }) => ({
    slug,
    name,
    area,
    specialities: [...specialities],
  }));

  if (hasDatabaseConfig()) {
    const client = getPostsClient();
    const [loadedPosts, loadedPlaces, loadedWorkshops] = await Promise.all([
      listPublished(client, { limit: 20 }).catch(() => []),
      listDestinations(client, { published: true, limit: 80, offset: 0 }).catch(() => []),
      listWorkshopsForDirectory(client).catch(() => []),
    ]);
    posts = loadedPosts.map(({ slug, title, summary }) => ({
      slug,
      title,
      summary,
    }));
    destinations = loadedPlaces.map(({ id, name, distanceKm, kind }) => ({
      id,
      name,
      distanceKm,
      kind,
    }));
    if (loadedWorkshops.length > 0) {
      workshops = loadedWorkshops.map(({ slug, name, area, specialities }) => ({
        slug,
        name,
        area,
        specialities: [...specialities],
      }));
    }
  }

  return new Response(
    llmsTxt({
      origin: siteOrigin,
      guides: wikiGuides.map(({ slug, title, summary }) => ({
        slug,
        title,
        summary,
      })),
      posts,
      rides,
      destinations,
      workshops,
    }),
    {
      headers: {
        "content-type": "text/plain; charset=utf-8",
        "cache-control": "public, max-age=0, s-maxage=300",
      },
    },
  );
}

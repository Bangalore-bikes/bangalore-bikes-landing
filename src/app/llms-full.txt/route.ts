import { destinationArchive, wikiGuides } from "@/data/wiki";
import { WORKSHOPS } from "@/data/workshops";
import { getPostsClient, hasDatabaseConfig } from "@/lib/db";
import { listDestinations } from "@/lib/destinations/repository";
import { listPublished } from "@/lib/posts/repository";
import { llmsFullTxt } from "@/lib/seo/content-mirrors";
import { siteOrigin } from "@/lib/siteMetadata";
import { listWorkshopsForDirectory } from "@/lib/workshops/directory";

export const revalidate = 300;

export async function GET() {
  let posts: Array<{
    slug: string;
    title: string;
    summary: string;
    publishedAt: string | null;
  }> = [];
  let destinations: Array<{
    id: string;
    name: string;
    distanceKm: number;
    kind: string;
    description: string | null;
  }> = [];
  let workshops: Array<{
    slug: string;
    name: string;
    area: string;
    summary: string;
    specialities: string[];
  }> = WORKSHOPS.map(({ slug, name, area, summary, specialities }) => ({
    slug,
    name,
    area,
    summary,
    specialities: [...specialities],
  }));

  if (hasDatabaseConfig()) {
    const client = getPostsClient();
    const [loadedPosts, loadedPlaces, loadedWorkshops] = await Promise.all([
      listPublished(client, { limit: 30 }).catch(() => []),
      listDestinations(client, { published: true, limit: 100, offset: 0 }).catch(() => []),
      listWorkshopsForDirectory(client).catch(() => []),
    ]);
    posts = loadedPosts.map(({ slug, title, summary, publishedAt }) => ({
      slug,
      title,
      summary,
      publishedAt,
    }));
    destinations = loadedPlaces.map(({ id, name, distanceKm, kind, description }) => ({
      id,
      name,
      distanceKm,
      kind,
      description,
    }));
    if (loadedWorkshops.length > 0) {
      workshops = loadedWorkshops.map(({ slug, name, area, summary, specialities }) => ({
        slug,
        name,
        area,
        summary,
        specialities: [...specialities],
      }));
    }
  }

  return new Response(
    llmsFullTxt({
      origin: siteOrigin,
      guides: wikiGuides,
      destinationCount: Math.max(destinationArchive.rows.length, destinations.length),
      posts,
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

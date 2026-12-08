import { wikiGuides } from "@/data/wiki";
import { getRides } from "@/lib/content-source";
import { getPostsClient, hasDatabaseConfig } from "@/lib/db";
import { listPublished } from "@/lib/posts/repository";
import { llmsTxt } from "@/lib/seo/content-mirrors";
import { siteOrigin } from "@/lib/siteMetadata";

/**
 * A discovery file for language models. Generated from the same guide, ride,
 * and post data the pages render, so it cannot advertise a dead URL.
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
  if (hasDatabaseConfig()) {
    try {
      posts = (await listPublished(getPostsClient(), { limit: 15 })).map(
        ({ slug, title, summary }) => ({ slug, title, summary }),
      );
    } catch {
      posts = [];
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
    }),
    {
      headers: {
        "content-type": "text/plain; charset=utf-8",
        "cache-control": "public, max-age=0, s-maxage=300",
      },
    },
  );
}

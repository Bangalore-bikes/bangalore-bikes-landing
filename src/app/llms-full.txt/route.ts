import { destinationArchive, wikiGuides } from "@/data/wiki";
import { getPostsClient, hasDatabaseConfig } from "@/lib/db";
import { listPublished } from "@/lib/posts/repository";
import { llmsFullTxt } from "@/lib/seo/content-mirrors";
import { siteOrigin } from "@/lib/siteMetadata";

export const revalidate = 300;

export async function GET() {
  let posts: Array<{
    slug: string;
    title: string;
    summary: string;
    publishedAt: string | null;
  }> = [];

  if (hasDatabaseConfig()) {
    try {
      posts = (await listPublished(getPostsClient(), { limit: 30 })).map(
        ({ slug, title, summary, publishedAt }) => ({
          slug,
          title,
          summary,
          publishedAt,
        }),
      );
    } catch {
      posts = [];
    }
  }

  return new Response(
    llmsFullTxt({
      origin: siteOrigin,
      guides: wikiGuides,
      destinationCount: destinationArchive.rows.length,
      posts,
    }),
    {
      headers: {
        "content-type": "text/plain; charset=utf-8",
        "cache-control": "public, max-age=0, s-maxage=300",
      },
    },
  );
}

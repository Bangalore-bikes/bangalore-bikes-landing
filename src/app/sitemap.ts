import type { MetadataRoute } from "next";

import { destinationArchive, wikiGuides } from "@/data/wiki";
import {
  destinationIsIndexable,
  destinationPath,
  destinationSlugIndex,
} from "@/lib/destinations";
import { getArticles } from "@/lib/content-source";
import { getMergedRides } from "@/lib/rides/merged";
import { getPostsClient, hasDatabaseConfig } from "@/lib/db";
import { ROUTE_COLLECTIONS } from "@/lib/destinations/collections";
import { listPublishedDestinationIds } from "@/lib/destinations/repository";
import { placePath } from "@/lib/destinations/model";
import { listPublished, type PostRow } from "@/lib/posts/repository";
import {
  isPreviewDeployment,
  publicPages,
  siteOrigin,
} from "@/lib/siteMetadata";
import { listWorkshopsForDirectory } from "@/lib/workshops/directory";

export const revalidate = 300;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  if (isPreviewDeployment) return [];
  const [articles, rides] = await Promise.all([
    getArticles(),
    getMergedRides(),
  ]);

  // The community database is optional; an unconfigured deployment simply has
  // no rider posts to list.
  const posts: PostRow[] = [];
  if (hasDatabaseConfig()) {
    try {
      const client = getPostsClient();
      for (let offset = 0; ; offset += 100) {
        const page = await listPublished(client, { limit: 100, offset });
        posts.push(...page);
        if (page.length < 100) break;
      }
    } catch {
      posts.length = 0;
    }
  }
  const writers = [
    ...new Set(posts.map((post) => post.author?.handle).filter(Boolean)),
  ];

  // Place pages live only in the database; an unavailable database simply
  // contributes no URLs to the sitemap.
  let placeIds: string[] = [];
  let workshopSlugs: string[] = [];
  if (hasDatabaseConfig()) {
    const client = getPostsClient();
    const [loadedPlaceIds, loadedWorkshops] = await Promise.all([
      listPublishedDestinationIds(client).catch(() => []),
      listWorkshopsForDirectory(client).catch(() => []),
    ]);
    placeIds = loadedPlaceIds;
    workshopSlugs = loadedWorkshops.map((item) => item.slug);
  }
  const slugs = destinationSlugIndex(destinationArchive.rows);

  const pages = Object.entries(publicPages)
    .filter(([path, page]) =>
      path === "/blogs"
        ? articles.length > 0
        : path === "/rides"
          ? rides.length > 0
          : path === "/posts"
            ? posts.length > 0
            : page.index,
    )
    .map(([path]) => ({
      url: siteOrigin + path,
      changeFrequency: (path === "/" || path === "/posts" || path === "/rides"
        ? "daily"
        : "weekly") as "daily" | "weekly",
      priority:
        path === "/"
          ? 1.0
          : path === "/destinations" ||
              path === "/posts" ||
              path === "/maintenance/garages" ||
              path === "/rides"
            ? 0.9
            : 0.7,
    }));
  return [
    ...pages,
    ...ROUTE_COLLECTIONS.map((col) => ({
      url: `${siteOrigin}/routes/${col.slug}`,
      changeFrequency: "weekly" as const,
      priority: 0.9,
    })),
    ...wikiGuides.map((guide) => ({
      url: siteOrigin + "/wiki/" + guide.slug,
      changeFrequency: "monthly" as const,
      priority: 0.7,
    })),
    ...destinationArchive.rows.filter(destinationIsIndexable).map((row) => ({
      url: siteOrigin + destinationPath(slugs[row.id]),
      changeFrequency: "monthly" as const,
      priority: 0.6,
    })),
    ...articles.map((article) => ({
      url: siteOrigin + "/blogs/" + article.slug,
      lastModified: article.updatedAt,
      changeFrequency: "weekly" as const,
      priority: 0.7,
    })),
    ...rides
      .filter((ride) => ride.status !== "cancelled")
      .map((ride) => ({
        url: siteOrigin + "/rides/" + ride.slug,
        lastModified: ride.updatedAt,
        changeFrequency: "daily" as const,
        priority: 0.8,
      })),
    ...posts.map((post) => ({
      url: siteOrigin + "/posts/" + post.slug,
      lastModified: post.updatedAt,
      changeFrequency: "weekly" as const,
      priority: 0.8,
    })),
    ...placeIds.map((id) => ({
      url: siteOrigin + placePath(id),
      changeFrequency: "weekly" as const,
      priority: 0.8,
    })),
    ...workshopSlugs.map((slug) => ({
      url: `${siteOrigin}/maintenance/garages/${slug}`,
      changeFrequency: "weekly" as const,
      priority: 0.8,
    })),
    ...writers.map((handle) => ({
      url: siteOrigin + "/writers/" + handle,
      changeFrequency: "weekly" as const,
      priority: 0.5,
    })),
  ];
}

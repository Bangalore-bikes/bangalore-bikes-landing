import { getRides } from "../content-source";
import { getPostsClient, hasDatabaseConfig } from "../db";
import { listCommunityRides, type MergedRide } from "./community";

export async function getMergedRides(): Promise<MergedRide[]> {
  const curated: MergedRide[] = (await getRides()).map((ride) => ({
    ...ride,
    source: "curated",
  }));
  if (!hasDatabaseConfig()) return curated;
  try {
    const community = await listCommunityRides(getPostsClient());
    const seen = new Set(curated.map((item) => item.slug));
    return [...curated, ...community.filter((item) => !seen.has(item.slug))];
  } catch {
    return curated;
  }
}

export async function findMergedRideBySlug(slug: string): Promise<MergedRide | null> {
  const all = await getMergedRides();
  return all.find((ride) => ride.slug === slug) ?? null;
}

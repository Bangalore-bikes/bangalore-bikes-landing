/**
 * Canonical origin for URLs the site emits itself (sitemap, robots, JSON-LD,
 * Open Graph, RSS). Kept separate from server-only metadata helpers so client
 * components can read the site origin without pulling in Node crypto modules.
 */
export const siteOrigin =
  process.env.NEXT_PUBLIC_SITE_URL?.trim().replace(/\/+$/, "") ||
  "https://www.bangalorebikes.com";

export const siteName = "Bangalore Bikes";

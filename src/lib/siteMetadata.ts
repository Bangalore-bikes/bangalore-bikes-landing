import type { Metadata } from "next";

import { ogImageUrl } from "./seo/og.ts";
import { siteName, siteOrigin } from "./siteOrigin.ts";

export { siteName, siteOrigin };

export const publicPages = {
  "/": {
    title: "Bangalore Bikes — Bengaluru motorcycle community",
    description:
      "A community home for r/BangaloreBikes. Find Reddit discussions, community resources, and information for motorcycle riders across Bengaluru.",
    index: true,
  },
  "/wiki": {
    title: "Community handbook",
    description:
      "Read Bangalore Bikes guides on group rides, community rules, privacy and emergency help. Explore the native destination collection from the community wiki.",
    index: true,
  },
  "/contact": {
    title: "Contact the moderators",
    description:
      "Contact the r/BangaloreBikes moderators through Reddit modmail for community questions, website corrections, and resource suggestions.",
    index: true,
  },
  "/join": {
    title: "Join Bangalore Bikes",
    description:
      "Join the Bangalore Bikes community through Reddit or the WhatsApp group. Scan the invitation QR code, download it, or open the invite on your phone.",
    index: true,
  },
  "/rides": {
    title: "Community rides",
    description:
      "Browse community ride plans, check dates and meeting points, and follow the original r/BangaloreBikes discussions for updates.",
    index: false,
  },
  "/blogs": {
    title: "Community stories",
    description:
      "Stories, ride reports, and conversations from the Bangalore Bikes motorcycle community.",
    index: false,
  },
  "/posts": {
    title: "Rider posts",
    description:
      "Ride reports, routes and workshop notes written by Bangalore Bikes riders, covering the roads, the seasons and the repairs that mattered.",
    index: true,
  },
  "/destinations": {
    title: "Places to ride to near Bengaluru",
    description:
      "Search and filter every place Bengaluru riders have saved on public Google Maps lists, with coordinates, straight-line distance and a direct map link.",
    index: true,
  },
  "/destinations/archive": {
    title: "The 2010 destination record",
    description:
      "The community's original 109-place Karnataka worksheet: hills, waterfalls and heritage sites with the distances, facilities and months recorded in 2010.",
    index: true,
  },
  "/maintenance": {
    title: "Motorcycle maintenance",
    description:
      "Prepare for a workshop visit, read an attributed community service experience, and find native ride-preparation and emergency-help guides.",
    index: true,
  },
  "/maintenance/garages": {
    title: "Workshop experiences",
    description:
      "Browse Bengaluru motorcycle workshop notes from r/BangaloreBikes riders, read real rider reviews, and compare questions before booking a service.",
    index: true,
  },
  "/maintenance/manuals": {
    title: "Manufacturer portals & owner manuals",
    description:
      "Official motorcycle and EV manufacturer portals in India for downloading year-specific owner's manuals, checking VIN service schedules, and finding OEM support.",
    index: true,
  },
  "/maintenance/sos": {
    title: "Roadside help information",
    description:
      "Understand where to look for roadside help. Bangalore Bikes does not operate an emergency hotline or roadside-assistance service.",
    index: false,
  },
} as const;

// Netlify and Vercel preview/branch builds must not compete with production in search.
export const isPreviewDeployment =
  process.env.CONTEXT === "deploy-preview" ||
  process.env.CONTEXT === "branch-deploy" ||
  process.env.VERCEL_ENV === "preview";

export function createPageMetadata(
  path: keyof typeof publicPages,
  options: { index?: boolean } = {},
): Metadata {
  const page = publicPages[path];
  const title = path === "/" ? page.title : page.title + " | " + siteName;
  const socialImage = ogImageUrl({
    title: page.title,
    subtitle: page.description,
    kind: path === "/" ? "Bengaluru · Karnataka" : siteName,
  });
  return {
    title: { absolute: title },
    description: page.description,
    alternates: { canonical: siteOrigin + path },
    robots: {
      index: (options.index ?? page.index) && !isPreviewDeployment,
      follow: true,
    },
    openGraph: {
      type: "website",
      siteName,
      locale: "en_IN",
      title,
      description: page.description,
      url: siteOrigin + path,
      images: [
        {
          url: socialImage,
          width: 1200,
          height: 630,
          alt: page.title,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description: page.description,
      images: [socialImage],
    },
  };
}

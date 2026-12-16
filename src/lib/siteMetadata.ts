import type { Metadata } from "next";

import { ogImageUrl } from "./seo/og.ts";
import { siteName, siteOrigin } from "./siteOrigin.ts";

export { siteName, siteOrigin };

export const publicPages = {
  "/": {
    title: "Bangalore Bikes — Bikes in Bangalore, Rides & Workshops",
    description:
      "Bangalore Bikes (r/BangaloreBikes) is Bengaluru's community for motorcycle rides, 800+ bike destinations across Karnataka, trusted garages, and route logs.",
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
    title: "Sunday Bike Rides & Riding Groups in Bangalore",
    description:
      "Join Sunday morning bike rides, breakfast runs, and motorcycle riding groups in Bangalore with routes, meeting points, and rider RSVPs.",
    index: false,
  },
  "/blogs": {
    title: "Community stories",
    description:
      "Stories, ride reports, and conversations from the Bangalore Bikes motorcycle community.",
    index: false,
  },
  "/posts": {
    title: "Bangalore Bike Ride Reports, Reviews & Road Notes",
    description:
      "First-hand bike reviews, weekend ride reports, highway road notes, and workshop logs written by motorcycle riders in Bangalore.",
    index: true,
  },
  "/destinations": {
    title: "Bike Ride Destinations & Places Near Bangalore",
    description:
      "Search 800+ bike ride destinations and weekend routes near Bangalore and across Karnataka, filtered by distance, terrain, season, and rider logs.",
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
    title: "Bike Mechanics & Motorcycle Garages in Bangalore",
    description:
      "Compare trusted bike mechanics and motorcycle garages in Bangalore with attributed r/BangaloreBikes notes, verified neighbourhoods, and rider reviews.",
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

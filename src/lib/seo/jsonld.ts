import { communityLinks } from "../community.ts";
import type { CommunityArticle } from "../articleSchema.ts";
import type { Ride } from "../rideSchema.ts";
import { siteName, siteOrigin } from "../siteMetadata.ts";
import type { Destination, WikiGuide } from "../wiki.ts";

export { breadcrumbJsonLd, jsonLdScript } from "./post-jsonld.ts";

export const ORGANIZATION_ID = `${siteOrigin}/#organization`;
export const WEBSITE_ID = `${siteOrigin}/#website`;

const WORDS_PER_MINUTE = 220;

function wordsIn(guide: Pick<WikiGuide, "sections">): number {
  return guide.sections.reduce(
    (total, section) =>
      total +
      [...section.paragraphs, ...section.items].join(" ").trim().split(/\s+/)
        .length,
    0,
  );
}

/**
 * The community itself is the publisher. `sameAs` lists only profiles the site
 * already links to, so the entity graph can be verified by a reader.
 */
export function organizationJsonLd(): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    "@id": ORGANIZATION_ID,
    name: siteName,
    alternateName: ["r/BangaloreBikes", "Bikes in Bangalore", "Bengaluru Motorcycle Community"],
    url: siteOrigin,
    description:
      "A community for motorcycle riders in Bengaluru: the r/BangaloreBikes handbook, destination records, maintenance notes and rider posts.",
    logo: {
      "@type": "ImageObject",
      url: `${siteOrigin}/logo-max-res.jpeg`,
    },
    location: {
      "@type": "Place",
      name: "Bengaluru, Karnataka, India",
      geo: {
        "@type": "GeoCoordinates",
        latitude: 12.9716,
        longitude: 77.5946,
      },
      address: {
        "@type": "PostalAddress",
        addressLocality: "Bengaluru",
        addressRegion: "Karnataka",
        addressCountry: "IN",
      },
    },
    areaServed: {
      "@type": "City",
      name: "Bengaluru",
      containedInPlace: { "@type": "State", name: "Karnataka" },
    },
    knowsAbout: [
      "Motorcycles",
      "Group riding",
      "Bengaluru weekend rides",
      "Karnataka touring routes",
      "Motorcycle maintenance",
    ],
    sameAs: [communityLinks.subreddit],
  };
}

export function websiteJsonLd(): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": WEBSITE_ID,
    name: siteName,
    url: siteOrigin,
    inLanguage: "en-IN",
    publisher: { "@id": ORGANIZATION_ID },
  };
}

/**
 * Wiki guides are attributed adaptations of community sources, so the
 * organisation is the author. Nothing here claims a named person wrote them.
 */
export function guideArticleJsonLd(
  guide: Pick<WikiGuide, "slug" | "title" | "summary" | "sections">,
  options: { dateModified?: string } = {},
): Record<string, unknown> {
  const url = `${siteOrigin}/wiki/${guide.slug}`;
  const words = wordsIn(guide);
  return {
    "@context": "https://schema.org",
    "@type": "Article",
    "@id": `${url}#article`,
    headline: guide.title.slice(0, 110),
    description: guide.summary,
    url,
    mainEntityOfPage: { "@type": "WebPage", "@id": url },
    inLanguage: "en-IN",
    isAccessibleForFree: true,
    isPartOf: { "@id": WEBSITE_ID },
    ...(options.dateModified ? { dateModified: options.dateModified } : {}),
    wordCount: words,
    timeRequired: `PT${Math.max(1, Math.round(words / WORDS_PER_MINUTE))}M`,
    author: { "@id": ORGANIZATION_ID },
    publisher: { "@id": ORGANIZATION_ID },
  };
}

/**
 * A destination page describes a real place the community recorded. No rating,
 * no review and no coordinates: the source has none, and a maps link is not a
 * substitute for a geocode.
 */
export function destinationJsonLd(
  destination: Destination,
  options: { url: string; description: string; kindLabel: string },
): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "TouristAttraction",
    "@id": `${options.url}#place`,
    name: destination.name,
    description: options.description,
    url: options.url,
    touristType: options.kindLabel,
    address: {
      "@type": "PostalAddress",
      addressRegion: "Karnataka",
      addressCountry: "IN",
    },
    isPartOf: { "@id": WEBSITE_ID },
    ...(destination.distanceKm
      ? {
          additionalProperty: {
            "@type": "PropertyValue",
            name: "Distance from Bengaluru as recorded in 2010",
            value: destination.distanceKm,
            unitCode: "KMT",
          },
        }
      : {}),
  };
}

/**
 * Only used where the page visibly lists links to those same URLs, so the
 * markup describes the page rather than an imagined catalogue.
 */
export function itemListJsonLd(options: {
  name: string;
  path: string;
  items: Array<{ name: string; path: string }>;
}): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    "@id": `${siteOrigin}${options.path}#items`,
    name: options.name,
    numberOfItems: options.items.length,
    itemListElement: options.items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      url: `${siteOrigin}${item.path}`,
    })),
  };
}

export function rideEventJsonLd(ride: Ride): Record<string, unknown> {
  const url = `${siteOrigin}/rides/${ride.slug}`;
  return {
    "@context": "https://schema.org",
    "@type": "SportsEvent",
    "@id": `${url}#event`,
    name: ride.title,
    description: ride.description,
    url,
    ...(ride.imageUrl ? { image: [ride.imageUrl] } : {}),
    startDate: ride.startsAt,
    endDate: ride.endsAt,
    inLanguage: "en-IN",
    isAccessibleForFree: true,
    eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
    eventStatus:
      ride.status === "cancelled"
        ? "https://schema.org/EventCancelled"
        : "https://schema.org/EventScheduled",
    location: {
      "@type": "Place",
      name: `${ride.meetingPoint} to ${ride.destination}`,
      address: {
        "@type": "PostalAddress",
        addressLocality: "Bengaluru",
        addressRegion: "Karnataka",
        addressCountry: "IN",
      },
    },
    organizer: {
      "@type": "Person",
      name: ride.organizer,
    },
    publisher: { "@id": ORGANIZATION_ID },
  };
}

export function profilePageJsonLd(user: {
  handle: string;
  displayName: string;
  bio: string | null;
  avatarUrl: string | null;
  createdAt: string;
}): Record<string, unknown> {
  const url = `${siteOrigin}/writers/${user.handle}`;
  return {
    "@context": "https://schema.org",
    "@type": "ProfilePage",
    "@id": `${url}#profile`,
    url,
    dateCreated: user.createdAt,
    isPartOf: { "@id": WEBSITE_ID },
    mainEntity: {
      "@type": "Person",
      name: user.displayName,
      alternateName: `@${user.handle}`,
      url,
      ...(user.bio ? { description: user.bio } : {}),
      ...(user.avatarUrl ? { image: user.avatarUrl } : {}),
    },
  };
}

export function communityArticleJsonLd(
  article: CommunityArticle,
): Record<string, unknown> {
  const url = `${siteOrigin}/blogs/${article.slug}`;
  return {
    "@context": "https://schema.org",
    "@type": "Article",
    "@id": `${url}#article`,
    headline: article.title.slice(0, 110),
    description: article.summary,
    url,
    ...(article.imageUrl ? { image: [article.imageUrl] } : {}),
    mainEntityOfPage: { "@type": "WebPage", "@id": url },
    inLanguage: "en-IN",
    isAccessibleForFree: true,
    isPartOf: { "@id": WEBSITE_ID },
    ...(article.publishedAt ? { datePublished: article.publishedAt } : {}),
    dateModified: article.updatedAt,
    author: { "@type": "Person", name: article.author },
    publisher: { "@id": ORGANIZATION_ID },
  };
}

const STRIP_ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  "#39": "'",
};

function stripTags(html: string): string {
  return html
    .replace(/<[^>]+>/g, " ")
    .replace(
      /&(amp|lt|gt|quot|#39);/g,
      (match, entity: string) => STRIP_ENTITIES[entity] ?? match,
    )
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Extracts explicit FAQ question/answer pairs from `:::faq` blocks rendered in
 * post HTML so Answer Engines get structured Q&A without inventing content.
 */
export function faqPageFromHtmlJsonLd(
  html: string,
  url: string,
): Record<string, unknown> | null {
  const faqSections = [...html.matchAll(/<section[^>]*data-faq[^>]*>([\s\S]*?)<\/section>/gi)];
  if (faqSections.length === 0) return null;

  const entries: Array<{ question: string; answer: string }> = [];
  for (const section of faqSections) {
    const details = [...section[1].matchAll(/<details[^>]*>([\s\S]*?)<\/details>/gi)];
    for (const block of details) {
      const summaryMatch = block[1].match(/<summary[^>]*>([\s\S]*?)<\/summary>/i);
      if (!summaryMatch) continue;
      const question = stripTags(summaryMatch[1]);
      const answer = stripTags(block[1].replace(summaryMatch[0], ""));
      if (question && answer) entries.push({ question, answer });
    }
  }
  if (entries.length === 0) return null;

  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    "@id": `${url}#faq`,
    mainEntity: entries.map((entry) => ({
      "@type": "Question",
      name: entry.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: entry.answer,
      },
    })),
  };
}

/**
 * Emits FAQPage structured data from explicit visible question/answer pairs.
 */
export function faqItemsJsonLd(
  entries: ReadonlyArray<{ question: string; answer: string }>,
  url: string,
): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    "@id": `${url}#faq`,
    mainEntity: entries.map((entry) => ({
      "@type": "Question",
      name: entry.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: entry.answer,
      },
    })),
  };
}

/**
 * Lists Bengaluru motorcycle workshops with only visible directory attributes
 * (no invented ratings or hours).
 */
export function workshopDetailJsonLd(workshop: {
  slug: string;
  name: string;
  area: string;
  summary: string;
  specialities: string[];
  mapUrl?: string;
  imageUrl?: string;
  sourceUrl?: string;
}): Record<string, unknown> {
  const url = `${siteOrigin}/maintenance/garages/${workshop.slug}`;
  return {
    "@context": "https://schema.org",
    "@type": "MotorcycleRepair",
    "@id": `${url}#workshop`,
    name: workshop.name,
    description: workshop.summary,
    url,
    areaServed: workshop.area,
    knowsAbout: workshop.specialities,
    address: {
      "@type": "PostalAddress",
      addressLocality: "Bengaluru",
      addressRegion: "Karnataka",
      addressCountry: "IN",
    },
    ...(workshop.imageUrl ? { image: [workshop.imageUrl] } : {}),
    ...(workshop.mapUrl ? { hasMap: workshop.mapUrl } : {}),
    ...(workshop.sourceUrl ? { sameAs: [workshop.sourceUrl] } : {}),
  };
}

export function workshopsJsonLd(
  workshops: ReadonlyArray<{
    slug: string;
    name: string;
    area: string;
    summary: string;
    specialities: string[];
    mapUrl?: string;
    sourceUrl?: string;
  }>,
): Record<string, unknown> {
  const pageUrl = `${siteOrigin}/maintenance/garages`;
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    "@id": `${pageUrl}#workshops`,
    name: "Motorcycle workshops and garages in Bengaluru",
    numberOfItems: workshops.length,
    itemListElement: workshops.map((workshop, index) => ({
      "@type": "ListItem",
      position: index + 1,
      item: {
        "@type": "MotorcycleRepair",
        name: workshop.name,
        description: workshop.summary,
        url: `${pageUrl}/${workshop.slug}`,
        areaServed: workshop.area,
        knowsAbout: workshop.specialities,
        address: {
          "@type": "PostalAddress",
          addressLocality: "Bengaluru",
          addressRegion: "Karnataka",
          addressCountry: "IN",
        },
        ...(workshop.mapUrl ? { hasMap: workshop.mapUrl } : {}),
        ...(workshop.sourceUrl ? { sameAs: [workshop.sourceUrl] } : {}),
      },
    })),
  };
}

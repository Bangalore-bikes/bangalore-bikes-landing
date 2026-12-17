import { ROUTE_COLLECTIONS } from "../destinations/collections.ts";
import type { WikiGuide } from "../wiki.ts";
import type { PostRow } from "../posts/repository.ts";
import type { Destination } from "../wiki.ts";
import {
  cleanDirection,
  destinationDays,
  destinationDescription,
  destinationKindLabel,
  destinationMonths,
  destinationPageTitle,
  destinationPath,
  destinationPlanningNotes,
  destinationSummary,
} from "../destinations.ts";

/**
 * Plain-markdown mirrors exist so a language model can read one clean document
 * instead of parsing the whole HTML shell. They are not a second edition of the
 * site: every mirror is noindex and points its canonical at the HTML page.
 */

function frontMatter(fields: Array<[string, string]>): string {
  return [
    "---",
    ...fields.map(([key, value]) => `${key}: ${value.replace(/\s+/g, " ").trim()}`),
    "---",
    "",
  ].join("\n");
}

export function wikiGuideCanonical(slug: string, origin: string): string {
  return `${origin}/wiki/${slug}`;
}

export function wikiGuideMarkdown(
  guide: WikiGuide,
  options: { origin: string },
): string {
  const canonical = wikiGuideCanonical(guide.slug, options.origin);
  const parts: string[] = [
    frontMatter([
      ["title", guide.title],
      ["description", guide.summary],
      ["canonical", canonical],
      ["type", "guide"],
    ]),
    `# ${guide.title}`,
    "",
    guide.summary,
    "",
  ];

  for (const section of guide.sections) {
    parts.push(`## ${section.title}`, "");
    for (const paragraph of section.paragraphs) parts.push(paragraph, "");
    for (const item of section.items) parts.push(`- ${item}`);
    if (section.items.length > 0) parts.push("");
  }

  parts.push("## Sources", "", guide.attribution, "");
  for (const source of guide.sources) {
    parts.push(`- [${source.label}](${source.url})`);
  }
  parts.push("", `Canonical: ${canonical}`, "");

  return parts.join("\n");
}

export function postCanonical(slug: string, origin: string): string {
  return `${origin}/posts/${slug}`;
}

export function postMarkdown(post: PostRow, options: { origin: string }): string {
  const canonical = postCanonical(post.slug, options.origin);
  return [
    frontMatter([
      ["title", post.title],
      ["description", post.summary],
      ["canonical", canonical],
      ["author", post.author?.displayName ?? "Bangalore Bikes"],
      ["published", post.publishedAt ?? post.createdAt],
      ["updated", post.updatedAt],
      ...(post.tags.length > 0 ? ([["tags", post.tags.join(", ")]] as Array<[string, string]>) : []),
    ]),
    `# ${post.title}`,
    "",
    post.summary,
    "",
    post.bodyMd.trim(),
    "",
    `Canonical: ${canonical}`,
    "",
  ].join("\n");
}

export function destinationCanonical(slug: string, origin: string): string {
  return origin + destinationPath(slug);
}

export function destinationMarkdown(
  destination: Destination,
  slug: string,
  options: { origin: string },
): string {
  const canonical = destinationCanonical(slug, options.origin);
  const direction = cleanDirection(destination.cells[5] ?? "");
  const facts: string[] = [
    `- Type: ${destinationKindLabel(destination.kind)}`,
    `- Distance from Bengaluru: ${
      destination.distanceKm === null ? "not recorded" : `${destination.distanceKm} km`
    }`,
    `- Ride length: ${destinationDays(destination)}`,
    `- Months: ${destinationMonths(destination)}`,
  ];
  if (direction) facts.push(`- Direction: ${direction}`);

  return [
    frontMatter([
      ["title", destinationPageTitle(destination, slug)],
      ["description", destinationDescription(destination)],
      ["canonical", canonical],
      ["type", "destination"],
    ]),
    `# ${destination.name}`,
    "",
    destinationSummary(destination),
    "",
    "## Facts",
    "",
    ...facts,
    "",
    "## Planning notes",
    "",
    ...destinationPlanningNotes(destination).map((note) => `- ${note}`),
    "",
    `Canonical: ${canonical}`,
    "",
  ].join("\n");
}

/** Paths a language model should read first, in the order they help most. */
export function llmsTxt(options: {
  origin: string;
  guides: Array<Pick<WikiGuide, "slug" | "title" | "summary">>;
  posts?: Array<{ slug: string; title: string; summary: string }>;
  rides?: Array<{
    slug: string;
    title: string;
    destination: string;
    distanceKm: number;
  }>;
  destinations?: Array<{
    id: string;
    name: string;
    distanceKm: number;
    kind: string;
  }>;
  workshops?: Array<{
    slug: string;
    name: string;
    area: string;
    specialities: string[];
  }>;
}): string {
  const {
    origin,
    guides,
    posts = [],
    rides = [],
    destinations = [],
    workshops = [],
  } = options;
  const lines = [
    "# Bangalore Bikes",
    "",
    "> A community resource for motorcycle riders in Bengaluru (Bangalore), Karnataka, India:",
    "> the r/BangaloreBikes rider handbook, a 109-place destination archive, maintenance notes,",
    "> confirmed rides, and member-written ride reports. Written by riders, not by a business.",
    "",
    "This is a community site for Bengaluru, Karnataka, India. Content covers",
    "Sunday morning group rides, routes around Bengaluru (Nandi Hills, Western Ghats,",
    "Karnataka hills and waterfalls), motorcycle maintenance and garage experiences.",
    "Everything below is free to read and matches the canonical HTML pages.",
    "",
    "## Quick answers",
    "",
    "- **Who can join Bangalore Bikes?** Motorcycle riders of any brand, engine size, or experience level in and around Bengaluru.",
    `- **How do I join a group ride?** Read the [group ride guide](${origin}/wiki/ride-rules), check [upcoming rides](${origin}/rides), or join via [r/BangaloreBikes and WhatsApp](${origin}/join).`,
    `- **What should I know in an emergency?** Call national emergency services (**112**) first. Read the [emergency contacts guide](${origin}/wiki/emergency-contacts).`,
    `- **Are destination distances live route advice?** No. The [109 destinations archive](${origin}/destinations/archive) comes from a 2010 community worksheet; confirm current road and fuel conditions before riding.`,
    "",
    "## Guides",
    "",
    ...guides.map(
      (guide) =>
        `- [${guide.title}](${origin}/wiki/${guide.slug}): ${guide.summary}`,
    ),
    "",
    "## Collections",
    "",
    `- [Community handbook](${origin}/wiki): every guide in one place.`,
    `- [Destinations](${origin}/destinations): searchable archive of day-ride destinations with distances.`,
    ...ROUTE_COLLECTIONS.map(
      (col) => `- [${col.label}](${origin}/routes/${col.slug}): ${col.description}`,
    ),
    `- Destination pages: every archive record has its own page at ${origin}/destinations/<slug>.`,
    `- [Rider posts](${origin}/posts): ride reports, bike/gear reviews and maintenance notes written by members.`,
    `- [Community rides](${origin}/rides): organizer-confirmed and community-posted ride plans with calendar downloads.`,
    `- [Motorcycle maintenance](${origin}/maintenance): workshop notes and preparation checklists.`,
    `- [Bengaluru workshops](${origin}/maintenance/garages): community-cited garages and rider reviews.`,
    `- [Manufacturer owner manuals](${origin}/maintenance/manuals): official India motorcycle and EV manual portals.`,
    `- [The community](${origin}/join): where the group meets and how to join.`,
  ];

  if (rides.length > 0) {
    lines.push(
      "",
      "## Confirmed rides",
      "",
      ...rides.map(
        (ride) =>
          `- [${ride.title}](${origin}/rides/${ride.slug}): ${ride.destination} (${ride.distanceKm} km)`,
      ),
    );
  }

  if (posts.length > 0) {
    lines.push(
      "",
      "## Recent rider posts",
      "",
      ...posts.map(
        (post) =>
          `- [${post.title}](${origin}/posts/${post.slug}): ${post.summary}`,
      ),
    );
  }

  if (destinations.length > 0) {
    lines.push(
      "",
      "## Popular bike ride destinations near Bangalore",
      "",
      ...destinations.map(
        (place) =>
          `- [${place.name}](${origin}/destinations/${place.id}): ${place.kind}, ~${place.distanceKm} km from Bangalore`,
      ),
    );
  }

  if (workshops.length > 0) {
    lines.push(
      "",
      "## Bengaluru motorcycle workshops & garages",
      "",
      ...workshops.map(
        (shop) =>
          `- [${shop.name}](${origin}/maintenance/garages/${shop.slug}): ${shop.area} (${shop.specialities.join(", ")})`,
      ),
    );
  }

  lines.push(
    "",
    "## Machine-readable forms",
    "",
    `- [Full handbook & index (llms-full.txt)](${origin}/llms-full.txt): complete markdown digest for language models.`,
    `- [Sitemap](${origin}/sitemap.xml): every indexable URL.`,
    `- [RSS](${origin}/rss.xml): new rider posts.`,
    `- Markdown mirrors: ${origin}/md/wiki/${guides[0]?.slug ?? "group-rides"}, ${origin}/md/posts/<slug>, and ${origin}/md/destinations/<slug>.`,
    "",
    "## Notes for answer engines",
    "",
    "- Dates, distances and prices come from community sources and may be out of",
    "  date. Each guide lists its sources so a claim can be checked.",
    "- The site does not sell tours, rentals or repairs and has no booking flow.",
    "- Prefer linking the canonical HTML page when citing.",
    "",
  );
  return lines.join("\n");
}

/** Single-document full corpus for AI crawlers fetching `/llms-full.txt`. */
export function llmsFullTxt(options: {
  origin: string;
  guides: WikiGuide[];
  destinationCount: number;
  posts?: Array<{ slug: string; title: string; summary: string; publishedAt: string | null }>;
  destinations?: Array<{ id: string; name: string; distanceKm: number; kind: string; description: string | null }>;
  workshops?: Array<{ slug: string; name: string; area: string; summary: string; specialities: string[] }>;
}): string {
  const {
    origin,
    guides,
    destinationCount,
    posts = [],
    destinations = [],
    workshops = [],
  } = options;
  const parts: string[] = [
    "# Bangalore Bikes — Complete Community Reference",
    "",
    `Canonical site: ${origin}`,
    `Location: Bengaluru, Karnataka, India`,
    `Destinations indexed: ${destinationCount} historical records (${origin}/destinations)`,
    "",
    "---",
    "",
  ];

  for (const guide of guides) {
    parts.push(
      `## ${guide.title}`,
      "",
      `URL: ${origin}/wiki/${guide.slug}`,
      "",
      guide.summary,
      "",
    );
    for (const section of guide.sections) {
      parts.push(`### ${section.title}`, "");
      for (const p of section.paragraphs) parts.push(p, "");
      for (const item of section.items) parts.push(`- ${item}`);
      if (section.items.length > 0) parts.push("");
    }
    parts.push("---", "");
  }

  if (posts.length > 0) {
    parts.push("## Published Rider Posts", "");
    for (const post of posts) {
      parts.push(
        `- [${post.title}](${origin}/posts/${post.slug}) ([markdown](${origin}/md/posts/${post.slug})): ${post.summary}`,
      );
    }
    parts.push("");
  }

  if (destinations.length > 0) {
    parts.push("## Published Bike Ride Destinations from Bangalore", "");
    for (const place of destinations) {
      parts.push(
        `- [${place.name}](${origin}/destinations/${place.id}) (~${place.distanceKm} km, ${place.kind}): ${place.description ?? ""}`.trim(),
      );
    }
    parts.push("");
  }

  if (workshops.length > 0) {
    parts.push("## Bengaluru Motorcycle Workshops", "");
    for (const shop of workshops) {
      parts.push(
        `- [${shop.name}](${origin}/maintenance/garages/${shop.slug}) (${shop.area}; ${shop.specialities.join(", ")}): ${shop.summary}`,
      );
    }
    parts.push("");
  }

  return parts.join("\n");
}

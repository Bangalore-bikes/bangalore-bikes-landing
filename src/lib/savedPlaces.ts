import { z } from "zod";

import { baseDestinationSlug } from "./destinations.ts";

/**
 * Pure helpers over the saved-places dataset (three public Google Maps lists
 * plus the community places record). Nothing here imports the JSON, so the
 * route modules decide when to pay for the data.
 */

const listSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  title: z.string().min(1),
  note: z.string().nullable(),
  author: z.string().min(1),
  shareUrl: z
    .string()
    .url()
    .refine((url) => url.startsWith("https://")),
  placeCount: z.number().int().positive(),
});

export const savedPlaceSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  name: z.string().min(1),
  address: z.string(),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  ftid: z.string().nullable(),
  mid: z.string().nullable(),
  lists: z.array(z.string().regex(/^[a-z0-9-]+$/)),
  distanceKm: z.number().int().nonnegative(),
  description: z.string().min(1).optional(),
  category: z.string().nullable().optional(),
  tags: z.array(z.string()).optional(),
});

export const savedPlacesArchiveSchema = z.object({
  notice: z.string().min(1),
  lists: z.array(listSchema).min(1),
  places: z.array(savedPlaceSchema).min(1),
});

export type SavedPlace = z.infer<typeof savedPlaceSchema>;
export type SavedPlaceList = z.infer<typeof listSchema>;
export type SavedPlacesArchive = z.infer<typeof savedPlacesArchiveSchema>;

const KIND_LABELS: Record<string, string> = {
  WATERBODY: "water body",
  VIEWPOINT: "viewpoint",
  FORT: "fort",
  TREK: "trek",
  HERITAGE: "heritage site",
  FOOD_STOP: "food stop",
  MOTO_EVENT: "motorcycle event",
};

export function savedPlaceKind(place: SavedPlace): string {
  const category = place.category?.trim();
  if (!category) return "saved place";
  const key = category.toUpperCase().replace(/[^A-Z0-9]+/g, "_");
  return KIND_LABELS[key] ?? category.toLowerCase();
}

export function savedPlacePath(id: string): string {
  return `/destinations/saved/${id}`;
}

/** A plain coordinate query works without an API key and never shows a wrong pin. */
export function savedPlaceMapsUrl(place: SavedPlace): string {
  return (
    "https://www.google.com/maps/search/?api=1&query=" +
    place.latitude +
    "%2C" +
    place.longitude
  );
}

export function distanceBetweenKm(
  a: Pick<SavedPlace, "latitude" | "longitude">,
  b: Pick<SavedPlace, "latitude" | "longitude">,
): number {
  const rad = (degrees: number) => (degrees * Math.PI) / 180;
  const dLat = rad(b.latitude - a.latitude);
  const dLng = rad(b.longitude - a.longitude);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(a.latitude)) *
      Math.cos(rad(b.latitude)) *
      Math.sin(dLng / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

/** Two pins closer than this describe the same place, not two destinations. */
const SAME_PLACE_KM = 0.5;

/** Same hill, different spelling: the 2010 worksheet already has its page. */
const ARCHIVE_ALIASES = new Set(["nandibetta", "nandibettasunsetviewpoint"]);

/**
 * Source rows whose copy describes a different subject than their name, so a
 * page would state something the record never said about the place itself.
 */
const EXCLUDED_IDS = new Set([
  // A Melukote eatery whose note describes the temple town around it.
  "subbanna-mess",
]);

/**
 * Only places with written copy get a page of their own. Anything that already
 * has a 2010 worksheet page is left to that page, so the site never publishes
 * two URLs for the same hill, and duplicate pins collapse to the entry with the
 * longer description.
 */
export function publishedSavedPlaces(
  places: readonly SavedPlace[],
  archiveNames: readonly { name: string }[],
): SavedPlace[] {
  const archive = archiveNames.map((row) =>
    baseDestinationSlug(row.name).replace(/-/g, ""),
  );
  const coveredByArchive = (name: string): boolean => {
    const key = baseDestinationSlug(name).replace(/-/g, "");
    return (
      ARCHIVE_ALIASES.has(key) ||
      archive.some((slug) => slug.length >= 6 && key.includes(slug))
    );
  };
  const published: SavedPlace[] = [];
  for (const place of places) {
    if (!place.description) continue;
    if (EXCLUDED_IDS.has(place.id)) continue;
    if (coveredByArchive(place.name)) continue;
    const twin = published.findIndex(
      (other) =>
        baseDestinationSlug(other.name) === baseDestinationSlug(place.name) ||
        distanceBetweenKm(other, place) < SAME_PLACE_KM,
    );
    if (twin === -1) {
      published.push(place);
      continue;
    }
    if (place.description.length > (published[twin].description?.length ?? 0)) {
      published[twin] = place;
    }
  }
  return published.sort(
    (a, b) =>
      a.distanceKm - b.distanceKm ||
      a.name.localeCompare(b.name, "en", { sensitivity: "base" }),
  );
}

export function nearbySavedPlaces(
  place: SavedPlace,
  places: readonly SavedPlace[],
  limit = 4,
  radiusKm = 60,
): Array<{ place: SavedPlace; km: number }> {
  return places
    .filter((other) => other.id !== place.id)
    .map((other) => ({ place: other, km: distanceBetweenKm(place, other) }))
    .filter((entry) => entry.km > 0 && entry.km <= radiusKm)
    .sort((a, b) => a.km - b.km || a.place.name.localeCompare(b.place.name))
    .slice(0, limit);
}

function truncate(text: string, limit: number): string {
  return text.length <= limit ? text : text.slice(0, limit - 1).trimEnd() + "…";
}

export function savedPlacePageTitle(place: SavedPlace): string {
  return `${place.name} ride from Bengaluru`;
}

/** Meta descriptions repeat only that place's own text and distance. */
export function savedPlaceDescription(place: SavedPlace): string {
  const kind = savedPlaceKind(place);
  const distance = place.distanceKm;
  const text = `${place.name}: a ${kind} about ${distance} km in a straight line from central Bengaluru. ${place.description ?? ""}`;
  return truncate(text.replace(/\s+/g, " ").trim(), 158);
}

export function savedPlaceListLabel(
  listId: string,
  lists: readonly SavedPlaceList[],
): string {
  return lists.find((list) => list.id === listId)?.title ?? listId;
}

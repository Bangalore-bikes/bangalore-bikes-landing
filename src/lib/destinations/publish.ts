import {
  baseDestinationSlug,
  destinationPath,
  destinationSlugIndex,
} from "../destinations.ts";
import type { Destination } from "../wiki.ts";
import { distanceBetweenKm, type SavedPlaceLike } from "./model.ts";

/**
 * Which saved pins get a page of their own. A pin earns a page only when the
 * community record carries written copy about that place. Pins whose subject
 * is already covered by the 2010 worksheet stay directory-only, and two pins
 * for the same place collapse to one page.
 */

/** Two pins closer than this describe the same place, not two destinations. */
export const SAVED_PLACE_SAME_KM = 0.5;

/** Same hill, different spelling: the 2010 worksheet already has its page. */
const ARCHIVE_ALIASES = new Map([
  ["nandibetta", "nandihills"],
  ["nandibettasunsetviewpoint", "nandihills"],
]);

/**
 * Source rows whose copy describes a different subject than their name, so a
 * page would state something the record never said about the place itself.
 */
export const EXCLUDED_SAVED_PLACE_IDS = new Set([
  // A Melukote eatery whose note describes the temple town around it.
  "subbanna-mess",
]);

type ArchiveRow = Destination & { id: string };

export type ArchiveIndex = {
  exact: Map<string, string>;
  keys: Array<{ key: string; path: string }>;
};

function archiveKey(name: string): string {
  return baseDestinationSlug(name).replace(/-/g, "");
}

export function createArchiveIndex(
  rows: readonly ArchiveRow[],
): ArchiveIndex {
  const slugs = destinationSlugIndex(rows);
  const exact = new Map<string, string>();
  for (const row of rows) {
    const key = archiveKey(row.name);
    if (key && !exact.has(key)) exact.set(key, destinationPath(slugs[row.id]));
  }
  return {
    exact,
    keys: [...exact.entries()].map(([key, path]) => ({ key, path })),
  };
}

/**
 * The worksheet page for a saved pin, or null when the archive has no page.
 * A short slug is never matched inside a longer name, so "goa" cannot claim
 * every place with "goa" in it.
 */
export function archivePathForSavedPlace(
  name: string,
  index: ArchiveIndex,
): string | null {
  const key = archiveKey(name);
  const aliased = ARCHIVE_ALIASES.get(key);
  if (aliased) return index.exact.get(aliased) ?? null;
  for (const entry of index.keys) {
    if (entry.key.length >= 6 && key.includes(entry.key)) return entry.path;
  }
  return null;
}

export type PublishableSavedPlace = Pick<
  SavedPlaceLike,
  "id" | "name" | "latitude" | "longitude" | "description"
>;

/**
 * A description written for a pin that is not in any list still gets a page as
 * long as nothing else covers it. Only the returned ids are published; every
 * other pin remains in the directory without a page.
 */
export function selectPublishedSavedPlaceIds(
  places: readonly PublishableSavedPlace[],
  index: ArchiveIndex,
): Set<string> {
  const chosen: PublishableSavedPlace[] = [];
  for (const place of places) {
    if (!place.description?.trim()) continue;
    if (EXCLUDED_SAVED_PLACE_IDS.has(place.id)) continue;
    if (archivePathForSavedPlace(place.name, index)) continue;
    const twin = chosen.findIndex(
      (other) =>
        baseDestinationSlug(other.name) === baseDestinationSlug(place.name) ||
        distanceBetweenKm(other, place) < SAVED_PLACE_SAME_KM,
    );
    if (twin === -1) {
      chosen.push(place);
      continue;
    }
    if (
      (place.description?.trim().length ?? 0) >
      (chosen[twin].description?.trim().length ?? 0)
    ) {
      chosen[twin] = place;
    }
  }
  return new Set(chosen.map((place) => place.id));
}

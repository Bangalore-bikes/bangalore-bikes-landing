/**
 * Presentation helpers for a destination row. The records live in the
 * database; the helpers are pure so pages and tests can use them without a
 * connection.
 */

export type PlaceLike = {
  id: string;
  name: string;
  latitude: number;
  longitude: number;
  distanceKm: number;
  description?: string | null;
  category?: string | null;
  imageUrl?: string | null;
};

const KIND_LABELS: Record<string, string> = {
  WATERBODY: "water body",
  VIEWPOINT: "viewpoint",
  FORT: "fort",
  TREK: "trek",
  HERITAGE: "heritage site",
  FOOD_STOP: "food stop",
  MOTO_EVENT: "motorcycle event",
};

export function placeKind(place: Pick<PlaceLike, "category">): string {
  const category = place.category?.trim();
  if (!category) return "place";
  const key = category.toUpperCase().replace(/[^A-Z0-9]+/g, "_");
  return KIND_LABELS[key] ?? category.toLowerCase();
}

/** Every place with a written record lives under the destinations directory. */
export function placePath(id: string): string {
  return `/destinations/${id}`;
}

/** A coordinate query needs no API key and never points at the wrong pin. */
export function placeMapsUrl(
  place: Pick<PlaceLike, "latitude" | "longitude">,
): string {
  return (
    "https://www.google.com/maps/search/?api=1&query=" +
    place.latitude +
    "%2C" +
    place.longitude
  );
}

export function distanceBetweenKm(
  a: Pick<PlaceLike, "latitude" | "longitude">,
  b: Pick<PlaceLike, "latitude" | "longitude">,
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

export function placePageTitle(place: Pick<PlaceLike, "name">): string {
  return `${place.name} bike ride from Bangalore | Bangalore Bikes`;
}

function truncate(text: string, limit: number): string {
  return text.length <= limit ? text : text.slice(0, limit - 1).trimEnd() + "…";
}

/** Meta descriptions repeat only that place's own text and distance. */
export function placeDescription(place: PlaceLike): string {
  const kind = placeKind(place);
  const text = `${place.name}: a ${kind} about ${place.distanceKm} km in a straight line from Bangalore (Bengaluru). ${place.description ?? ""}`;
  return truncate(text.replace(/\s+/g, " ").trim(), 158);
}

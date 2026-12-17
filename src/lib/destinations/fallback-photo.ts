/**
 * Curated CC0 / public-domain Openverse fallback photos grouped by Karnataka terrain
 * so destination cards and archive pages always display a verified photograph even
 * before a custom place photo is attached.
 */
export const DESTINATION_FALLBACK_PHOTOS = {
  hill: "https://api.openverse.org/v1/images/24673094-b18d-4cf3-b250-76dc71e20412/thumb/",
  water: "https://api.openverse.org/v1/images/82fca90e-e551-41ed-9338-85a39cc6e8c2/thumb/",
  fort: "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/6a/Madikeri_fort2.jpg/960px-Madikeri_fort2.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
  heritage: "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/de/Virupaksha_Temple_-_Gopuram_-_Detail_-_1.jpg/960px-Virupaksha_Temple_-_Gopuram_-_Detail_-_1.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
  food: "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/5b/Benne_masala_dosa.JPG/960px-Benne_masala_dosa.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
  moto: "https://upload.wikimedia.org/wikipedia/commons/a/ad/Bike_Trip_To_Coorg.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail_unscaled",
} as const;

export function classifyDestinationTerrain(
  kind: string | null | undefined,
  name?: string | null,
): keyof typeof DESTINATION_FALLBACK_PHOTOS {
  const text = `${kind ?? ""} ${name ?? ""}`.toLowerCase();
  if (/dosa|idli|tiffin|mess|hotel|cafe|coffee|food|breakfast/.test(text)) return "food";
  if (/waterfall|falls|dam|reservoir|lake|kere|river|confluence|gorge|water body|beach/.test(text)) return "water";
  if (/fort|durga|kote/.test(text)) return "fort";
  if (/temple|shrine|church|ruins|heritage|palace|caves|piligrim|archaeolog|archeolog/.test(text)) return "heritage";
  if (/hill|peak|viewpoint|ghat|cliff|valley|trek|ravine|sanctuary/.test(text)) return "hill";
  return "moto";
}

export function fallbackDestinationPhoto(
  kind: string | null | undefined,
  name?: string | null,
): string {
  return DESTINATION_FALLBACK_PHOTOS[classifyDestinationTerrain(kind, name)];
}

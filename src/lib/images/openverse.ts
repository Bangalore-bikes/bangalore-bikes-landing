/**
 * Public-domain image search through Openverse, the aggregate index run by
 * WordPress. The site deliberately has no object storage: a rider picks a photo
 * and we store its URL. That makes licensing the load-bearing part, so results
 * are restricted to CC0 and public-domain marks — images that can be used
 * without an attribution obligation. The creator is still shown, because
 * crediting people is the right default even when it is not required.
 */

export type PublicImage = {
  id: string;
  title: string;
  /** The full-resolution image. */
  url: string;
  /** A smaller proxy used for the search grid. */
  thumbnail: string;
  creator: string | null;
  license: string;
  licenseUrl: string | null;
  /** The page the image came from, for a credit link. */
  sourceUrl: string | null;
  source: string | null;
  width: number | null;
  height: number | null;
};

export class ImageSearchError extends Error {
  readonly status: number;

  constructor(message: string, status = 502) {
    super(message);
    this.name = "ImageSearchError";
    this.status = status;
  }
}

const ENDPOINT = "https://api.openverse.org/v1/images/";
const USER_AGENT =
  "BangaloreBikes/1.0 (community site; public-domain image search)";
const MIN_QUERY = 2;
const MAX_QUERY = 80;
/**
 * Openverse rejects anonymous requests with `page_size` above 20 (HTTP 401),
 * so that is the hard ceiling here, not a UI preference.
 */
const MAX_PAGE_SIZE = 20;
const CACHE_TTL_MS = 10 * 60 * 1000;
const CACHE_LIMIT = 60;

const cache = new Map<
  string,
  { expiresAt: number; results: PublicImage[] }
>();

const LICENSE_LABELS: Record<string, string> = {
  cc0: "CC0",
  pdm: "Public domain",
};

type OpenverseResult = {
  id?: unknown;
  title?: unknown;
  url?: unknown;
  thumbnail?: unknown;
  creator?: unknown;
  license?: unknown;
  license_url?: unknown;
  foreign_landing_url?: unknown;
  source?: unknown;
  width?: unknown;
  height?: unknown;
};

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function httpsUrl(value: unknown): string | null {
  const raw = text(value);
  if (!raw) return null;
  try {
    const url = new URL(raw);
    return url.protocol === "https:" ? url.toString() : null;
  } catch {
    return null;
  }
}

function positiveInt(value: unknown): number | null {
  const number = Number(value);
  return Number.isSafeInteger(number) && number > 0 ? number : null;
}

export function normalizeOpenverseResults(payload: unknown): PublicImage[] {
  const results = (payload as { results?: unknown } | null)?.results;
  if (!Array.isArray(results)) return [];

  const images: PublicImage[] = [];
  for (const entry of results as OpenverseResult[]) {
    const url = httpsUrl(entry.url);
    if (!url) continue;
    const id = text(entry.id) || url;
    const license = text(entry.license).toLowerCase();
    images.push({
      id,
      title: text(entry.title).slice(0, 160) || "Untitled photograph",
      url,
      thumbnail: httpsUrl(entry.thumbnail) ?? url,
      creator: text(entry.creator).slice(0, 80) || null,
      license: (LICENSE_LABELS[license] ?? license.toUpperCase()) || "Public domain",
      licenseUrl: httpsUrl(entry.license_url),
      sourceUrl: httpsUrl(entry.foreign_landing_url),
      source: text(entry.source) || null,
      width: positiveInt(entry.width),
      height: positiveInt(entry.height),
    });
  }
  return images;
}

/** Trimmed query, or null when it is too short, too long, or contains control chars. */
export function normalizeImageQuery(query: unknown): string | null {
  if (typeof query !== "string") return null;
  if (/[\u0000-\u001f\u007f]/.test(query)) return null;
  const trimmed = query.replace(/\s+/g, " ").trim();
  if (trimmed.length < MIN_QUERY || trimmed.length > MAX_QUERY) return null;
  return trimmed;
}

/** Validates optional page size query param, capped to Openverse's anonymous max. */
export function parseImageSearchLimit(raw: string | null): number | null {
  if (raw === null || raw.trim() === "") return MAX_PAGE_SIZE;
  if (!/^\d{1,2}$/.test(raw.trim())) return null;
  const parsed = Number.parseInt(raw.trim(), 10);
  if (!Number.isSafeInteger(parsed) || parsed < 1 || parsed > MAX_PAGE_SIZE) {
    return null;
  }
  return parsed;
}

function readCache(key: string): PublicImage[] | null {
  const hit = cache.get(key);
  if (!hit) return null;
  if (hit.expiresAt <= Date.now()) {
    cache.delete(key);
    return null;
  }
  return hit.results;
}

function writeCache(key: string, results: PublicImage[]): void {
  if (cache.size >= CACHE_LIMIT) {
    const oldest = cache.keys().next();
    if (!oldest.done) cache.delete(oldest.value);
  }
  cache.set(key, { expiresAt: Date.now() + CACHE_TTL_MS, results });
}

export type ImageSearchOptions = {
  limit?: number;
  fetchImpl?: typeof fetch;
  signal?: AbortSignal;
};

export async function searchPublicDomainImages(
  query: string,
  options: ImageSearchOptions = {},
): Promise<PublicImage[]> {
  const normalized = normalizeImageQuery(query);
  if (!normalized) return [];

  const limit = Math.min(Math.max(options.limit ?? MAX_PAGE_SIZE, 1), MAX_PAGE_SIZE);
  const key = `${normalized.toLowerCase()}::${limit}`;
  const cached = readCache(key);
  if (cached) return cached;

  const params = new URLSearchParams({
    q: normalized,
    page_size: String(limit),
    license: "cc0,pdm",
    mature: "false",
  });

  const fetchImpl = options.fetchImpl ?? fetch;
  let response: Response;
  try {
    response = await fetchImpl(`${ENDPOINT}?${params.toString()}`, {
      headers: {
        "User-Agent": USER_AGENT,
        Accept: "application/json",
      },
      signal: options.signal ?? AbortSignal.timeout(8_000),
      cache: "no-store",
    });
  } catch (error) {
    const aborted = error instanceof Error && error.name === "TimeoutError";
    throw new ImageSearchError(
      aborted
        ? "The photo library took too long to answer. Try again."
        : "The photo library cannot be reached right now.",
      aborted ? 504 : 502,
    );
  }

  if (!response.ok) {
    throw new ImageSearchError(
      "The photo library refused the search. Try again in a minute.",
      response.status === 429 ? 429 : 502,
    );
  }

  const payload = (await response.json().catch(() => null)) as unknown;
  const results = normalizeOpenverseResults(payload);
  writeCache(key, results);
  return results;
}

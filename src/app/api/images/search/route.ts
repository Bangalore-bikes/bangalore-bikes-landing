import { jsonError, jsonOk } from "@/lib/http";
import {
  ImageSearchError,
  normalizeImageQuery,
  searchPublicDomainImages,
} from "@/lib/images/openverse";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * A small in-process guard. It is per instance rather than global, which is
 * enough to stop a runaway typing loop from hammering Openverse; the upstream
 * service has its own quota beyond it.
 */
const WINDOW_MS = 60_000;
const WINDOW_LIMIT = 30;
const buckets = new Map<string, { start: number; count: number }>();

function throttled(ip: string): boolean {
  const now = Date.now();
  const bucket = buckets.get(ip);
  if (!bucket || now - bucket.start > WINDOW_MS) {
    buckets.set(ip, { start: now, count: 1 });
    if (buckets.size > 500) {
      for (const [key, value] of buckets) {
        if (now - value.start > WINDOW_MS) buckets.delete(key);
      }
    }
    return false;
  }
  bucket.count += 1;
  return bucket.count > WINDOW_LIMIT;
}

function clientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  return (
    forwarded?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip")?.trim() ||
    "unknown"
  );
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const query = normalizeImageQuery(url.searchParams.get("q"));
  if (!query) {
    return jsonError(400, "Search for at least two characters");
  }
  if (throttled(clientIp(request))) {
    return jsonError(429, "Too many searches. Wait a minute and try again.");
  }

  try {
    const results = await searchPublicDomainImages(query);
    return jsonOk({
      query,
      results,
      provider: "Openverse",
      licenseNote:
        "Only CC0 and public-domain photographs are offered, so they are free to use. Crediting the photographer is still good manners.",
    });
  } catch (error) {
    if (error instanceof ImageSearchError) {
      return jsonError(error.status, error.message);
    }
    return jsonError(502, "The photo library is unavailable right now.");
  }
}

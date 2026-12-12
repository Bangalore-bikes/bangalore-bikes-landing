import { requireUser } from "@/lib/auth/guards";
import { hashToken } from "@/lib/auth/tokens";
import { getPostsClient } from "@/lib/db";
import { jsonError, jsonOk } from "@/lib/http";
import {
  ImageSearchError,
  normalizeImageQuery,
  parseImageSearchLimit,
  searchPublicDomainImages,
} from "@/lib/images/openverse";
import { createRateLimiter } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ALLOWED_PARAMS = new Set(["q", "limit"]);
const USER_WINDOW_SECONDS = 60;
const USER_WINDOW_LIMIT = 30;
const IP_WINDOW_SECONDS = 60;
const IP_WINDOW_LIMIT = 60;

function clientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  return (
    forwarded?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip")?.trim() ||
    ""
  );
}

export async function GET(request: Request) {
  const guard = await requireUser(request);
  if (!guard.ok) {
    return jsonError(guard.status, guard.message);
  }

  const url = new URL(request.url);
  for (const key of url.searchParams.keys()) {
    if (!ALLOWED_PARAMS.has(key)) {
      return jsonError(400, "Unsupported search parameter");
    }
  }

  const query = normalizeImageQuery(url.searchParams.get("q"));
  if (!query) {
    return jsonError(400, "Search for between 2 and 80 characters");
  }

  const limit = parseImageSearchLimit(url.searchParams.get("limit"));
  if (limit === null) {
    return jsonError(400, "Limit must be a whole number between 1 and 20");
  }

  const limiter = createRateLimiter(getPostsClient());
  const userHit = await limiter.hit(
    `images:user:${hashToken(guard.user.id)}`,
    USER_WINDOW_LIMIT,
    USER_WINDOW_SECONDS,
  );
  if (!userHit.allowed) {
    return Response.json(
      { message: "Too many searches. Wait a minute and try again." },
      {
        status: 429,
        headers: {
          "Cache-Control": "no-store",
          "Retry-After": String(userHit.retryAfter),
        },
      },
    );
  }

  const ip = clientIp(request);
  if (ip) {
    const ipHit = await limiter.hit(
      `images:ip:${hashToken(ip)}`,
      IP_WINDOW_LIMIT,
      IP_WINDOW_SECONDS,
    );
    if (!ipHit.allowed) {
      return Response.json(
        { message: "Too many searches. Wait a minute and try again." },
        {
          status: 429,
          headers: {
            "Cache-Control": "no-store",
            "Retry-After": String(ipHit.retryAfter),
          },
        },
      );
    }
  }

  try {
    const results = await searchPublicDomainImages(query, { limit });
    return jsonOk(
      {
        query,
        results,
        provider: "Openverse",
        licenseNote:
          "Only CC0 and public-domain photographs are offered, so they are free to use. Crediting the photographer is still good manners.",
      },
      200,
      { "Cache-Control": "private, max-age=300" },
    );
  } catch (error) {
    if (error instanceof ImageSearchError) {
      return jsonError(error.status, error.message);
    }
    return jsonError(502, "The photo library is unavailable right now.");
  }
}

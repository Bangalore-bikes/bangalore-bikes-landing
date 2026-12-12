import { createHash } from "node:crypto";
import QRCode from "qrcode";

import { getPostsClient, hasDatabaseConfig } from "./db.ts";
import { jsonError, jsonOk } from "./http.ts";
import { createRateLimiter, type RateLimiter } from "./rate-limit.ts";

export interface WhatsAppInvitePayload {
  url: string;
  qrPngDataUrl: string;
  qrSvgDataUrl: string;
}

const INVITE_PATH_PATTERN = /^\/[A-Za-z0-9_-]{8,64}\/?$/;
const RATE_LIMIT_MAX = 10;
const RATE_LIMIT_WINDOW_SECONDS = 15 * 60;
const RESPONSE_HEADERS = { "X-Robots-Tag": "noindex, nofollow" } as const;

const QR_OPTIONS = {
  width: 320,
  margin: 4,
  errorCorrectionLevel: "M" as const,
  color: { dark: "#000000ff", light: "#ffffffff" },
};

let cachedAssets: WhatsAppInvitePayload | null = null;
const memoryBuckets = new Map<string, { windowStart: number; count: number }>();

/**
 * Accepts only direct HTTPS WhatsApp group invitations (`chat.whatsapp.com`).
 * Rejects URL shorteners, non-HTTPS schemes, and arbitrary third-party hosts.
 */
export function parseWhatsAppInviteUrl(
  raw: string | undefined | null,
): string | null {
  const trimmed = raw?.trim();
  if (!trimmed) return null;
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }
  if (parsed.protocol !== "https:") return null;
  if (parsed.hostname.toLowerCase() !== "chat.whatsapp.com") return null;
  if (parsed.username || parsed.password) return null;
  if (!INVITE_PATH_PATTERN.test(parsed.pathname)) return null;
  parsed.pathname = parsed.pathname.replace(/\/$/, "");
  parsed.hash = "";
  return parsed.toString();
}

export function getConfiguredWhatsAppInviteUrl(
  env: Record<string, string | undefined> = process.env,
): string | null {
  return parseWhatsAppInviteUrl(env.WHATSAPP_INVITE_URL);
}

export async function generateWhatsAppQrAssets(
  inviteUrl: string,
): Promise<WhatsAppInvitePayload> {
  const validUrl = parseWhatsAppInviteUrl(inviteUrl);
  if (!validUrl) {
    throw new Error("Invalid WhatsApp invite URL");
  }
  if (cachedAssets?.url === validUrl) {
    return cachedAssets;
  }
  const [qrPngDataUrl, svg] = await Promise.all([
    QRCode.toDataURL(validUrl, QR_OPTIONS),
    QRCode.toString(validUrl, { ...QR_OPTIONS, type: "svg" }),
  ]);
  const qrSvgDataUrl =
    "data:image/svg+xml;base64," + Buffer.from(svg, "utf8").toString("base64");
  cachedAssets = { url: validUrl, qrPngDataUrl, qrSvgDataUrl };
  return cachedAssets;
}

function isCrossSiteRequest(request: Request): boolean {
  const secFetchSite = request.headers.get("sec-fetch-site");
  if (secFetchSite === "cross-site") return true;
  const origin = request.headers.get("origin");
  if (!origin) return false;
  try {
    return origin !== new URL(request.url).origin;
  } catch {
    return true;
  }
}

function clientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  return (
    forwarded?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip")?.trim() ||
    "unknown"
  );
}

function hashIp(ip: string): string {
  return createHash("sha256").update(ip).digest("hex").slice(0, 32);
}

function hitMemoryLimit(
  key: string,
  limit: number,
  windowSeconds: number,
  nowMs: number,
) {
  const nowSeconds = Math.floor(nowMs / 1000);
  const windowStart = Math.floor(nowSeconds / windowSeconds) * windowSeconds;
  const existing = memoryBuckets.get(key);
  if (!existing || existing.windowStart !== windowStart) {
    if (memoryBuckets.size > 500) {
      for (const [entryKey, value] of memoryBuckets) {
        if (value.windowStart !== windowStart) memoryBuckets.delete(entryKey);
      }
    }
    memoryBuckets.set(key, { windowStart, count: 1 });
    return {
      allowed: true,
      retryAfter: Math.max(1, windowStart + windowSeconds - nowSeconds),
    };
  }
  existing.count += 1;
  return {
    allowed: existing.count <= limit,
    retryAfter: Math.max(1, windowStart + windowSeconds - nowSeconds),
  };
}

export interface HandleWhatsAppInviteOptions {
  env?: Record<string, string | undefined>;
  limiter?: RateLimiter | null;
  now?: () => number;
  maxRequests?: number;
  windowSeconds?: number;
}

export async function handleWhatsAppInvitePost(
  request: Request,
  options: HandleWhatsAppInviteOptions = {},
): Promise<Response> {
  if (isCrossSiteRequest(request)) {
    return jsonError(403, "Cross-site requests are not allowed.");
  }

  const maxRequests = options.maxRequests ?? RATE_LIMIT_MAX;
  const windowSeconds = options.windowSeconds ?? RATE_LIMIT_WINDOW_SECONDS;
  const key = `whatsapp-invite:ip:${hashIp(clientIp(request))}`;

  let allowed = true;
  let retryAfter = windowSeconds;

  if (options.limiter !== undefined) {
    if (options.limiter) {
      const result = await options.limiter.hit(key, maxRequests, windowSeconds);
      allowed = result.allowed;
      retryAfter = result.retryAfter;
    }
  } else if (hasDatabaseConfig()) {
    try {
      const result = await createRateLimiter(getPostsClient(), {
        now: options.now,
      }).hit(key, maxRequests, windowSeconds);
      allowed = result.allowed;
      retryAfter = result.retryAfter;
    } catch {
      const result = hitMemoryLimit(
        key,
        maxRequests,
        windowSeconds,
        (options.now ?? Date.now)(),
      );
      allowed = result.allowed;
      retryAfter = result.retryAfter;
    }
  } else {
    const result = hitMemoryLimit(
      key,
      maxRequests,
      windowSeconds,
      (options.now ?? Date.now)(),
    );
    allowed = result.allowed;
    retryAfter = result.retryAfter;
  }

  if (!allowed) {
    return Response.json(
      { message: "Too many invite requests. Wait a few minutes and try again." },
      {
        status: 429,
        headers: {
          "Cache-Control": "no-store",
          "Retry-After": String(retryAfter),
          ...RESPONSE_HEADERS,
        },
      },
    );
  }

  const inviteUrl = getConfiguredWhatsAppInviteUrl(options.env);
  if (!inviteUrl) {
    return Response.json(
      {
        message:
          "The WhatsApp invite link is not configured right now. Message the moderators on r/bangalorebikes for a fresh invite.",
      },
      {
        status: 503,
        headers: {
          "Cache-Control": "no-store",
          ...RESPONSE_HEADERS,
        },
      },
    );
  }

  const assets = await generateWhatsAppQrAssets(inviteUrl);
  return jsonOk(
    {
      url: assets.url,
      qrPngDataUrl: assets.qrPngDataUrl,
      qrSvgDataUrl: assets.qrSvgDataUrl,
    },
    200,
    RESPONSE_HEADERS,
  );
}

/** Test helper: clear in-memory QR and fallback rate-limit caches. */
export function resetWhatsAppInviteCaches() {
  cachedAssets = null;
  memoryBuckets.clear();
}

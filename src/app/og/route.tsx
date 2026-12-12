import { ImageResponse } from "next/og";

import { hashToken } from "@/lib/auth/tokens";
import { getPostsClient, hasDatabaseConfig } from "@/lib/db";
import { createRateLimiter } from "@/lib/rate-limit";
import {
  OG_MAX_KIND,
  OG_MAX_SUBTITLE,
  OG_MAX_TITLE,
  clampOgText,
  verifyOgSignature,
} from "@/lib/seo/og";
import { siteOrigin } from "@/lib/siteMetadata";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const OG_RATE_LIMIT = 60;
const OG_RATE_WINDOW_SECONDS = 60;

function clientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  return (
    forwarded?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip")?.trim() ||
    ""
  );
}

/**
 * One social card for every long-form page. Requests must carry a valid HMAC
 * signature minted by `ogImageUrl()` so third parties cannot generate branded
 * cards with arbitrary copy, and valid cards are cached aggressively by the CDN.
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const rawTitle = url.searchParams.get("title") ?? "";
  const rawSubtitle = url.searchParams.get("subtitle") ?? "";
  const rawKind = url.searchParams.get("kind") ?? "";
  const sig = url.searchParams.get("sig");

  if (
    !verifyOgSignature({
      title: rawTitle,
      subtitle: rawSubtitle,
      kind: rawKind,
      sig,
    })
  ) {
    return new Response("Forbidden", {
      status: 403,
      headers: {
        "content-type": "text/plain; charset=utf-8",
        "cache-control": "no-store",
      },
    });
  }

  if (hasDatabaseConfig()) {
    const ip = clientIp(request);
    if (ip) {
      try {
        const limiter = createRateLimiter(getPostsClient());
        const hit = await limiter.hit(
          `og:ip:${hashToken(ip)}`,
          OG_RATE_LIMIT,
          OG_RATE_WINDOW_SECONDS,
        );
        if (!hit.allowed) {
          return new Response("Too many requests", {
            status: 429,
            headers: {
              "content-type": "text/plain; charset=utf-8",
              "cache-control": "no-store",
              "retry-after": String(hit.retryAfter),
            },
          });
        }
      } catch {
        // Signed card requests still succeed if the rate-limit table is unavailable.
      }
    }
  }

  const title = clampOgText(rawTitle, OG_MAX_TITLE) || "Bangalore Bikes";
  const subtitle = clampOgText(rawSubtitle, OG_MAX_SUBTITLE);
  const kind = clampOgText(rawKind, OG_MAX_KIND) || "Community";
  const host = new URL(siteOrigin).host;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: "#141414",
          backgroundImage:
            "radial-gradient(circle at 82% 18%, rgba(252,188,4,0.28), transparent 44%), radial-gradient(circle at 8% 92%, rgba(252,188,4,0.12), transparent 46%)",
          padding: "64px 72px",
          color: "#f5f5f5",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
          <div
            style={{
              width: 46,
              height: 46,
              borderRadius: 12,
              background: "#fcbc04",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 24,
              fontWeight: 700,
              color: "#141414",
            }}
          >
            BB
          </div>
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              fontSize: 22,
              letterSpacing: 2,
              textTransform: "uppercase",
              color: "#f5f5f5",
            }}
          >
            <span>Bangalore Bikes</span>
            <span style={{ fontSize: 16, letterSpacing: 3, color: "#a3a3a3" }}>
              {kind}
            </span>
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
          <div
            style={{
              fontSize: title.length > 70 ? 58 : 72,
              lineHeight: 1.08,
              fontWeight: 700,
              letterSpacing: -1.5,
              maxWidth: 1000,
            }}
          >
            {title}
          </div>
          {subtitle ? (
            <div
              style={{
                fontSize: 27,
                lineHeight: 1.4,
                color: "#cbd5e1",
                maxWidth: 940,
              }}
            >
              {subtitle}
            </div>
          ) : null}
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            fontSize: 22,
            color: "#94a3b8",
            borderTop: "1px solid rgba(148,163,184,0.3)",
            paddingTop: 26,
          }}
        >
          <span>{host}</span>
          <span>Bengaluru · Karnataka</span>
        </div>
      </div>
    ),
    {
      width: 1200,
      height: 630,
      headers: {
        "cache-control":
          "public, max-age=86400, s-maxage=31536000, immutable",
      },
    },
  );
}

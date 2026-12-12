import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import test from "node:test";
import jsQR from "jsqr";
import { PNG } from "pngjs";
import { communityLinks } from "../src/lib/community.ts";
import { parseRedditFeed } from "../src/lib/communityFeed.ts";
import { organizationJsonLd } from "../src/lib/seo/jsonld.ts";
import {
  generateWhatsAppQrAssets,
  handleWhatsAppInvitePost,
  parseWhatsAppInviteUrl,
  resetWhatsAppInviteCaches,
} from "../src/lib/whatsapp-invite.ts";

test("WhatsApp invite is never hard-coded in frontend links, JSON-LD, or static public QR files", () => {
  assert.equal("whatsapp" in communityLinks, false);
  assert.equal("whatsappShort" in communityLinks, false);
  const sameAs = organizationJsonLd().sameAs;
  assert.ok(Array.isArray(sameAs));
  assert.equal(
    sameAs.some((url) => String(url).includes("whatsapp")),
    false,
  );
  for (const name of [
    "whatsapp-invite.png",
    "whatsapp-invite.svg",
    "whatsapp-short-invite.png",
    "whatsapp-short-invite.svg",
  ]) {
    assert.equal(
      existsSync(new URL("../public/" + name, import.meta.url)),
      false,
      name + " must not be served statically from public/",
    );
  }
});

test("parseWhatsAppInviteUrl accepts only direct HTTPS chat.whatsapp.com invite links", () => {
  assert.equal(
    parseWhatsAppInviteUrl("https://chat.whatsapp.com/AbCdEfGh1234567890/"),
    "https://chat.whatsapp.com/AbCdEfGh1234567890",
  );
  for (const bad of [
    "",
    "   ",
    undefined,
    "http://chat.whatsapp.com/AbCdEfGh1234567890",
    "https://tinyurl.com/bangalorebikeswa",
    "https://chat.whatsapp.com/",
    "https://chat.whatsapp.com/short",
    "https://user:pass@chat.whatsapp.com/AbCdEfGh1234567890",
    "javascript:alert(1)",
  ]) {
    assert.equal(parseWhatsAppInviteUrl(bad), null, String(bad));
  }
});

test("WhatsApp invite API generates scannable QR assets, blocks cross-site requests, and enforces rate limits", async () => {
  resetWhatsAppInviteCaches();
  const fixtureUrl = "https://chat.whatsapp.com/TestInviteCode12345678";

  const crossSite = await handleWhatsAppInvitePost(
    new Request("https://bangalorebikes.com/api/whatsapp-invite", {
      method: "POST",
      headers: { Origin: "https://evil.example" },
    }),
    { env: { WHATSAPP_INVITE_URL: fixtureUrl }, limiter: null },
  );
  assert.equal(crossSite.status, 403);

  const crossSiteFetch = await handleWhatsAppInvitePost(
    new Request("https://bangalorebikes.com/api/whatsapp-invite", {
      method: "POST",
      headers: { "Sec-Fetch-Site": "cross-site" },
    }),
    { env: { WHATSAPP_INVITE_URL: fixtureUrl }, limiter: null },
  );
  assert.equal(crossSiteFetch.status, 403);

  const unconfigured = await handleWhatsAppInvitePost(
    new Request("https://bangalorebikes.com/api/whatsapp-invite", {
      method: "POST",
    }),
    { env: {}, limiter: null },
  );
  assert.equal(unconfigured.status, 503);
  assert.equal(unconfigured.headers.get("cache-control"), "no-store");

  const ok = await handleWhatsAppInvitePost(
    new Request("https://bangalorebikes.com/api/whatsapp-invite", {
      method: "POST",
      headers: { Origin: "https://bangalorebikes.com" },
    }),
    { env: { WHATSAPP_INVITE_URL: fixtureUrl }, limiter: null },
  );
  assert.equal(ok.status, 200);
  assert.equal(ok.headers.get("cache-control"), "no-store");
  assert.equal(ok.headers.get("x-robots-tag"), "noindex, nofollow");

  const body = await ok.json();
  assert.equal(body.url, fixtureUrl);
  assert.ok(body.qrPngDataUrl.startsWith("data:image/png;base64,"));
  assert.ok(body.qrSvgDataUrl.startsWith("data:image/svg+xml;base64,"));

  const pngBytes = Buffer.from(
    body.qrPngDataUrl.slice("data:image/png;base64,".length),
    "base64",
  );
  const png = PNG.sync.read(pngBytes);
  const decoded = jsQR(
    new Uint8ClampedArray(png.data),
    png.width,
    png.height,
  );
  assert.equal(decoded?.data, fixtureUrl);

  const svg = Buffer.from(
    body.qrSvgDataUrl.slice("data:image/svg+xml;base64,".length),
    "base64",
  ).toString("utf8");
  assert.ok(svg.includes("<svg"));

  const directAssets = await generateWhatsAppQrAssets(fixtureUrl);
  assert.equal(directAssets.url, fixtureUrl);

  const throttled = await handleWhatsAppInvitePost(
    new Request("https://bangalorebikes.com/api/whatsapp-invite", {
      method: "POST",
    }),
    {
      env: { WHATSAPP_INVITE_URL: fixtureUrl },
      limiter: {
        reset: async () => undefined,
        hit: async () => ({ allowed: false, remaining: 0, retryAfter: 42 }),
      },
    },
  );
  assert.equal(throttled.status, 429);
  assert.equal(throttled.headers.get("retry-after"), "42");
});

const entry = (
  url,
  title = "A breakfast ride",
  date = "2026-11-17T07:00:00+05:30",
) =>
  `<entry><id>t3_abc123</id><title>${title}</title><author><name>/u/test-rider</name></author><link href="${url}"/><updated>${date}</updated></entry>`;
const feed = (...entries) =>
  `<?xml version="1.0"?><feed xmlns="http://www.w3.org/2005/Atom">${entries.join("")}</feed>`;

test("community feed parses posts and timestamps without rendering remote HTML", () => {
  const posts = parseRedditFeed(
    feed(
      entry(
        "https://www.reddit.com/r/bangalorebikes/comments/abc123/ride/",
        "Ride &amp; coffee &lt;script&gt;",
      ),
    ),
  );
  assert.equal(posts.length, 1);
  assert.equal(posts[0].title, "Ride & coffee <script>");
  assert.equal(posts[0].author, "test-rider");
  assert.equal(posts[0].publishedAt, "2026-11-17T01:30:00.000Z");
});

test("community feed rejects unsafe/cross-community links, invalid dates, duplicates and explicit NSFW posts", () => {
  const safe = "https://www.reddit.com/r/bangalorebikes/comments/abc123/ride/";
  const posts = parseRedditFeed(
    feed(
      entry(safe),
      entry(safe),
      entry("javascript:alert(1)"),
      entry("https://www.reddit.com/r/another/comments/abc123/"),
      entry(
        "https://www.reddit.com.evil.invalid/r/bangalorebikes/comments/abc123/",
      ),
      entry(safe + "bad", "Bad date", "not a date"),
      entry(safe + "adult", "[NSFW] post"),
    ),
  );
  assert.equal(posts.length, 1);
  assert.throws(() =>
    parseRedditFeed('<!DOCTYPE feed [<!ENTITY bomb "x">]><feed/>'),
  );
  assert.throws(() => parseRedditFeed("<html>Access denied</html>"));
});

/**
 * Cover images are pasted by authors, and the link people copy is often a share
 * page (Pinterest, Instagram, a blog post) rather than the image file. Storing
 * that page URL produces a broken <img> in production, so the server resolves
 * the link to the direct image before the post is saved.
 *
 * The resolver fetches author-supplied URLs from the server, so it is treated
 * as untrusted input: https only, public hosts only, no credentials, and every
 * redirect hop is checked again.
 */

const MAX_REDIRECTS = 4;
const MAX_HTML_BYTES = 2 * 1024 * 1024;
const FETCH_TIMEOUT_MS = 7_000;
const CACHE_TTL_MS = 10 * 60 * 1000;
const CACHE_LIMIT = 200;

const USER_AGENT =
  "BangaloreBikesWebsite/1.0 (+https://bangalorebikes.com; cover image resolver)";

const IMAGE_META_KEYS = [
  "og:image:secure_url",
  "og:image",
  "og:image:url",
  "twitter:image",
  "twitter:image:src",
];

/**
 * Pinterest's share pages carry a generic brand card. Accepting it would give
 * every pin the same cover, so it is treated as "no preview image".
 */
const GENERIC_PREVIEW_IMAGE =
  /^https:\/\/s\.pinimg\.com\/images\/facebook_share_image\.png$/i;

export class CoverImageError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "CoverImageError";
  }
}

type ResolverFetch = (input: string, init: RequestInit) => Promise<Response>;

const cache = new Map<string, { value: string; expires: number }>();

function remember(key: string, value: string) {
  if (cache.size >= CACHE_LIMIT) {
    const oldest = cache.keys().next().value;
    if (oldest !== undefined) cache.delete(oldest);
  }
  cache.set(key, { value, expires: Date.now() + CACHE_TTL_MS });
}

function normalizeHost(hostname: string): string {
  return hostname.trim().toLowerCase().replace(/\.$/, "").replace(/^\[|\]$/g, "");
}

function isBlockedIpv4(host: string): boolean {
  const parts = host.split(".").map(Number);
  if (parts.length !== 4 || parts.some((part) => !Number.isInteger(part) || part < 0 || part > 255)) {
    return true;
  }
  const [a, b] = parts;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  if (a === 198 && (b === 18 || b === 19)) return true;
  if (a >= 224) return true;
  return false;
}

function isBlockedIpv6(host: string): boolean {
  const value = host.toLowerCase();
  if (value === "::" || value === "::1") return true;
  if (/^f[cd][0-9a-f]{2}:/.test(value)) return true;
  if (/^fe[89ab][0-9a-f]:/.test(value)) return true;
  if (value.startsWith("::ffff:")) return true;
  return false;
}

/** True for loopback, private networks, and single-label internal names. */
export function isBlockedHost(hostname: string): boolean {
  const host = normalizeHost(hostname);
  if (!host) return true;
  if (host === "localhost" || host.endsWith(".localhost")) return true;
  if (/\.(local|internal|home\.arpa)$/.test(host)) return true;
  if (/^\d{1,3}(?:\.\d{1,3}){3}$/.test(host)) return isBlockedIpv4(host);
  if (host.includes(":")) return isBlockedIpv6(host);
  // A single label is a machine name, never a public site.
  if (!host.includes(".")) return true;
  return false;
}

/** Validates a URL that the server is about to fetch. Throws CoverImageError. */
export function assertRemoteImageUrl(raw: string): URL {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new CoverImageError("That image link is not a valid URL.");
  }
  if (url.protocol !== "https:") {
    throw new CoverImageError("Cover images must use an https:// link.");
  }
  if (url.username || url.password) {
    throw new CoverImageError("That image link contains login details we cannot use.");
  }
  if (url.port && url.port !== "443") {
    throw new CoverImageError("That image link uses a port other than 443.");
  }
  if (isBlockedHost(url.hostname)) {
    throw new CoverImageError("That link points to a private address, not a public image.");
  }
  url.hash = "";
  return url;
}

/**
 * Pinterest share links carry tracking segments (`/pin/<id>/sent/?…`) that
 * redirect to an error page for server requests. The bare pin URL is public and
 * returns the real preview image, so canonicalise it before fetching.
 */
export function normalizeShareUrl(url: URL): URL {
  if (/(^|\.)pinterest\.[a-z.]+$/i.test(url.hostname)) {
    const pin = url.pathname.match(/^\/pin\/(\d+)/);
    if (pin) return new URL(`https://www.pinterest.com/pin/${pin[1]}/`);
  }
  return url;
}

const NAMED_ENTITIES: Record<string, string> = {
  amp: "&",
  quot: '"',
  apos: "'",
  lt: "<",
  gt: ">",
};

function decodeEntities(value: string): string {
  return value.replace(
    /&(amp|quot|apos|lt|gt|#0*39|#x([0-9a-f]+)|#(\d+));/gi,
    (match, token: string, hex?: string, digits?: string) => {
      const lower = token.toLowerCase();
      if (lower in NAMED_ENTITIES) return NAMED_ENTITIES[lower];
      if (/^#0*39$/.test(lower)) return "'";
      if (hex) return String.fromCodePoint(Number.parseInt(hex, 16));
      if (digits) return String.fromCodePoint(Number.parseInt(digits, 10));
      return match;
    },
  );
}

function metaAttributes(tag: string): Record<string, string> {
  const attributes: Record<string, string> = {};
  const pattern =
    /([a-zA-Z_:][-a-zA-Z0-9_:.]*)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/g;
  for (const match of tag.matchAll(pattern)) {
    attributes[match[1].toLowerCase()] =
      match[2] ?? match[3] ?? match[4] ?? "";
  }
  return attributes;
}

/**
 * Returns the best preview image advertised by an HTML page, preferring the
 * Open Graph secure URL. Exported so the parsing can be tested without network.
 */
export function imageUrlFromHtml(html: string): string | null {
  const found = new Map<string, string>();
  for (const tag of html.match(/<meta\b[^>]*>/gi) ?? []) {
    const attributes = metaAttributes(tag);
    const key = (attributes.property || attributes.name || "").trim().toLowerCase();
    const content = (attributes.content || "").trim();
    if (key && content && !found.has(key)) {
      found.set(key, decodeEntities(content));
    }
  }
  for (const key of IMAGE_META_KEYS) {
    const value = found.get(key);
    if (value) return value;
  }
  return null;
}

async function cancelBody(response: Response) {
  try {
    await response.body?.cancel();
  } catch {
    // The body may already be consumed or closed; nothing to clean up.
  }
}

async function readCapped(response: Response, limit: number): Promise<string> {
  if (!response.body) return (await response.text()).slice(0, limit);
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let text = "";
  try {
    while (text.length < limit) {
      const { done, value } = await reader.read();
      if (done) break;
      text += decoder.decode(value, { stream: true });
    }
    return text + decoder.decode();
  } finally {
    void reader.cancel().catch(() => {});
  }
}

/**
 * Resolves a pasted cover link to a direct https image URL.
 *
 * - A link that already serves an image is kept (after redirects).
 * - A share page is read for its Open Graph / Twitter preview image.
 * - Anything else is rejected with a message the author can act on.
 */
export async function resolveCoverImage(
  raw: string,
  options: { fetchImpl?: ResolverFetch } = {},
): Promise<string> {
  const initial = normalizeShareUrl(assertRemoteImageUrl(raw.trim()));
  const cacheKey = initial.toString();
  const cached = cache.get(cacheKey);
  if (cached && cached.expires > Date.now()) return cached.value;

  const fetchImpl: ResolverFetch = options.fetchImpl ?? ((input, init) => fetch(input, init));
  let current = initial;
  const visited = new Set<string>();

  for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
    if (visited.has(current.toString())) {
      throw new CoverImageError("That image link redirects in a loop.");
    }
    visited.add(current.toString());

    let response: Response;
    try {
      response = await fetchImpl(current.toString(), {
        redirect: "manual",
        cache: "no-store",
        signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
        headers: {
          accept: "image/*,text/html;q=0.8,*/*;q=0.5",
          "user-agent": USER_AGENT,
        },
      });
    } catch {
      if (hop === 0) {
        throw new CoverImageError(
          "We could not reach that image link. Try a direct image URL.",
        );
      }
      throw new CoverImageError("That image link stopped responding while redirecting.");
    }

    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get("location");
      await cancelBody(response);
      if (!location) {
        throw new CoverImageError("That image link redirects nowhere we can follow.");
      }
      let next: URL;
      try {
        next = new URL(location, current);
      } catch {
        throw new CoverImageError("That image link redirects to an invalid address.");
      }
      current = normalizeShareUrl(assertRemoteImageUrl(next.toString()));
      continue;
    }

    if (!response.ok) {
      await cancelBody(response);
      throw new CoverImageError(
        `That image link answered with HTTP ${response.status}.`,
      );
    }

    const contentType = (response.headers.get("content-type") ?? "")
      .split(";")[0]
      .trim()
      .toLowerCase();

    if (contentType.startsWith("image/")) {
      await cancelBody(response);
      const value = current.toString();
      remember(cacheKey, value);
      return value;
    }

    if (contentType === "text/html" || contentType === "application/xhtml+xml") {
      const html = await readCapped(response, MAX_HTML_BYTES);
      const candidate = imageUrlFromHtml(html);
      if (!candidate) {
        throw new CoverImageError(
          "That page does not advertise a preview image. Paste a direct image link instead.",
        );
      }
      if (GENERIC_PREVIEW_IMAGE.test(candidate)) {
        throw new CoverImageError(
          "That page only offers a generic site logo. Open the post and copy the image address instead.",
        );
      }
      let resolved: URL;
      try {
        resolved = assertRemoteImageUrl(new URL(candidate, current).toString());
      } catch {
        throw new CoverImageError(
          "That page points to an image we cannot load. Paste a direct image link instead.",
        );
      }
      remember(cacheKey, resolved.toString());
      return resolved.toString();
    }

    await cancelBody(response);
    throw new CoverImageError(
      "That link does not point to an image. Paste a direct image link instead.",
    );
  }

  throw new CoverImageError("That image link redirects too many times.");
}

/**
 * Resolves the cover field of a post payload, leaving the rest untouched.
 * Empty values stay empty so an author can remove a cover. A link we cannot
 * resolve is kept as-is with a warning, so a slow third-party page never stops
 * the author's text from saving.
 */
export async function resolveCoverImageField(
  body: Record<string, unknown>,
  options: { fetchImpl?: ResolverFetch; field?: string } = {},
): Promise<{ body: Record<string, unknown>; warning: string | null }> {
  const field = options.field ?? "coverImageUrl";
  const raw = body[field];
  if (
    typeof raw !== "string" ||
    raw.trim() === "" ||
    /^\/(?!\/)[^\s]+$/.test(raw.trim())
  ) {
    return { body, warning: null };
  }
  try {
    return {
      body: {
        ...body,
        [field]: await resolveCoverImage(raw, options),
      },
      warning: null,
    };
  } catch (error) {
    if (error instanceof CoverImageError) {
      return { body, warning: error.message };
    }
    throw error;
  }
}

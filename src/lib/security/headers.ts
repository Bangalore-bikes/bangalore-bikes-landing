export type SecurityHeader = {
  key: string;
  value: string;
};

/**
 * Security response headers applied across all routes.
 *
 * `frame-ancestors 'self'` is enforced immediately to block clickjacking, while
 * the full Content-Security-Policy ships in Report-Only mode first so third-
 * party embeds and analytics can be verified before enforcement.
 */
export const SECURITY_HEADERS: SecurityHeader[] = [
  {
    key: "Content-Security-Policy",
    value: "frame-ancestors 'self'",
  },
  {
    key: "Content-Security-Policy-Report-Only",
    value: [
      "default-src 'self'",
      "base-uri 'self'",
      "form-action 'self'",
      "frame-ancestors 'self'",
      "object-src 'none'",
      "script-src 'self' 'unsafe-inline' https://va.vercel-scripts.com",
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: blob: https:",
      "font-src 'self' data:",
      "connect-src 'self' https://vitals.vercel-insights.com https://va.vercel-scripts.com",
    ].join("; "),
  },
  {
    key: "X-Frame-Options",
    value: "SAMEORIGIN",
  },
  {
    key: "X-Content-Type-Options",
    value: "nosniff",
  },
  {
    key: "Referrer-Policy",
    value: "strict-origin-when-cross-origin",
  },
  {
    key: "Permissions-Policy",
    value:
      "camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()",
  },
  {
    key: "Strict-Transport-Security",
    value: "max-age=300; includeSubDomains",
  },
];

function isLocalHostname(hostname: string): boolean {
  const normalized = hostname.trim().toLowerCase().replace(/^\[|\]$/g, "");
  return (
    normalized === "localhost" ||
    normalized.endsWith(".localhost") ||
    normalized === "127.0.0.1" ||
    normalized === "::1"
  );
}

/**
 * Returns the permanent HTTPS redirect target when a production request arrived
 * over plain HTTP behind a reverse proxy. Local hosts are never redirected so
 * local builds and automated browser tests over http://localhost keep working.
 */
export function httpsRedirectUrl(
  request: {
    url: string;
    headers: { get(name: string): string | null };
  },
  options: { nodeEnv?: string } = {},
): string | null {
  const nodeEnv = options.nodeEnv ?? process.env.NODE_ENV;
  if (nodeEnv !== "production") return null;

  const forwardedProto = request.headers
    .get("x-forwarded-proto")
    ?.split(",")[0]
    ?.trim()
    .toLowerCase();
  if (forwardedProto !== "http") return null;

  let parsed: URL;
  try {
    parsed = new URL(request.url);
  } catch {
    return null;
  }

  const forwardedHost = request.headers
    .get("x-forwarded-host")
    ?.split(",")[0]
    ?.trim();
  const hostHeader = request.headers.get("host")?.trim();
  const rawHost = forwardedHost || hostHeader || parsed.host;

  let target: URL;
  try {
    target = new URL(`https://${rawHost}${parsed.pathname}${parsed.search}`);
  } catch {
    return null;
  }

  if (isLocalHostname(target.hostname)) return null;
  if (target.port === "80") target.port = "";
  return target.toString();
}

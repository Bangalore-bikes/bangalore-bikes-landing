import { createHmac, timingSafeEqual } from "node:crypto";

import { siteOrigin } from "../siteOrigin.ts";

export const OG_MAX_TITLE = 110;
export const OG_MAX_SUBTITLE = 150;
export const OG_MAX_KIND = 24;

const DEV_FALLBACK_SECRET = "bangalore-bikes-dev-og-signing-key";

export type OgCardInput = {
  title: string;
  subtitle?: string;
  kind?: string;
};

export function clampOgText(value: string | null | undefined, limit: number): string {
  const text = (value ?? "").replace(/\s+/g, " ").trim();
  if (text.length <= limit) return text;
  return text.slice(0, limit - 1).trimEnd() + "…";
}

/**
 * Resolves the HMAC secret used to sign `/og` social card URLs.
 *
 * Uses `OG_SIGNING_SECRET`, falling back to `AUTH_ENCRYPTION_KEY` so production
 * deployments already configured for community accounts enforce signing without
 * extra setup. In production (`VERCEL_ENV=production`) with neither variable
 * set, returns `null` (fail closed). Non-production builds/local runs use a
 * deterministic dev key so signing and verification still work end-to-end.
 */
export function ogSigningSecret(
  options: { secret?: string; vercelEnv?: string } = {},
): string | null {
  const configured =
    options.secret?.trim() ||
    process.env.OG_SIGNING_SECRET?.trim() ||
    process.env.AUTH_ENCRYPTION_KEY?.trim() ||
    "";
  if (configured) return configured;
  const vercelEnv = options.vercelEnv ?? process.env.VERCEL_ENV;
  if (vercelEnv === "production") return null;
  return DEV_FALLBACK_SECRET;
}

function canonicalPayload(input: {
  title?: string | null;
  subtitle?: string | null;
  kind?: string | null;
}): string {
  return [
    "og-v1",
    input.title ?? "",
    input.subtitle ?? "",
    input.kind ?? "",
  ].join("\0");
}

export function signOgParams(
  input: {
    title?: string | null;
    subtitle?: string | null;
    kind?: string | null;
  },
  options: { secret?: string; vercelEnv?: string } = {},
): string | null {
  const secret = ogSigningSecret(options);
  if (!secret) return null;
  return createHmac("sha256", secret)
    .update(canonicalPayload(input))
    .digest("base64url")
    .slice(0, 32);
}

export function verifyOgSignature(
  input: {
    title?: string | null;
    subtitle?: string | null;
    kind?: string | null;
    sig: string | null;
  },
  options: { secret?: string; vercelEnv?: string } = {},
): boolean {
  const provided = input.sig?.trim() ?? "";
  if (!provided) return false;
  const expected = signOgParams(input, options);
  if (!expected) return false;
  const left = Buffer.from(provided, "utf8");
  const right = Buffer.from(expected, "utf8");
  if (left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}

/**
 * A generated social card. Parameters are signed with a server-side HMAC so
 * arbitrary third parties cannot mint branded cards with unapproved text.
 */
export function ogImageUrl(
  input: OgCardInput,
  options: { secret?: string; vercelEnv?: string; origin?: string } = {},
): string {
  const params = new URLSearchParams({ title: input.title });
  if (input.subtitle) params.set("subtitle", input.subtitle);
  if (input.kind) params.set("kind", input.kind);
  const sig = signOgParams(
    {
      title: input.title,
      subtitle: input.subtitle ?? "",
      kind: input.kind ?? "",
    },
    options,
  );
  if (sig) params.set("sig", sig);
  return `${options.origin ?? siteOrigin}/og?${params.toString()}`;
}

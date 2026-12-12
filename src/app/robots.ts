import type { MetadataRoute } from "next";
import { isPreviewDeployment, siteOrigin } from "@/lib/siteMetadata";

/**
 * AI crawlers are explicitly allowed: answer engines are a distribution
 * channel the community wants, and the content is already public. Private
 * surfaces are closed to everything.
 */
const PRIVATE = [
  "/account",
  "/admin",
  "/api/",
  "/moderation",
  "/notifications",
  "/write",
  "/drafts",
  "/login",
  "/signup",
  "/reset",
  "/verify",
  "/whatsapp-invite.png",
  "/whatsapp-invite.svg",
];

const AI_AGENTS = [
  "GPTBot",
  "OAI-SearchBot",
  "ChatGPT-User",
  "ClaudeBot",
  "Claude-Web",
  "Claude-SearchBot",
  "anthropic-ai",
  "PerplexityBot",
  "Google-Extended",
  "Googlebot",
  "Bingbot",
  "DuckDuckBot",
  "CCBot",
  "Applebot-Extended",
];

export default function robots(): MetadataRoute.Robots {
  if (isPreviewDeployment) {
    return { rules: { userAgent: "*", disallow: "/" } };
  }
  return {
    rules: [
      { userAgent: "*", allow: "/", disallow: PRIVATE },
      ...AI_AGENTS.map((agent) => ({ userAgent: agent, allow: "/", disallow: PRIVATE })),
    ],
    sitemap: siteOrigin + "/sitemap.xml",
    host: siteOrigin,
  };
}

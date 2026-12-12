"use client";

import Image from "next/image";
import { useState } from "react";

import { cn } from "@/lib/utils";

type CoverImageProps = {
  src: string;
  alt: string;
  width: number;
  height: number;
  className?: string;
  fallbackClassName?: string;
  priority?: boolean;
};

const OPTIMIZED_REMOTE_HOSTS = new Set([
  "images.unsplash.com",
  "plus.unsplash.com",
  "preview.redd.it",
  "external-preview.redd.it",
  "i.redd.it",
]);

function safeCoverUrl(raw: string): { url: string; optimize: boolean } | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (/^\/(?!\/)[^\s]+$/.test(trimmed)) {
    return { url: trimmed, optimize: true };
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:") return null;
    return {
      url: parsed.href,
      optimize: OPTIMIZED_REMOTE_HOSTS.has(parsed.hostname.toLowerCase()),
    };
  } catch {
    return null;
  }
}

/**
 * A cover image that never leaves a broken-image icon on the page. Repo-hosted
 * assets and configured image hosts are served through `next/image`; arbitrary
 * author-hosted HTTPS URLs load with `referrerPolicy="no-referrer"` so third-
 * party hosts do not receive the site's referrer.
 */
export function CoverImage({
  src,
  alt,
  width,
  height,
  className,
  fallbackClassName,
  priority = false,
}: CoverImageProps) {
  const [failed, setFailed] = useState(false);
  const safe = safeCoverUrl(src);

  if (failed || !safe) {
    return (
      <div
        aria-hidden="true"
        className={cn(
          "h-full w-full bg-gradient-to-br from-charcoal-800 via-charcoal-900 to-charcoal-950",
          fallbackClassName,
        )}
      />
    );
  }

  if (safe.optimize) {
    return (
      <Image
        src={safe.url}
        alt={alt}
        width={width}
        height={height}
        priority={priority}
        onError={() => setFailed(true)}
        className={className}
      />
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element -- arbitrary author-hosted HTTPS URLs cannot be allowlisted in next.config.ts
    <img
      src={safe.url}
      alt={alt}
      width={width}
      height={height}
      loading={priority ? "eager" : "lazy"}
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}

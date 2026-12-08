"use client";

import { useState } from "react";

import { cn } from "@/lib/utils";

type CoverImageProps = {
  src: string;
  alt?: string;
  width: number;
  height: number;
  className?: string;
  fallbackClassName?: string;
  priority?: boolean;
};

/**
 * A cover image that never leaves a broken-image icon on the page. Covers are
 * author-hosted URLs, so a dead link is always possible; the fallback matches
 * the placeholder already used for posts without a cover.
 */
export function CoverImage({
  src,
  alt = "",
  width,
  height,
  className,
  fallbackClassName,
  priority = false,
}: CoverImageProps) {
  const [failed, setFailed] = useState(false);

  if (failed) {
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

  return (
    // eslint-disable-next-line @next/next/no-img-element -- covers are arbitrary author URLs
    <img
      src={src}
      alt={alt}
      width={width}
      height={height}
      loading={priority ? "eager" : "lazy"}
      decoding="async"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}

"use client";

import { Blobatar } from "@blobatar/react";
import { useState } from "react";

import { cn } from "@/lib/utils";

export type AvatarSize = "xs" | "sm" | "md" | "lg" | "xl" | "2xl";

const SIZES: Record<AvatarSize, { px: number; shell: string; text: string }> = {
  xs: { px: 20, shell: "size-5", text: "text-[9px]" },
  sm: { px: 28, shell: "size-7", text: "text-[11px]" },
  md: { px: 36, shell: "size-9", text: "text-xs" },
  lg: { px: 48, shell: "size-12", text: "text-sm" },
  xl: { px: 72, shell: "size-18", text: "text-lg" },
  "2xl": { px: 112, shell: "size-28", text: "text-2xl" },
};

type AvatarProps = {
  /** Display name, used for the accessible label and as the seed fallback. */
  name: string;
  /** Stable seed. Prefer the handle so a display-name change keeps the face. */
  handle?: string | null;
  /** A remote or local image. When absent (or broken) a blobatar is drawn. */
  src?: string | null;
  size?: AvatarSize;
  /** Draws the story-style gradient ring. */
  ring?: boolean;
  /** Ambient motion. Blobatars move continuously by default like live stories. */
  animate?: "always" | "hover";
  className?: string;
};

function safeAvatarSrc(src: string | null | undefined): string | null {
  const trimmed = src?.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" ? parsed.href : null;
  } catch {
    return null;
  }
}

/**
 * One identity everywhere: a photo when the rider has one, otherwise a
 * deterministic blobatar generated from their handle. The same rider always
 * produces the same face, and adding a photo later does not change the seed.
 */
export function Avatar({
  name,
  handle,
  src,
  size = "md",
  ring = false,
  animate = "always",
  className,
}: AvatarProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const meta = SIZES[size];
  const safeSrc = safeAvatarSrc(src);
  const showImage = Boolean(safeSrc) && failedSrc !== safeSrc;
  const seed = (handle?.trim() || name.trim() || "rider").toLowerCase();

  return (
    <span
      role="img"
      aria-label={`${name}'s avatar`}
      className={cn(
        "relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-muted align-middle",
        meta.shell,
        ring &&
          "bg-[conic-gradient(from_150deg,var(--color-dixie-400),#ff7a45,#c084fc,var(--color-dixie-500))] p-[2px]",
        className,
      )}
    >
      <span
        className={cn(
          "flex size-full items-center justify-center overflow-hidden rounded-full bg-muted",
          ring && "ring-2 ring-background",
        )}
      >
        {safeSrc && showImage ? (
          // Avatars are arbitrary author URLs, so they cannot go through the
          // image optimiser's allowlist.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={safeSrc}
            alt=""
            width={meta.px}
            height={meta.px}
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            onError={() => setFailedSrc(safeSrc)}
            className="size-full object-cover"
          />
        ) : (
          <Blobatar
            name={seed}
            size={meta.px}
            animate={animate}
            className="size-full"
          />
        )}
      </span>
    </span>
  );
}

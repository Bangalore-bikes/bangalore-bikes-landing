"use client";

import { useEffect, useState } from "react";

import { VIEWER_UPDATED } from "@/lib/viewer-events";

export type Viewer = {
  displayName: string;
  handle: string;
  avatarUrl: string | null;
  role: string;
} | null;

/**
 * The signed-in rider for client-rendered surfaces. `undefined` means the
 * request is still in flight; `null` means signed out. Profile edits broadcast
 * `VIEWER_UPDATED`, so the header refreshes without a reload.
 */
export function useViewer(): Viewer | undefined {
  const [viewer, setViewer] = useState<Viewer | undefined>(undefined);

  useEffect(() => {
    let cancelled = false;
    const load = () => {
      fetch("/api/account/me", { cache: "no-store" })
        .then((response) => response.json())
        .then((data) => {
          if (!cancelled) setViewer((data.user as Viewer) ?? null);
        })
        .catch(() => {
          if (!cancelled) setViewer(null);
        });
    };
    load();
    window.addEventListener(VIEWER_UPDATED, load);
    return () => {
      cancelled = true;
      window.removeEventListener(VIEWER_UPDATED, load);
    };
  }, []);

  return viewer;
}

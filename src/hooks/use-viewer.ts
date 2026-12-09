"use client";

import { useAppDispatch, useAppSelector } from "@/store/hooks";
import type { Viewer, ViewerState } from "@/store/viewer-slice";

export type { Viewer, ViewerUser } from "@/store/viewer-slice";

/**
 * The signed-in rider backed by the root Redux store. Because StoreProvider mounts
 * once in RootLayout, route transitions keep the session immediately without
 * refetching or flashing "Sign in" prompts.
 */
export function useViewerState(): ViewerState {
  return useAppSelector((state) => state.viewer);
}

export function useViewer(): Viewer | undefined {
  const { status, user } = useViewerState();
  return status === "ready" ? user : undefined;
}

export { useAppDispatch, useAppSelector };

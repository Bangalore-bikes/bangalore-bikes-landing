/**
 * Browser-side viewer synchronization helpers.
 * - VIEWER_UPDATED refreshes Redux auth + notifications in the active tab.
 * - VIEWER_SYNC_STORAGE_KEY keeps multiple tabs aligned on sign-in, sign-out,
 *   and profile changes via the window `storage` event.
 */
export const VIEWER_UPDATED = "bb:viewer-updated";
export const VIEWER_SYNC_STORAGE_KEY = "bb:viewer-sync";

export function notifyViewerChanged(options?: { local?: boolean }): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(VIEWER_SYNC_STORAGE_KEY, String(Date.now()));
  } catch {
    // Private browsing or disabled storage should not block auth flows.
  }
  if (options?.local !== false) {
    window.dispatchEvent(new Event(VIEWER_UPDATED));
  }
}

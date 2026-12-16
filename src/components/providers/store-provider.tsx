"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { Provider } from "react-redux";

import {
  VIEWER_SYNC_STORAGE_KEY,
  VIEWER_UPDATED,
} from "@/lib/viewer-events";
import { makeStore, type AppStore } from "@/store";
import { fetchNotifications } from "@/store/notifications-slice";
import { ensureViewer, refreshViewer, type Viewer } from "@/store/viewer-slice";

export function StoreProvider({
  children,
  initialViewer,
}: {
  children: ReactNode;
  initialViewer?: Viewer;
}) {
  const storeRef = useRef<AppStore | null>(null);
  if (!storeRef.current) {
    storeRef.current = makeStore(initialViewer);
  }

  useEffect(() => {
    const store = storeRef.current;
    if (!store) return;

    if (initialViewer === undefined) {
      void store.dispatch(ensureViewer());
    }

    const syncSession = () => {
      void store.dispatch(refreshViewer());
      void store.dispatch(fetchNotifications());
    };

    const handleStorage = (event: StorageEvent) => {
      if (event.key === VIEWER_SYNC_STORAGE_KEY) {
        syncSession();
      }
    };

    const handlePageShow = (event: PageTransitionEvent) => {
      if (event.persisted) {
        syncSession();
      }
    };

    window.addEventListener(VIEWER_UPDATED, syncSession);
    window.addEventListener("storage", handleStorage);
    window.addEventListener("pageshow", handlePageShow);
    return () => {
      window.removeEventListener(VIEWER_UPDATED, syncSession);
      window.removeEventListener("storage", handleStorage);
      window.removeEventListener("pageshow", handlePageShow);
    };
  }, [initialViewer]);

  return <Provider store={storeRef.current}>{children}</Provider>;
}

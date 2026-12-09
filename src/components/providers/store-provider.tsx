"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { Provider } from "react-redux";

import { VIEWER_UPDATED } from "@/lib/viewer-events";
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

    const handleUpdated = () => {
      void store.dispatch(refreshViewer());
      void store.dispatch(fetchNotifications());
    };
    window.addEventListener(VIEWER_UPDATED, handleUpdated);
    return () => {
      window.removeEventListener(VIEWER_UPDATED, handleUpdated);
    };
  }, [initialViewer]);

  return <Provider store={storeRef.current}>{children}</Provider>;
}

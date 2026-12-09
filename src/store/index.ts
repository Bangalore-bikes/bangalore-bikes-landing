import { configureStore } from "@reduxjs/toolkit";

import { notificationsReducer } from "@/store/notifications-slice";
import { viewerReducer, type Viewer } from "@/store/viewer-slice";

export function makeStore(initialViewer?: Viewer) {
  return configureStore({
    reducer: {
      viewer: viewerReducer,
      notifications: notificationsReducer,
    },
    ...(initialViewer !== undefined
      ? {
          preloadedState: {
            viewer: {
              status: "ready" as const,
              user: initialViewer,
            },
          },
        }
      : {}),
  });
}

export type AppStore = ReturnType<typeof makeStore>;
export type RootState = ReturnType<AppStore["getState"]>;
export type AppDispatch = AppStore["dispatch"];

import { createAsyncThunk, createSlice, type PayloadAction } from "@reduxjs/toolkit";

import type { NotificationRow } from "@/lib/notifications";
import { clearViewer } from "@/store/viewer-slice";

export type NotificationsState = {
  status: "idle" | "loading" | "ready";
  items: NotificationRow[];
  unreadCount: number;
};

const initialState: NotificationsState = {
  status: "idle",
  items: [],
  unreadCount: 0,
};

type NotificationPayload = {
  notifications?: NotificationRow[];
  unreadCount?: number;
};

export const fetchNotifications = createAsyncThunk<NotificationPayload>(
  "notifications/fetch",
  async () => {
    const response = await fetch("/api/notifications", { cache: "no-store" });
    if (!response.ok) return { notifications: [], unreadCount: 0 };
    return (await response.json()) as NotificationPayload;
  },
);

export const markNotificationsRead = createAsyncThunk<
  NotificationPayload,
  { id?: string; all?: boolean }
>("notifications/markRead", async (payload) => {
  const response = await fetch("/api/notifications", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!response.ok) {
    throw new Error("Could not update notification status");
  }
  return (await response.json()) as NotificationPayload;
});

const notificationsSlice = createSlice({
  name: "notifications",
  initialState,
  reducers: {
    hydrateNotifications(
      state,
      action: PayloadAction<{ items: NotificationRow[]; unreadCount: number }>,
    ) {
      state.items = action.payload.items;
      state.unreadCount = action.payload.unreadCount;
      state.status = "ready";
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(clearViewer, (state) => {
        state.items = [];
        state.unreadCount = 0;
        state.status = "idle";
      })
      .addCase(fetchNotifications.pending, (state) => {
        if (state.status === "idle") state.status = "loading";
      })
      .addCase(fetchNotifications.fulfilled, (state, action) => {
        state.items = action.payload.notifications ?? [];
        state.unreadCount = Number(action.payload.unreadCount ?? 0);
        state.status = "ready";
      })
      .addCase(fetchNotifications.rejected, (state) => {
        state.status = "ready";
      })
      .addCase(markNotificationsRead.fulfilled, (state, action) => {
        state.items = action.payload.notifications ?? [];
        state.unreadCount = Number(action.payload.unreadCount ?? 0);
        state.status = "ready";
      });
  },
});

export const { hydrateNotifications } = notificationsSlice.actions;
export const notificationsReducer = notificationsSlice.reducer;

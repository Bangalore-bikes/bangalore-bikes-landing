import { createAsyncThunk, createSlice, type PayloadAction } from "@reduxjs/toolkit";

export type ViewerUser = {
  id?: string;
  displayName: string;
  handle: string;
  avatarUrl: string | null;
  bikeFlair?: string | null;
  role: string;
};

export type Viewer = ViewerUser | null;

export type ViewerState = {
  status: "idle" | "loading" | "ready";
  user: Viewer;
};

const initialState: ViewerState = {
  status: "idle",
  user: null,
};

// Monotonic epoch prevents an older in-flight /api/account/me read from
// overwriting a newer synchronous login, logout, or profile update.
let viewerEpoch = 0;
let inflightRead: Promise<{ user: Viewer; epoch: number }> | null = null;

async function readMe(forceFresh = false): Promise<{ user: Viewer; epoch: number }> {
  if (inflightRead && !forceFresh) return inflightRead;
  const epochAtStart = viewerEpoch;
  const run = (async () => {
    const response = await fetch("/api/account/me", { cache: "no-store" });
    if (!response.ok) return { user: null as Viewer, epoch: epochAtStart };
    const data = (await response.json()) as { user?: Viewer };
    return { user: data.user ?? null, epoch: epochAtStart };
  })();
  inflightRead = run;
  try {
    return await run;
  } finally {
    if (inflightRead === run) inflightRead = null;
  }
}

/** Bootstraps the viewer once per client session; subsequent route transitions reuse cached state. */
export const ensureViewer = createAsyncThunk<
  { user: Viewer; epoch: number },
  void,
  { state: { viewer: ViewerState } }
>(
  "viewer/ensure",
  async () => readMe(false),
  {
    condition: (_, { getState }) => getState().viewer.status === "idle",
  },
);

/** Forces a fresh session read after sign-in, sign-out, verification, or profile updates. */
export const refreshViewer = createAsyncThunk<{ user: Viewer; epoch: number }>(
  "viewer/refresh",
  async () => {
    viewerEpoch += 1;
    return readMe(true);
  },
);

const viewerSlice = createSlice({
  name: "viewer",
  initialState,
  reducers: {
    setViewer(state, action: PayloadAction<Viewer>) {
      viewerEpoch += 1;
      state.user = action.payload;
      state.status = "ready";
    },
    clearViewer(state) {
      viewerEpoch += 1;
      state.user = null;
      state.status = "ready";
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(ensureViewer.pending, (state) => {
        if (state.status === "idle") state.status = "loading";
      })
      .addCase(ensureViewer.fulfilled, (state, action) => {
        if (action.payload.epoch < viewerEpoch) return;
        state.user = action.payload.user;
        state.status = "ready";
      })
      .addCase(ensureViewer.rejected, (state) => {
        if (state.status !== "ready") {
          state.user = null;
          state.status = "ready";
        }
      })
      .addCase(refreshViewer.fulfilled, (state, action) => {
        if (action.payload.epoch < viewerEpoch) return;
        state.user = action.payload.user;
        state.status = "ready";
      })
      .addCase(refreshViewer.rejected, (state) => {
        if (state.status !== "ready") {
          state.user = null;
          state.status = "ready";
        }
      });
  },
});

export const { setViewer, clearViewer } = viewerSlice.actions;
export const viewerReducer = viewerSlice.reducer;

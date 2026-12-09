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

async function readMe(): Promise<Viewer> {
  const response = await fetch("/api/account/me", { cache: "no-store" });
  if (!response.ok) return null;
  const data = (await response.json()) as { user?: Viewer };
  return data.user ?? null;
}

/** Bootstraps the viewer once per client session; subsequent route transitions reuse cached state. */
export const ensureViewer = createAsyncThunk<
  Viewer,
  void,
  { state: { viewer: ViewerState } }
>(
  "viewer/ensure",
  async () => readMe(),
  {
    condition: (_, { getState }) => getState().viewer.status === "idle",
  },
);

/** Forces a fresh session read after sign-in, sign-out, verification, or profile updates. */
export const refreshViewer = createAsyncThunk<Viewer>(
  "viewer/refresh",
  async () => readMe(),
);

const viewerSlice = createSlice({
  name: "viewer",
  initialState,
  reducers: {
    setViewer(state, action: PayloadAction<Viewer>) {
      state.user = action.payload;
      state.status = "ready";
    },
    clearViewer(state) {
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
        state.user = action.payload;
        state.status = "ready";
      })
      .addCase(ensureViewer.rejected, (state) => {
        state.user = null;
        state.status = "ready";
      })
      .addCase(refreshViewer.fulfilled, (state, action) => {
        state.user = action.payload;
        state.status = "ready";
      })
      .addCase(refreshViewer.rejected, (state) => {
        state.user = null;
        state.status = "ready";
      });
  },
});

export const { setViewer, clearViewer } = viewerSlice.actions;
export const viewerReducer = viewerSlice.reducer;

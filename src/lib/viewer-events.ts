/**
 * The navbar reads the signed-in rider once on mount. After a profile edit we
 * broadcast this event so the avatar and name in the header update without a
 * full reload.
 */
export const VIEWER_UPDATED = "bb:viewer-updated";

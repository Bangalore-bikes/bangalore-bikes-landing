import { revalidatePath } from "next/cache";

import { requireModerator } from "./auth/guards";
import { getServerUser } from "./auth/server";
import { ContentStoreError } from "./content-store";
import { publicPathsFor, type CollectionName } from "./content-config";
import { getPostsClient, hasDatabaseConfig } from "./db";

export type AdminGuard =
  | { ok: true; login: string }
  | { ok: false; status: number; message: string };

export async function requireAdmin(request?: Request): Promise<AdminGuard> {
  if (!hasDatabaseConfig()) {
    return {
      ok: false,
      status: 503,
      message: "Community accounts and content storage are not configured yet.",
    };
  }

  if (request) {
    const mod = await requireModerator(request, getPostsClient());
    if (mod.ok) return { ok: true, login: `@${mod.user.handle}` };
    return { ok: false, status: mod.status, message: mod.message };
  }

  const viewer = await getServerUser();
  if (!viewer) {
    return {
      ok: false,
      status: 401,
      message: "Sign in with a moderator account to manage content.",
    };
  }
  if (viewer.role !== "moderator") {
    return {
      ok: false,
      status: 403,
      message: "This account is not an approved moderator.",
    };
  }
  return { ok: true, login: `@${viewer.handle}` };
}

export function jsonError(status: number, message: string, issues?: string[]) {
  return Response.json(
    issues?.length ? { message, issues } : { message },
    { status, headers: { "Cache-Control": "no-store" } },
  );
}

export function storeErrorResponse(error: unknown) {
  if (error instanceof ContentStoreError) {
    if (error.code === "CONFLICT" || error.code === "SOURCE_CONFLICT") {
      return jsonError(409, error.message);
    }
    return jsonError(400, error.message);
  }
  const message = error instanceof Error ? error.message : String(error);
  if (/no such table|unable to open database/i.test(message)) {
    return jsonError(
      503,
      "The content database is not initialized. Run npm run db:migrate first.",
    );
  }
  if (/TURSO_DATABASE_URL|TURSO_AUTH_TOKEN/.test(message)) {
    return jsonError(
      503,
      "The content database is not configured.",
    );
  }
  console.error("Content admin request failed", error);
  return jsonError(500, "The content operation failed.");
}

export async function readJsonObject(
  request: Request,
): Promise<Record<string, unknown> | null> {
  const length = Number(request.headers.get("content-length") ?? "0");
  if (Number.isFinite(length) && length > 262_144) return null;
  try {
    const value = (await request.json()) as unknown;
    if (!value || typeof value !== "object" || Array.isArray(value)) {
      return null;
    }
    return value as Record<string, unknown>;
  } catch {
    return null;
  }
}

export function revalidateContent(collection: CollectionName, id: string) {
  for (const path of publicPathsFor(collection, id)) {
    revalidatePath(path);
  }
  revalidatePath("/admin");
}

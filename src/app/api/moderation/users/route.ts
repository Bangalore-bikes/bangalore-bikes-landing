import { requireModerator } from "@/lib/auth/guards";
import {
  listUsersForModeration,
  updateUserModeration,
} from "@/lib/auth/repository";
import { getPostsClient, hasDatabaseConfig } from "@/lib/db";
import { errorResponse, jsonError, jsonOk, readJson } from "@/lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ALLOWED_ACTIONS = new Set([
  "trust",
  "reset-trust",
  "disable",
  "enable",
] as const);

export async function GET(request: Request) {
  if (!hasDatabaseConfig()) {
    return jsonError(503, "Community accounts are not configured yet.");
  }
  const client = getPostsClient();
  const guard = await requireModerator(request, client);
  if (!guard.ok) return jsonError(guard.status, guard.message);

  const users = await listUsersForModeration(client);
  return jsonOk({ users });
}

export async function PATCH(request: Request) {
  if (!hasDatabaseConfig()) {
    return jsonError(503, "Community accounts are not configured yet.");
  }
  const client = getPostsClient();
  const guard = await requireModerator(request, client);
  if (!guard.ok) return jsonError(guard.status, guard.message);

  const body = await readJson(request);
  const userId = typeof body?.userId === "string" ? body.userId : "";
  const action = typeof body?.action === "string" ? body.action : "";
  if (!userId || !ALLOWED_ACTIONS.has(action as never)) {
    return jsonError(400, "Provide a valid userId and action");
  }

  try {
    await updateUserModeration(client, {
      targetUserId: userId,
      actorUserId: guard.user.id,
      action: action as "trust" | "reset-trust" | "disable" | "enable",
    });
    const users = await listUsersForModeration(client);
    return jsonOk({ users });
  } catch (error) {
    return errorResponse(error);
  }
}

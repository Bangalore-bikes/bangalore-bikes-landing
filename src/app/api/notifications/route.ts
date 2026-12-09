import { requireUser, resolveUser } from "@/lib/auth/guards";
import { getPostsClient, hasDatabaseConfig } from "@/lib/db";
import { errorResponse, jsonError, jsonOk, readJson } from "@/lib/http";
import {
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from "@/lib/notifications";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  if (!hasDatabaseConfig()) {
    return jsonOk({ notifications: [], unreadCount: 0, signedIn: false });
  }
  const client = getPostsClient();
  const viewer = await resolveUser(request, client);
  if (!viewer) {
    return jsonOk({ notifications: [], unreadCount: 0, signedIn: false });
  }
  try {
    const data = await listNotifications(client, viewer.id);
    return jsonOk({ ...data, signedIn: true });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function PATCH(request: Request) {
  if (!hasDatabaseConfig()) {
    return jsonError(503, "Notifications are not configured yet.");
  }
  const client = getPostsClient();
  const guard = await requireUser(request, client);
  if (!guard.ok) return jsonError(guard.status, guard.message);

  const body = await readJson(request);
  try {
    if (body?.all === true) {
      await markAllNotificationsRead(client, guard.user.id);
    } else if (typeof body?.id === "string" && body.id.trim()) {
      await markNotificationRead(client, {
        id: body.id.trim(),
        userId: guard.user.id,
      });
    } else {
      return jsonError(400, "Pass id or all: true");
    }
    const data = await listNotifications(client, guard.user.id);
    return jsonOk(data);
  } catch (error) {
    return errorResponse(error);
  }
}

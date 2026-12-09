import { requireModerator } from "@/lib/auth/guards";
import {
  listUsersForModeration,
  updateUserModeration,
  type UserModerationAction,
} from "@/lib/auth/repository";
import { getPostsClient, hasDatabaseConfig } from "@/lib/db";
import { errorResponse, jsonError, jsonOk, readJson } from "@/lib/http";
import { notifyUser } from "@/lib/notifications";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ALLOWED_ACTIONS = new Set<UserModerationAction>([
  "trust",
  "reset-trust",
  "make-moderator",
  "remove-moderator",
  "disable",
  "enable",
]);

function ownerEmails(): string[] {
  return (process.env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean);
}

export async function GET(request: Request) {
  if (!hasDatabaseConfig()) {
    return jsonError(503, "Community accounts are not configured yet.");
  }
  const client = getPostsClient();
  const guard = await requireModerator(request, client);
  if (!guard.ok) return jsonError(guard.status, guard.message);

  const users = await listUsersForModeration(client, ownerEmails());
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
  if (!userId || !ALLOWED_ACTIONS.has(action as UserModerationAction)) {
    return jsonError(400, "Provide a valid userId and action");
  }

  try {
    const owners = ownerEmails();
    const typedAction = action as UserModerationAction;
    await updateUserModeration(client, {
      targetUserId: userId,
      actorUserId: guard.user.id,
      action: typedAction,
      ownerEmails: owners,
    });

    if (typedAction === "make-moderator") {
      await notifyUser(client, {
        userId,
        kind: "role",
        title: "You were added as a Bangalore Bikes moderator",
        body: "You now have access to the moderation console and content admin.",
        href: "/moderation",
      }).catch(() => undefined);
    } else if (typedAction === "trust") {
      await notifyUser(client, {
        userId,
        kind: "role",
        title: "Auto-publish enabled on your account",
        body: "Your posts and workshop suggestions now go live right away.",
        href: "/write",
      }).catch(() => undefined);
    } else if (typedAction === "remove-moderator") {
      await notifyUser(client, {
        userId,
        kind: "role",
        title: "Your account role changed back to rider",
        body: "You can continue writing posts, rides, and workshop reviews.",
        href: "/account/profile",
      }).catch(() => undefined);
    }

    const users = await listUsersForModeration(client, owners);
    return jsonOk({ users });
  } catch (error) {
    return errorResponse(error);
  }
}

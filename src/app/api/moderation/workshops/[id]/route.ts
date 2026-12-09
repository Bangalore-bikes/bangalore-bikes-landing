import { revalidatePath } from "next/cache";

import { requireModerator } from "@/lib/auth/guards";
import { getPostsClient, hasDatabaseConfig } from "@/lib/db";
import { errorResponse, jsonError, jsonOk, readJson } from "@/lib/http";
import { notifyUser } from "@/lib/notifications";
import { moderateWorkshop } from "@/lib/workshops/submissions";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

export async function POST(request: Request, context: Context) {
  if (!hasDatabaseConfig()) {
    return jsonError(503, "Moderation is not configured yet.");
  }
  const client = getPostsClient();
  const guard = await requireModerator(request, client);
  if (!guard.ok) return jsonError(guard.status, guard.message);

  const body = await readJson(request);
  const action = body?.action;
  if (action !== "approve" && action !== "reject") {
    return jsonError(400, "Choose approve or reject");
  }

  const { id } = await context.params;
  try {
    const decision = await moderateWorkshop(client, {
      id,
      action,
      note: typeof body?.note === "string" ? body.note : null,
    });
    await notifyUser(client, {
      userId: decision.authorId,
      kind: "workshop",
      title:
        decision.status === "published"
          ? `Workshop "${decision.name}" is now listed`
          : `Workshop "${decision.name}" was not approved`,
      href: "/maintenance/garages",
    }).catch(() => undefined);
    revalidatePath("/maintenance/garages");
    revalidatePath("/moderation");
    return jsonOk({ ok: true });
  } catch (error) {
    return errorResponse(error);
  }
}

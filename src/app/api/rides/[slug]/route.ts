import { revalidatePath } from "next/cache";

import { requireUser } from "@/lib/auth/guards";
import { getPostsClient, hasDatabaseConfig } from "@/lib/db";
import { errorResponse, jsonError, jsonOk, readJson } from "@/lib/http";
import {
  cancelCommunityRide,
  CommunityRideError,
  deleteCommunityRide,
} from "@/lib/rides/community";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ slug: string }> };

function rideErrorResponse(error: unknown) {
  if (error instanceof CommunityRideError) {
    const status =
      error.code === "NOT_FOUND" ? 404 : error.code === "FORBIDDEN" ? 403 : 400;
    return jsonError(status, error.message);
  }
  return errorResponse(error);
}

export async function PATCH(request: Request, context: Context) {
  if (!hasDatabaseConfig()) {
    return jsonError(503, "Community rides are not configured yet.");
  }
  const client = getPostsClient();
  const guard = await requireUser(request, client);
  if (!guard.ok) return jsonError(guard.status, guard.message);

  const body = await readJson(request);
  const { slug } = await context.params;
  if (!body || typeof body.reason !== "string") {
    return jsonError(400, "Include a cancellation reason");
  }

  try {
    await cancelCommunityRide(client, {
      slug,
      user: guard.user,
      reason: body.reason,
    });
    revalidatePath("/rides");
    revalidatePath(`/rides/${slug}`);
    revalidatePath("/");
    return jsonOk({ cancelled: true });
  } catch (error) {
    return rideErrorResponse(error);
  }
}

export async function DELETE(request: Request, context: Context) {
  if (!hasDatabaseConfig()) {
    return jsonError(503, "Community rides are not configured yet.");
  }
  const client = getPostsClient();
  const guard = await requireUser(request, client);
  if (!guard.ok) return jsonError(guard.status, guard.message);

  const { slug } = await context.params;
  try {
    await deleteCommunityRide(client, { slug, user: guard.user });
    revalidatePath("/rides");
    revalidatePath(`/rides/${slug}`);
    revalidatePath("/");
    return jsonOk({ deleted: true });
  } catch (error) {
    return rideErrorResponse(error);
  }
}

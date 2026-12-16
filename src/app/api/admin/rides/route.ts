import { revalidatePath } from "next/cache";

import { jsonError, readJsonObject, requireAdmin } from "@/lib/admin-api";
import { requireModerator } from "@/lib/auth/guards";
import { getPostsClient } from "@/lib/db";
import {
  cancelCommunityRide,
  CommunityRideError,
  deleteCommunityRide,
  listCommunityRidesWithCounts,
  reopenCommunityRide,
} from "@/lib/rides/community";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function revalidateRides(slug?: string) {
  revalidatePath("/");
  revalidatePath("/rides");
  revalidatePath("/sitemap.xml");
  revalidatePath("/admin");
  if (slug) revalidatePath(`/rides/${slug}`);
}

export async function GET(request: Request) {
  const guard = await requireAdmin(request);
  if (!guard.ok) return jsonError(guard.status, guard.message);

  const rides = await listCommunityRidesWithCounts(getPostsClient());
  return Response.json({ rides }, { headers: { "Cache-Control": "no-store" } });
}

export async function PATCH(request: Request) {
  const client = getPostsClient();
  const guard = await requireModerator(request, client);
  if (!guard.ok) return jsonError(guard.status, guard.message);

  const body = await readJsonObject(request);
  const slug = typeof body?.slug === "string" ? body.slug.trim() : "";
  const action = typeof body?.action === "string" ? body.action : "";
  const reason = typeof body?.reason === "string" ? body.reason : "";
  if (!slug || (action !== "cancel" && action !== "reopen")) {
    return jsonError(400, "Provide ride slug and action (cancel or reopen)");
  }

  try {
    if (action === "cancel") {
      await cancelCommunityRide(client, {
        slug,
        user: { id: guard.user.id, role: guard.user.role },
        reason,
      });
    } else {
      const ok = await reopenCommunityRide(client, slug);
      if (!ok) return jsonError(404, "Community ride not found");
    }
    revalidateRides(slug);
    return Response.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof CommunityRideError) {
      return jsonError(error.code === "NOT_FOUND" ? 404 : 400, error.message);
    }
    return jsonError(500, "Could not update community ride");
  }
}

export async function DELETE(request: Request) {
  const client = getPostsClient();
  const guard = await requireModerator(request, client);
  if (!guard.ok) return jsonError(guard.status, guard.message);

  const slug = new URL(request.url).searchParams.get("slug")?.trim();
  if (!slug) return jsonError(400, "Ride slug is required");

  try {
    await deleteCommunityRide(client, {
      slug,
      user: { id: guard.user.id, role: guard.user.role },
    });
    revalidateRides(slug);
    return Response.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof CommunityRideError) {
      return jsonError(error.code === "NOT_FOUND" ? 404 : 400, error.message);
    }
    return jsonError(500, "Could not delete community ride");
  }
}

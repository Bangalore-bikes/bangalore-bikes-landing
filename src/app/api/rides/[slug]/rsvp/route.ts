import { revalidatePath } from "next/cache";

import { requireUser, resolveUser } from "@/lib/auth/guards";
import { getPostsClient, hasDatabaseConfig } from "@/lib/db";
import { errorResponse, jsonError, jsonOk, readJson } from "@/lib/http";
import { notifyUser } from "@/lib/notifications";
import {
  listRideRsvps,
  removeRideRsvp,
  rideRsvpInputSchema,
  upsertRideRsvp,
} from "@/lib/rides/community";
import { findMergedRideBySlug } from "@/lib/rides/merged";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ slug: string }> };

export async function GET(request: Request, context: Context) {
  const { slug } = await context.params;
  const ride = await findMergedRideBySlug(slug);
  if (!ride) return jsonError(404, "Ride not found");
  if (!hasDatabaseConfig()) {
    return jsonOk({ rsvps: [], viewer: null, enabled: false });
  }
  const client = getPostsClient();
  const [rsvps, viewer] = await Promise.all([
    listRideRsvps(client, slug),
    resolveUser(request, client),
  ]);
  return jsonOk({
    rsvps,
    enabled: true,
    viewer: viewer
      ? { id: viewer.id, bikeFlair: viewer.bikeFlair, role: viewer.role }
      : null,
  });
}

export async function POST(request: Request, context: Context) {
  const { slug } = await context.params;
  const ride = await findMergedRideBySlug(slug);
  if (!ride) return jsonError(404, "Ride not found");
  if (ride.status === "cancelled") {
    return jsonError(400, "Cannot RSVP to a cancelled ride");
  }
  if (!hasDatabaseConfig()) {
    return jsonError(503, "Ride RSVPs are not configured yet.");
  }

  const client = getPostsClient();
  const guard = await requireUser(request, client);
  if (!guard.ok) return jsonError(guard.status, guard.message);

  const body = await readJson(request);
  if (!body) return jsonError(400, "Send a JSON object");
  const parsed = rideRsvpInputSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(400, parsed.error.issues[0]?.message ?? "Check RSVP fields");
  }

  try {
    await upsertRideRsvp(client, {
      rideSlug: slug,
      userId: guard.user.id,
      rsvp: parsed.data,
    });
    if (
      parsed.data.status === "going" &&
      ride.authorId &&
      ride.authorId !== guard.user.id
    ) {
      await notifyUser(client, {
        userId: ride.authorId,
        kind: "rsvp",
        title: `${guard.user.displayName} is joining "${ride.title}"`,
        body: parsed.data.bike ? `Riding ${parsed.data.bike}` : null,
        href: `/rides/${ride.slug}`,
      }).catch(() => undefined);
    }
    revalidatePath(`/rides/${slug}`);
    const rsvps = await listRideRsvps(client, slug);
    return jsonOk({ rsvps });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function DELETE(request: Request, context: Context) {
  const { slug } = await context.params;
  if (!hasDatabaseConfig()) {
    return jsonError(503, "Ride RSVPs are not configured yet.");
  }
  const client = getPostsClient();
  const guard = await requireUser(request, client);
  if (!guard.ok) return jsonError(guard.status, guard.message);

  try {
    await removeRideRsvp(client, { rideSlug: slug, userId: guard.user.id });
    revalidatePath(`/rides/${slug}`);
    const rsvps = await listRideRsvps(client, slug);
    return jsonOk({ rsvps });
  } catch (error) {
    return errorResponse(error);
  }
}

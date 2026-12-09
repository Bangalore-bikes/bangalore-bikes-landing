import { revalidatePath } from "next/cache";

import { requireUser } from "@/lib/auth/guards";
import { getPostsClient, hasDatabaseConfig } from "@/lib/db";
import { errorResponse, jsonError, jsonOk, readJson } from "@/lib/http";
import { resolveCoverImageField } from "@/lib/posts/cover-image";
import { createRateLimiter } from "@/lib/rate-limit";
import {
  communityRideInputSchema,
  createCommunityRide,
} from "@/lib/rides/community";
import { getMergedRides } from "@/lib/rides/merged";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const rides = await getMergedRides();
  return jsonOk({ rides });
}

export async function POST(request: Request) {
  if (!hasDatabaseConfig()) {
    return jsonError(503, "Community ride posting is not configured yet.");
  }
  const client = getPostsClient();
  const guard = await requireUser(request, client);
  if (!guard.ok) return jsonError(guard.status, guard.message);

  const limit = await createRateLimiter(client).hit(
    `ride:create:${guard.user.id}`,
    5,
    3600,
  );
  if (!limit.allowed) {
    return jsonError(429, "You have posted several rides recently. Try again later.");
  }

  const body = await readJson(request);
  if (!body) return jsonError(400, "Send a JSON object");

  const resolved = await resolveCoverImageField(body, { field: "imageUrl" });
  const parsed = communityRideInputSchema.safeParse(resolved.body);
  if (!parsed.success) {
    return jsonError(400, parsed.error.issues[0]?.message ?? "Check the highlighted fields");
  }

  try {
    const ride = await createCommunityRide(client, {
      authorId: guard.user.id,
      ride: parsed.data,
    });
    revalidatePath("/rides");
    revalidatePath(`/rides/${ride.slug}`);
    revalidatePath("/");
    return jsonOk({ ride }, 201);
  } catch (error) {
    return errorResponse(error);
  }
}

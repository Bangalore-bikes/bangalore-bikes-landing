import { revalidatePath } from "next/cache";

import {
  normalizeProfileInput,
  profileInputSchema,
} from "@/lib/auth/profile";
import { updateUserProfile } from "@/lib/auth/repository";
import { requireUser } from "@/lib/auth/guards";
import { getPostsClient, hasDatabaseConfig } from "@/lib/db";
import { errorResponse, jsonError, jsonOk, readJson } from "@/lib/http";
import { resolveCoverImageField } from "@/lib/posts/cover-image";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Updates the signed-in rider's public profile. */
export async function PATCH(request: Request) {
  if (!hasDatabaseConfig()) {
    return jsonError(503, "Community accounts are not configured yet.");
  }
  const client = getPostsClient();
  const guard = await requireUser(request, client);
  if (!guard.ok) return jsonError(guard.status, guard.message);

  const body = await readJson(request);
  if (!body) return jsonError(400, "Send a JSON object");

  let normalizedBody = body;
  if (typeof body.avatarUrl === "string" && body.avatarUrl.trim()) {
    normalizedBody = (await resolveCoverImageField(normalizedBody, { field: "avatarUrl" })).body;
  }
  if (typeof body.bikeImageUrl === "string" && body.bikeImageUrl.trim()) {
    normalizedBody = (await resolveCoverImageField(normalizedBody, { field: "bikeImageUrl" })).body;
  }
  const parsed = profileInputSchema.safeParse(normalizedBody);
  if (!parsed.success) {
    return jsonError(400, "Check the highlighted fields", {
      issues: parsed.error.issues.map(
        (issue) => `${issue.path.join(".") || "profile"}: ${issue.message}`,
      ),
    });
  }

  try {
    const user = await updateUserProfile(
      client,
      guard.user.id,
      normalizeProfileInput(parsed.data),
    );
    revalidatePath(`/writers/${user.handle}`);
    return jsonOk({
      user: {
        handle: user.handle,
        displayName: user.displayName,
        bio: user.bio,
        bikeFlair: user.bikeFlair,
        ridingArea: user.ridingArea,
        avatarUrl: user.avatarUrl,
        bikeImageUrl: user.bikeImageUrl,
      },
    });
  } catch (error) {
    return errorResponse(error);
  }
}

import { revalidatePath } from "next/cache";

import { WORKSHOPS } from "@/data/workshops";
import { requireUser } from "@/lib/auth/guards";
import { getPostsClient, hasDatabaseConfig } from "@/lib/db";
import { errorResponse, jsonError, jsonOk, readJson } from "@/lib/http";
import { notifyModerators } from "@/lib/notifications";
import { resolveCoverImageField } from "@/lib/posts/cover-image";
import { createRateLimiter } from "@/lib/rate-limit";
import { submitUrls } from "@/lib/seo/indexnow";
import { listWorkshopsForAdmin } from "@/lib/workshops/directory";
import {
  submitWorkshop,
  workshopSubmissionSchema,
} from "@/lib/workshops/submissions";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  if (!hasDatabaseConfig()) {
    return jsonError(503, "Workshop submissions are not configured yet.");
  }
  const client = getPostsClient();
  const guard = await requireUser(request, client);
  if (!guard.ok) return jsonError(guard.status, guard.message);

  const limit = await createRateLimiter(client).hit(
    `workshop:submit:${guard.user.id}`,
    4,
    3600,
  );
  if (!limit.allowed) {
    return jsonError(429, "You have submitted several workshops recently. Wait a bit.");
  }

  const body = await readJson(request);
  if (!body) return jsonError(400, "Send a JSON object");

  const resolved = await resolveCoverImageField(body, { field: "imageUrl" });
  const parsed = workshopSubmissionSchema.safeParse(resolved.body);
  if (!parsed.success) {
    return jsonError(
      400,
      parsed.error.issues[0]?.message ?? "Check your workshop details",
    );
  }

  try {
    const existing = await listWorkshopsForAdmin(client).catch(() => WORKSHOPS);
    const autoPublish =
      guard.user.role === "moderator" || guard.user.trustLevel >= 1;
    const result = await submitWorkshop(client, {
      authorId: guard.user.id,
      autoPublish,
      workshop: parsed.data,
      reservedSlugs: existing.map((item) => item.slug),
    });
    if (result.status === "published") {
      revalidatePath("/maintenance/garages");
      revalidatePath(`/maintenance/garages/${result.slug}`);
      revalidatePath("/sitemap.xml");
      const origin =
        process.env.NEXT_PUBLIC_SITE_URL?.trim() || new URL(request.url).origin;
      await submitUrls([
        `${origin}/maintenance/garages`,
        `${origin}/maintenance/garages/${result.slug}`,
      ]);
    } else {
      revalidatePath("/moderation");
      await notifyModerators(client, {
        kind: "workshop",
        title: `Workshop suggestion: ${parsed.data.name}`,
        body: `Submitted by @${guard.user.handle} (${parsed.data.area})`,
        href: "/moderation",
        excludeUserId: guard.user.id,
      }).catch(() => undefined);
    }
    return jsonOk(result, 201);
  } catch (error) {
    return errorResponse(error);
  }
}

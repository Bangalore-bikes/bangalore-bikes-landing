import { revalidatePath } from "next/cache";

import { workshopBySlug } from "@/data/workshops";
import { requireUser, resolveUser } from "@/lib/auth/guards";
import { getPostsClient, hasDatabaseConfig } from "@/lib/db";
import { errorResponse, jsonError, jsonOk, readJson } from "@/lib/http";
import { resolveCoverImageField } from "@/lib/posts/cover-image";
import { createRateLimiter } from "@/lib/rate-limit";
import {
  addWorkshopReview,
  deleteWorkshopReview,
  listWorkshopReviews,
  WorkshopReviewError,
  workshopReviewInputSchema,
} from "@/lib/workshops/reviews";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ slug: string }> };

function reviewErrorResponse(error: unknown) {
  if (error instanceof WorkshopReviewError) {
    const status =
      error.code === "NOT_FOUND" ? 404 : error.code === "FORBIDDEN" ? 403 : 400;
    return jsonError(status, error.message);
  }
  return errorResponse(error);
}

async function workshopExists(slug: string): Promise<boolean> {
  if (workshopBySlug(slug)) return true;
  if (!hasDatabaseConfig()) return false;
  const row = await getPostsClient().execute({
    sql: "SELECT id FROM submitted_workshops WHERE slug = ? AND status = 'published'",
    args: [slug],
  });
  return row.rows.length > 0;
}

export async function GET(request: Request, context: Context) {
  const { slug } = await context.params;
  if (!(await workshopExists(slug))) return jsonError(404, "Workshop not found");
  if (!hasDatabaseConfig()) {
    return jsonOk({ reviews: [], viewer: null, enabled: false });
  }
  const client = getPostsClient();
  const [reviews, viewer] = await Promise.all([
    listWorkshopReviews(client, slug),
    resolveUser(request, client),
  ]);
  return jsonOk({
    reviews,
    enabled: true,
    viewer: viewer ? { id: viewer.id, role: viewer.role } : null,
  });
}

export async function POST(request: Request, context: Context) {
  const { slug } = await context.params;
  if (!(await workshopExists(slug))) return jsonError(404, "Workshop not found");
  if (!hasDatabaseConfig()) {
    return jsonError(503, "Community reviews are not configured yet.");
  }

  const client = getPostsClient();
  const guard = await requireUser(request, client);
  if (!guard.ok) return jsonError(guard.status, guard.message);

  const limit = await createRateLimiter(client).hit(
    `workshop-review:${guard.user.id}`,
    6,
    3600,
  );
  if (!limit.allowed) {
    return jsonError(429, "You have posted several reviews recently. Wait a bit.");
  }

  const body = await readJson(request);
  if (!body) return jsonError(400, "Send a JSON object");

  const resolved = await resolveCoverImageField(body, { field: "imageUrl" });
  const parsed = workshopReviewInputSchema.safeParse(resolved.body);
  if (!parsed.success) {
    return jsonError(400, parsed.error.issues[0]?.message ?? "Check your review fields");
  }

  try {
    await addWorkshopReview(client, {
      workshopSlug: slug,
      authorId: guard.user.id,
      review: parsed.data,
    });
    revalidatePath("/maintenance/garages");
    const reviews = await listWorkshopReviews(client, slug);
    return jsonOk({ reviews }, 201);
  } catch (error) {
    return reviewErrorResponse(error);
  }
}

export async function DELETE(request: Request, context: Context) {
  const { slug } = await context.params;
  if (!(await workshopExists(slug))) return jsonError(404, "Workshop not found");
  if (!hasDatabaseConfig()) {
    return jsonError(503, "Community reviews are not configured yet.");
  }

  const client = getPostsClient();
  const guard = await requireUser(request, client);
  if (!guard.ok) return jsonError(guard.status, guard.message);

  const reviewId = new URL(request.url).searchParams.get("reviewId");
  if (!reviewId) return jsonError(400, "reviewId is required");

  try {
    await deleteWorkshopReview(client, { reviewId, user: guard.user });
    revalidatePath("/maintenance/garages");
    const reviews = await listWorkshopReviews(client, slug);
    return jsonOk({ reviews });
  } catch (error) {
    return reviewErrorResponse(error);
  }
}

import { revalidatePath } from "next/cache";

import { jsonError, readJsonObject, requireAdmin } from "@/lib/admin-api";
import { getPostsClient } from "@/lib/db";
import { resolveCoverImageField } from "@/lib/posts/cover-image";
import { submitUrls } from "@/lib/seo/indexnow";
import {
  deleteWorkshopRecord,
  listWorkshopsForAdmin,
  upsertWorkshopRecord,
  workshopAdminSchema,
} from "@/lib/workshops/directory";
import { listPendingWorkshops } from "@/lib/workshops/submissions";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function revalidateWorkshops(slug?: string) {
  revalidatePath("/");
  revalidatePath("/maintenance");
  revalidatePath("/maintenance/garages");
  if (slug) revalidatePath(`/maintenance/garages/${slug}`);
  revalidatePath("/sitemap.xml");
  revalidatePath("/llms.txt");
  revalidatePath("/llms-full.txt");
  revalidatePath("/admin");
  revalidatePath("/moderation");
}

export async function GET(request: Request) {
  const guard = await requireAdmin(request);
  if (!guard.ok) return jsonError(guard.status, guard.message);

  const client = getPostsClient();
  const [workshops, pending] = await Promise.all([
    listWorkshopsForAdmin(client),
    listPendingWorkshops(client),
  ]);
  return Response.json(
    { workshops, pending },
    { headers: { "Cache-Control": "no-store" } },
  );
}

async function save(request: Request) {
  const guard = await requireAdmin(request);
  if (!guard.ok) return jsonError(guard.status, guard.message);

  const body = await readJsonObject(request);
  if (!body) return jsonError(400, "Send a JSON workshop object");

  const resolved = await resolveCoverImageField(body, { field: "imageUrl" });
  const parsed = workshopAdminSchema.safeParse(resolved.body);
  if (!parsed.success) {
    return jsonError(
      400,
      parsed.error.issues[0]?.message ?? "Check the workshop fields",
      parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`),
    );
  }

  const client = getPostsClient();
  const workshop = await upsertWorkshopRecord(client, parsed.data);
  revalidateWorkshops(workshop.slug);
  if (workshop.published) {
    const origin =
      process.env.NEXT_PUBLIC_SITE_URL?.trim() || new URL(request.url).origin;
    await submitUrls([
      `${origin}/maintenance/garages`,
      `${origin}/maintenance/garages/${workshop.slug}`,
    ]);
  }
  return Response.json(
    { workshop },
    { headers: { "Cache-Control": "no-store" } },
  );
}

export const POST = save;
export const PATCH = save;

export async function DELETE(request: Request) {
  const guard = await requireAdmin(request);
  if (!guard.ok) return jsonError(guard.status, guard.message);

  const slug = new URL(request.url).searchParams.get("slug")?.trim();
  if (!slug) return jsonError(400, "Workshop slug is required");

  const client = getPostsClient();
  const removed = await deleteWorkshopRecord(client, slug);
  if (!removed) return jsonError(404, "Workshop not found");
  revalidateWorkshops(slug);
  return Response.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
}

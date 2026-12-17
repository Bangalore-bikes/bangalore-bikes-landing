import { revalidatePath } from "next/cache";
import { z } from "zod";

import { jsonError, readJsonObject, requireAdmin } from "@/lib/admin-api";
import { getPostsClient } from "@/lib/db";
import { migrateDestinations } from "@/lib/destinations/migrate";
import {
  countDestinations,
  deleteDestinationRecord,
  listDestinationKinds,
  listDestinations,
  upsertDestinationRecord,
} from "@/lib/destinations/repository";
import { resolveCoverImageField } from "@/lib/posts/cover-image";
import { submitUrls } from "@/lib/seo/indexnow";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const PAGE_SIZE = 25;

const destinationPayloadSchema = z
  .object({
    id: z
      .string()
      .trim()
      .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use lowercase letters, numbers and hyphens")
      .min(2)
      .max(100),
    name: z.string().trim().min(2).max(120),
    kind: z.string().trim().min(2).max(60),
    address: z.string().trim().max(300).default(""),
    latitude: z.coerce.number().min(-90).max(90),
    longitude: z.coerce.number().min(-180).max(180),
    distanceKm: z.coerce.number().int().min(1).max(3000),
    description: z.string().trim().max(8000).nullable().optional(),
    category: z.string().trim().max(80).nullable().optional(),
    tags: z.array(z.string().trim().min(1).max(40)).max(12).default([]),
    archivePath: z.string().trim().max(200).nullable().optional(),
    imageUrl: z.string().trim().url().max(2048).nullable().optional(),
    published: z.boolean().default(false),
  })
  .strict();

function revalidateDestinationRoutes(id?: string) {
  revalidatePath("/");
  revalidatePath("/destinations");
  revalidatePath("/sitemap.xml");
  revalidatePath("/admin");
  if (id) revalidatePath(`/destinations/${id}`);
}

export async function GET(request: Request) {
  const guard = await requireAdmin(request);
  if (!guard.ok) return jsonError(guard.status, guard.message);

  const url = new URL(request.url);
  const query = (url.searchParams.get("q") ?? "").trim().slice(0, 120);
  const filter = url.searchParams.get("filter") ?? "all";
  const page = Math.max(1, Number.parseInt(url.searchParams.get("page") ?? "1", 10) || 1);
  const published =
    filter === "published" ? true : filter === "pin" ? false : undefined;

  const client = getPostsClient();
  await migrateDestinations(client).catch(() => undefined);

  const [total, kinds, places] = await Promise.all([
    countDestinations(client, { query, published }),
    listDestinationKinds(client),
    listDestinations(client, {
      query,
      published,
      limit: PAGE_SIZE,
      offset: (page - 1) * PAGE_SIZE,
    }),
  ]);

  return Response.json(
    { places, total, kinds, page, pageSize: PAGE_SIZE },
    { headers: { "Cache-Control": "no-store" } },
  );
}

async function save(request: Request) {
  const guard = await requireAdmin(request);
  if (!guard.ok) return jsonError(guard.status, guard.message);

  const rawBody = await readJsonObject(request);
  if (!rawBody) return jsonError(400, "Send a JSON destination object");
  const resolved = await resolveCoverImageField(rawBody, { field: "imageUrl" });
  const body = resolved.body;

  const parsed = destinationPayloadSchema.safeParse({
    ...body,
    description:
      typeof body.description === "string" && body.description.trim()
        ? body.description.trim()
        : null,
    category:
      typeof body.category === "string" && body.category.trim()
        ? body.category.trim()
        : null,
    archivePath:
      typeof body.archivePath === "string" && body.archivePath.trim()
        ? body.archivePath.trim()
        : null,
    imageUrl:
      typeof body.imageUrl === "string" && body.imageUrl.trim()
        ? body.imageUrl.trim()
        : null,
  });
  if (!parsed.success) {
    return jsonError(
      400,
      parsed.error.issues[0]?.message ?? "Check the destination fields",
      parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`),
    );
  }

  const client = getPostsClient();
  await migrateDestinations(client).catch(() => undefined);
  const saved = await upsertDestinationRecord(client, {
    id: parsed.data.id,
    name: parsed.data.name,
    kind: parsed.data.kind,
    address: parsed.data.address,
    latitude: parsed.data.latitude,
    longitude: parsed.data.longitude,
    distanceKm: parsed.data.distanceKm,
    description: parsed.data.description ?? null,
    category: parsed.data.category ?? null,
    tags: parsed.data.tags,
    archivePath: parsed.data.archivePath ?? null,
    imageUrl: parsed.data.imageUrl ?? null,
    published: parsed.data.published,
  });

  revalidateDestinationRoutes(saved.id);
  if (saved.published) {
    const origin =
      process.env.NEXT_PUBLIC_SITE_URL?.trim() || new URL(request.url).origin;
    await submitUrls([`${origin}/destinations/${saved.id}`, `${origin}/destinations`]);
  }
  return Response.json({ place: saved }, { headers: { "Cache-Control": "no-store" } });
}

export const POST = save;
export const PATCH = save;

export async function DELETE(request: Request) {
  const guard = await requireAdmin(request);
  if (!guard.ok) return jsonError(guard.status, guard.message);

  const url = new URL(request.url);
  const id = url.searchParams.get("id")?.trim();
  if (!id) return jsonError(400, "Destination id is required");

  const client = getPostsClient();
  const removed = await deleteDestinationRecord(client, id);
  if (!removed) return jsonError(404, "Destination not found");

  revalidateDestinationRoutes(id);
  return Response.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
}

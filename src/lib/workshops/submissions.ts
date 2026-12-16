import { randomUUID } from "node:crypto";
import { z } from "zod";

import type { BengaluruArea, WorkshopEntry } from "../../data/workshops.ts";
import type { SqlClient, SqlResult } from "../content-store.ts";
import { slugify, uniqueSlug } from "../posts/slugs.ts";

export const BENGALURU_AREAS: readonly BengaluruArea[] = [
  "South / JP Nagar & Jayanagar",
  "South-East / HSR & Koramangala",
  "East / Whitefield",
];

function isSafeHttpsUrl(value: string): boolean {
  if (!value) return true;
  if (
    [...value].some((char) => char.charCodeAt(0) <= 32 || char.charCodeAt(0) === 127)
  ) {
    return false;
  }
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password;
  } catch {
    return false;
  }
}

export const workshopSubmissionSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(3, "Use at least 3 characters for the workshop name")
      .max(80),
    area: z.enum([
      "South / JP Nagar & Jayanagar",
      "South-East / HSR & Koramangala",
      "East / Whitefield",
    ]),
    specialities: z
      .array(z.string().trim().min(2).max(32))
      .min(1, "Add at least one speciality")
      .max(4, "Keep up to 4 specialities"),
    summary: z
      .string()
      .trim()
      .min(25, "Describe what work was done in 25+ characters")
      .max(600),
    mapUrl: z
      .string()
      .trim()
      .max(2048)
      .refine(isSafeHttpsUrl, "Use an https Google Maps link")
      .optional(),
    imageUrl: z
      .string()
      .trim()
      .max(2048)
      .refine(isSafeHttpsUrl, "Use an https image link")
      .optional(),
  })
  .strict();

export type WorkshopSubmissionInput = z.infer<typeof workshopSubmissionSchema>;

export type SubmittedWorkshopRow = {
  id: string;
  slug: string;
  name: string;
  area: BengaluruArea;
  specialities: string[];
  summary: string;
  mapUrl: string | null;
  imageUrl: string | null;
  status: "pending" | "published" | "rejected";
  createdAt: string;
  author: {
    id: string;
    handle: string;
    displayName: string;
    avatarUrl: string | null;
  };
};

function parseSpecialities(raw: unknown): string[] {
  if (typeof raw !== "string") return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((item): item is string => typeof item === "string")
      : [];
  } catch {
    return [];
  }
}

function toSubmittedRow(row: SqlResult["rows"][number]): SubmittedWorkshopRow {
  return {
    id: String(row.id),
    slug: String(row.slug),
    name: String(row.name),
    area: String(row.area) as BengaluruArea,
    specialities: parseSpecialities(row.specialities),
    summary: String(row.summary),
    mapUrl: row.map_url ? String(row.map_url) : null,
    imageUrl: row.image_url ? String(row.image_url) : null,
    status: String(row.status) as SubmittedWorkshopRow["status"],
    createdAt: String(row.created_at),
    author: {
      id: String(row.author_id),
      handle: String(row.handle),
      displayName: String(row.display_name),
      avatarUrl: row.avatar_url ? String(row.avatar_url) : null,
    },
  };
}

export async function listPublishedSubmittedWorkshops(
  client: SqlClient,
): Promise<WorkshopEntry[]> {
  const result = await client.execute({
    sql: `SELECT w.*, u.handle, u.display_name, u.avatar_url
          FROM submitted_workshops w
          JOIN users u ON u.id = w.author_id
          WHERE w.status = 'published' AND u.disabled_at IS NULL
          ORDER BY w.created_at DESC`,
  });
  return result.rows.map((row) => {
    const item = toSubmittedRow(row);
    return {
      slug: item.slug,
      name: item.name,
      area: item.area,
      specialities: item.specialities,
      attribution: `Submitted by @${item.author.handle}`,
      summary: item.summary,
      disclaimer:
        "Rider-submitted workshop — confirm hours, supported models and estimate directly before visiting.",
      mapUrl: item.mapUrl ?? undefined,
      imageUrl: item.imageUrl ?? undefined,
    };
  });
}

export async function listPendingWorkshops(
  client: SqlClient,
): Promise<SubmittedWorkshopRow[]> {
  const result = await client.execute({
    sql: `SELECT w.*, u.handle, u.display_name, u.avatar_url
          FROM submitted_workshops w
          JOIN users u ON u.id = w.author_id
          WHERE w.status = 'pending' AND u.disabled_at IS NULL
          ORDER BY w.created_at ASC`,
  });
  return result.rows.map(toSubmittedRow);
}

export async function submitWorkshop(
  client: SqlClient,
  input: {
    authorId: string;
    autoPublish: boolean;
    workshop: WorkshopSubmissionInput;
    reservedSlugs?: readonly string[];
  },
): Promise<{ slug: string; status: "pending" | "published" }> {
  const base = slugify(input.workshop.name) || "workshop";
  const taken = await client.execute({
    sql: "SELECT slug FROM submitted_workshops WHERE slug = ? OR slug LIKE ?",
    args: [base, `${base}-%`],
  });
  const slug = uniqueSlug(base.slice(0, 64), [
    ...(input.reservedSlugs ?? []),
    ...taken.rows.map((row) => String(row.slug)),
  ]);
  const status: "pending" | "published" = input.autoPublish
    ? "published"
    : "pending";
  const now = new Date().toISOString();
  await client.execute({
    sql: `INSERT INTO submitted_workshops (
            id, slug, name, area, specialities, summary, map_url, image_url, author_id,
            status, created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    args: [
      randomUUID(),
      slug,
      input.workshop.name,
      input.workshop.area,
      JSON.stringify(input.workshop.specialities),
      input.workshop.summary,
      input.workshop.mapUrl || null,
      input.workshop.imageUrl || null,
      input.authorId,
      status,
      now,
      now,
    ],
  });
  return { slug, status };
}

export async function moderateWorkshop(
  client: SqlClient,
  input: { id: string; action: "approve" | "reject"; note?: string | null },
): Promise<{ authorId: string; name: string; status: "published" | "rejected" }> {
  const status: "published" | "rejected" =
    input.action === "approve" ? "published" : "rejected";
  const result = await client.execute({
    sql: `UPDATE submitted_workshops
          SET status = ?, moderation_note = ?, updated_at = ?
          WHERE id = ?
          RETURNING author_id, name`,
    args: [status, input.note?.trim() || null, new Date().toISOString(), input.id],
  });
  const row = result.rows[0];
  if (!row) {
    throw new Error("Workshop submission not found");
  }
  return {
    authorId: String(row.author_id),
    name: String(row.name),
    status,
  };
}

export async function listAuthorWorkshopSubmissions(
  client: SqlClient,
  authorId: string,
): Promise<
  Array<{
    id: string;
    slug: string;
    name: string;
    area: BengaluruArea;
    status: "pending" | "published" | "rejected";
    moderationNote: string | null;
    createdAt: string;
  }>
> {
  const result = await client.execute({
    sql: `SELECT id, slug, name, area, status, moderation_note, created_at
          FROM submitted_workshops
          WHERE author_id = ?
          ORDER BY created_at DESC`,
    args: [authorId],
  });
  return result.rows.map((row) => ({
    id: String(row.id),
    slug: String(row.slug),
    name: String(row.name),
    area: String(row.area) as BengaluruArea,
    status: String(row.status) as "pending" | "published" | "rejected",
    moderationNote: row.moderation_note ? String(row.moderation_note) : null,
    createdAt: String(row.created_at),
  }));
}

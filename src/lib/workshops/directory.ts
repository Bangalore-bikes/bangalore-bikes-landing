import { z } from "zod";

import {
  BENGALURU_AREAS,
  WORKSHOPS,
  type BengaluruArea,
  type WorkshopEntry,
} from "../../data/workshops.ts";
import type { SqlClient, SqlResult } from "../content-store.ts";
import { slugify } from "../posts/slugs.ts";
import { listPublishedSubmittedWorkshops } from "./submissions.ts";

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

export const workshopAdminSchema = z
  .object({
    slug: z
      .string()
      .trim()
      .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use lowercase letters, numbers and hyphens")
      .max(80)
      .optional(),
    name: z.string().trim().min(2).max(80),
    area: z.enum(BENGALURU_AREAS),
    specialities: z.array(z.string().trim().min(2).max(40)).min(1).max(6),
    attribution: z.string().trim().min(3).max(200),
    summary: z.string().trim().min(15).max(800),
    disclaimer: z.string().trim().min(10).max(500),
    mapUrl: z
      .string()
      .trim()
      .max(2048)
      .refine(isSafeHttpsUrl, "Use an https link")
      .optional()
      .or(z.literal("")),
    imageUrl: z
      .string()
      .trim()
      .max(2048)
      .refine(isSafeHttpsUrl, "Use an https link")
      .optional()
      .or(z.literal("")),
    sourceUrl: z
      .string()
      .trim()
      .max(2048)
      .refine(isSafeHttpsUrl, "Use an https link")
      .optional()
      .or(z.literal("")),
    sourceLabel: z.string().trim().max(100).optional().or(z.literal("")),
    published: z.boolean().default(true),
    sortOrder: z.coerce.number().int().min(0).max(1000).default(100),
  })
  .strict();

export type WorkshopAdminInput = z.infer<typeof workshopAdminSchema>;

export type ManagedWorkshopRecord = WorkshopEntry & {
  published: boolean;
  sortOrder: number;
  updatedAt: string;
};

const WORKSHOPS_DDL = `CREATE TABLE IF NOT EXISTS workshops (
  slug TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  area TEXT NOT NULL,
  specialities TEXT NOT NULL DEFAULT '[]' CHECK (json_valid(specialities)),
  attribution TEXT NOT NULL,
  summary TEXT NOT NULL,
  disclaimer TEXT NOT NULL,
  map_url TEXT,
  image_url TEXT,
  source_url TEXT,
  source_label TEXT,
  published INTEGER NOT NULL DEFAULT 1,
  sort_order INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL
)`;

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

function toManagedWorkshop(row: SqlResult["rows"][number]): ManagedWorkshopRecord {
  return {
    slug: String(row.slug),
    name: String(row.name),
    area: String(row.area) as BengaluruArea,
    specialities: parseSpecialities(row.specialities),
    attribution: String(row.attribution),
    summary: String(row.summary),
    disclaimer: String(row.disclaimer),
    mapUrl: row.map_url ? String(row.map_url) : undefined,
    imageUrl: row.image_url ? String(row.image_url) : undefined,
    sourceUrl: row.source_url ? String(row.source_url) : undefined,
    sourceLabel: row.source_label ? String(row.source_label) : undefined,
    published: Number(row.published) === 1,
    sortOrder: Number(row.sort_order ?? 0),
    updatedAt: String(row.updated_at ?? ""),
  };
}

/**
 * Ensures the `workshops` table exists and seeds the initial repository
 * baseline once if empty so the directory runs 100% from the database.
 */
export async function ensureWorkshopsSeeded(client: SqlClient): Promise<void> {
  await client.execute({ sql: WORKSHOPS_DDL });
  const count = await client.execute({
    sql: "SELECT COUNT(*) AS total FROM workshops",
  });
  if (Number(count.rows[0]?.total ?? 0) > 0) return;

  const now = new Date().toISOString();
  await client.batch(
    WORKSHOPS.map((item, index) => ({
      sql: `INSERT OR IGNORE INTO workshops (
              slug, name, area, specialities, attribution, summary, disclaimer,
              map_url, image_url, source_url, source_label, published, sort_order, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`,
      args: [
        item.slug,
        item.name,
        item.area,
        JSON.stringify(item.specialities),
        item.attribution,
        item.summary,
        item.disclaimer,
        item.mapUrl ?? null,
        item.imageUrl ?? null,
        item.sourceUrl ?? null,
        item.sourceLabel ?? null,
        index,
        now,
      ],
    })),
    "write",
  );
}

export async function listWorkshopsForAdmin(
  client: SqlClient,
): Promise<ManagedWorkshopRecord[]> {
  await ensureWorkshopsSeeded(client);
  const result = await client.execute({
    sql: "SELECT * FROM workshops ORDER BY sort_order ASC, name COLLATE NOCASE ASC",
  });
  return result.rows.map(toManagedWorkshop);
}

export async function listWorkshopsForDirectory(
  client: SqlClient,
): Promise<WorkshopEntry[]> {
  await ensureWorkshopsSeeded(client);
  const [coreResult, submitted] = await Promise.all([
    client.execute({
      sql: "SELECT * FROM workshops WHERE published = 1 ORDER BY sort_order ASC, name COLLATE NOCASE ASC",
    }),
    listPublishedSubmittedWorkshops(client),
  ]);
  const core = coreResult.rows.map((row) => {
    const record = toManagedWorkshop(row);
    const entry: WorkshopEntry = {
      slug: record.slug,
      name: record.name,
      area: record.area,
      specialities: record.specialities,
      attribution: record.attribution,
      summary: record.summary,
      disclaimer: record.disclaimer,
      mapUrl: record.mapUrl,
      imageUrl: record.imageUrl,
      sourceUrl: record.sourceUrl,
      sourceLabel: record.sourceLabel,
    };
    return entry;
  });
  const seen = new Set(core.map((item) => item.slug));
  return [...core, ...submitted.filter((item) => !seen.has(item.slug))];
}

export async function getWorkshopBySlug(
  client: SqlClient,
  slug: string,
): Promise<WorkshopEntry | null> {
  const clean = slug.trim().toLowerCase();
  if (!clean) return null;
  const all = await listWorkshopsForDirectory(client);
  return all.find((item) => item.slug === clean) ?? null;
}

export async function upsertWorkshopRecord(
  client: SqlClient,
  input: WorkshopAdminInput,
): Promise<ManagedWorkshopRecord> {
  await ensureWorkshopsSeeded(client);
  const slug = input.slug?.trim() || slugify(input.name) || "workshop";
  const now = new Date().toISOString();
  await client.execute({
    sql: `INSERT INTO workshops (
            slug, name, area, specialities, attribution, summary, disclaimer,
            map_url, image_url, source_url, source_label, published, sort_order, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          ON CONFLICT(slug) DO UPDATE SET
            name = excluded.name,
            area = excluded.area,
            specialities = excluded.specialities,
            attribution = excluded.attribution,
            summary = excluded.summary,
            disclaimer = excluded.disclaimer,
            map_url = excluded.map_url,
            image_url = excluded.image_url,
            source_url = excluded.source_url,
            source_label = excluded.source_label,
            published = excluded.published,
            sort_order = excluded.sort_order,
            updated_at = excluded.updated_at`,
    args: [
      slug,
      input.name,
      input.area,
      JSON.stringify(input.specialities),
      input.attribution,
      input.summary,
      input.disclaimer,
      input.mapUrl || null,
      input.imageUrl || null,
      input.sourceUrl || null,
      input.sourceLabel || null,
      input.published ? 1 : 0,
      input.sortOrder,
      now,
    ],
  });
  const saved = await client.execute({
    sql: "SELECT * FROM workshops WHERE slug = ?",
    args: [slug],
  });
  if (!saved.rows[0]) throw new Error("Failed to read saved workshop");
  return toManagedWorkshop(saved.rows[0]);
}

export async function deleteWorkshopRecord(
  client: SqlClient,
  slug: string,
): Promise<boolean> {
  await ensureWorkshopsSeeded(client);
  const result = await client.execute({
    sql: "DELETE FROM workshops WHERE slug = ?",
    args: [slug],
  });
  return Number(result.rowsAffected ?? 0) > 0;
}

import { randomUUID } from "node:crypto";
import { z } from "zod";

import type { SqlClient, SqlResult } from "../content-store.ts";

export const workshopReviewInputSchema = z
  .object({
    rating: z.number().int().min(1, "Pick a rating from 1 to 5").max(5),
    body: z
      .string()
      .trim()
      .min(20, "Write at least 20 characters about what work was done")
      .max(1200, "Keep reviews under 1,200 characters"),
    bikeModel: z
      .string()
      .trim()
      .max(60, "Keep the bike name under 60 characters")
      .optional(),
    visitMonth: z
      .string()
      .trim()
      .max(24, "Keep visit month under 24 characters")
      .optional(),
  })
  .strict();

export type WorkshopReviewInput = z.infer<typeof workshopReviewInputSchema>;

export type WorkshopReviewRow = {
  id: string;
  workshopSlug: string;
  rating: number;
  body: string;
  bikeModel: string | null;
  visitMonth: string | null;
  createdAt: string;
  author: {
    id: string;
    handle: string;
    displayName: string;
    avatarUrl: string | null;
    bikeFlair: string | null;
  };
};

export type WorkshopReviewSummary = {
  workshopSlug: string;
  count: number;
  averageRating: number;
};

export class WorkshopReviewError extends Error {
  readonly code: "INVALID_INPUT" | "NOT_FOUND" | "FORBIDDEN";
  constructor(
    code: "INVALID_INPUT" | "NOT_FOUND" | "FORBIDDEN",
    message: string,
  ) {
    super(message);
    this.code = code;
  }
}

function toReview(row: SqlResult["rows"][number]): WorkshopReviewRow {
  return {
    id: String(row.id),
    workshopSlug: String(row.workshop_slug),
    rating: Number(row.rating),
    body: String(row.body),
    bikeModel: row.bike_model ? String(row.bike_model) : null,
    visitMonth: row.visit_month ? String(row.visit_month) : null,
    createdAt: String(row.created_at),
    author: {
      id: String(row.author_id),
      handle: String(row.handle),
      displayName: String(row.display_name),
      avatarUrl: row.avatar_url ? String(row.avatar_url) : null,
      bikeFlair: row.bike_flair ? String(row.bike_flair) : null,
    },
  };
}

export async function listWorkshopReviews(
  client: SqlClient,
  workshopSlug: string,
): Promise<WorkshopReviewRow[]> {
  const result = await client.execute({
    sql: `SELECT r.id, r.workshop_slug, r.rating, r.body, r.bike_model, r.visit_month,
                 r.created_at, u.id AS author_id, u.handle, u.display_name,
                 u.avatar_url, u.bike_flair
          FROM workshop_reviews r
          JOIN users u ON u.id = r.author_id
          WHERE r.workshop_slug = ? AND r.status = 'published' AND u.disabled_at IS NULL
          ORDER BY r.created_at DESC
          LIMIT 100`,
    args: [workshopSlug],
  });
  return result.rows.map(toReview);
}

export async function listWorkshopSummaries(
  client: SqlClient,
): Promise<Record<string, WorkshopReviewSummary>> {
  const result = await client.execute({
    sql: `SELECT r.workshop_slug, COUNT(*) AS review_count, AVG(r.rating) AS avg_rating
          FROM workshop_reviews r
          JOIN users u ON u.id = r.author_id
          WHERE r.status = 'published' AND u.disabled_at IS NULL
          GROUP BY r.workshop_slug`,
  });
  const summaries: Record<string, WorkshopReviewSummary> = {};
  for (const row of result.rows) {
    const slug = String(row.workshop_slug);
    summaries[slug] = {
      workshopSlug: slug,
      count: Number(row.review_count),
      averageRating: Math.round(Number(row.avg_rating) * 10) / 10,
    };
  }
  return summaries;
}

export async function addWorkshopReview(
  client: SqlClient,
  input: {
    workshopSlug: string;
    authorId: string;
    review: WorkshopReviewInput;
  },
): Promise<string> {
  const id = randomUUID();
  const bikeModel = input.review.bikeModel?.trim() || null;
  const visitMonth = input.review.visitMonth?.trim() || null;
  await client.execute({
    sql: `INSERT INTO workshop_reviews
            (id, workshop_slug, author_id, rating, body, visit_month, bike_model, status, created_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, 'published', ?)`,
    args: [
      id,
      input.workshopSlug,
      input.authorId,
      input.review.rating,
      input.review.body.trim(),
      visitMonth,
      bikeModel,
      new Date().toISOString(),
    ],
  });
  return id;
}

export async function deleteWorkshopReview(
  client: SqlClient,
  input: { reviewId: string; user: { id: string; role: string } },
): Promise<void> {
  const found = await client.execute({
    sql: "SELECT author_id FROM workshop_reviews WHERE id = ? AND status = 'published'",
    args: [input.reviewId],
  });
  const row = found.rows[0];
  if (!row) throw new WorkshopReviewError("NOT_FOUND", "Review not found");
  if (String(row.author_id) !== input.user.id && input.user.role !== "moderator") {
    throw new WorkshopReviewError("FORBIDDEN", "You can only remove your own reviews");
  }
  await client.execute({
    sql: "DELETE FROM workshop_reviews WHERE id = ?",
    args: [input.reviewId],
  });
}

import { randomUUID } from "node:crypto";
import { z } from "zod";

import type { SqlClient, SqlResult } from "../content-store.ts";
import { slugify, uniqueSlug } from "../posts/slugs.ts";
import type { Ride } from "../rideSchema.ts";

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

const optionalHttpsUrl = z
  .string()
  .trim()
  .max(2048)
  .refine(isSafeHttpsUrl, "Use a valid https URL")
  .optional();

const timestamp = z
  .string()
  .datetime({ offset: true })
  .refine((value) => Number.isFinite(Date.parse(value)), "Use a valid date and time");

export const communityRideInputSchema = z
  .object({
    title: z.string().trim().min(6, "Use at least 6 characters").max(120),
    description: z.string().trim().min(20, "Describe the plan in 20+ characters").max(2000),
    startsAt: timestamp,
    endsAt: timestamp,
    meetingPoint: z.string().trim().min(3, "Add a meeting point").max(200),
    destination: z.string().trim().min(2, "Add a destination").max(200),
    distanceKm: z.coerce
      .number()
      .int("Use a whole number in km")
      .min(5, "Distance must be at least 5 km")
      .max(2000, "Distance must be under 2,000 km"),
    pace: z.string().trim().min(3, "Describe the riding pace").max(200),
    directionsUrl: optionalHttpsUrl,
    discussionUrl: optionalHttpsUrl,
    imageUrl: optionalHttpsUrl,
  })
  .strict()
  .superRefine((ride, ctx) => {
    if (Date.parse(ride.endsAt) <= Date.parse(ride.startsAt)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["endsAt"],
        message: "End time must be after start time",
      });
    }
  });

export type CommunityRideInput = z.infer<typeof communityRideInputSchema>;

export const rideRsvpInputSchema = z
  .object({
    status: z.enum(["going", "interested"]),
    bike: z.string().trim().max(60, "Keep motorcycle name under 60 characters").optional(),
  })
  .strict();

export type RideRsvpInput = z.infer<typeof rideRsvpInputSchema>;

export type MergedRide = Ride & {
  source: "curated" | "community";
  authorId?: string;
  authorHandle?: string;
  authorBikeFlair?: string | null;
  discussionUrl?: string | null;
};

export type RideRsvpRow = {
  rideSlug: string;
  userId: string;
  status: "going" | "interested";
  bike: string | null;
  updatedAt: string;
  rider: {
    handle: string;
    displayName: string;
    avatarUrl: string | null;
    bikeFlair: string | null;
  };
};

export class CommunityRideError extends Error {
  readonly code: "INVALID_INPUT" | "NOT_FOUND" | "FORBIDDEN";
  constructor(
    code: "INVALID_INPUT" | "NOT_FOUND" | "FORBIDDEN",
    message: string,
  ) {
    super(message);
    this.code = code;
  }
}

function toMergedCommunityRide(row: SqlResult["rows"][number]): MergedRide {
  const handle = String(row.author_handle ?? "rider");
  const displayName = String(row.author_display_name ?? handle);
  const discussionUrl = row.discussion_url ? String(row.discussion_url) : null;
  return {
    slug: String(row.slug),
    title: String(row.title),
    description: String(row.description),
    startsAt: String(row.starts_at),
    endsAt: String(row.ends_at),
    meetingPoint: String(row.meeting_point),
    destination: String(row.destination),
    distanceKm: Number(row.distance_km),
    organizer: displayName,
    experience: String(row.pace),
    redditUrl: discussionUrl ?? "https://www.reddit.com/r/bangalorebikes/",
    directionsUrl: row.directions_url ? String(row.directions_url) : undefined,
    imageUrl: row.image_url ? String(row.image_url) : undefined,
    updatedAt: String(row.updated_at),
    confirmed: true,
    status: String(row.status) as "scheduled" | "cancelled",
    cancellationReason: row.cancellation_reason
      ? String(row.cancellation_reason)
      : undefined,
    source: "community",
    authorId: String(row.author_id),
    authorHandle: handle,
    authorBikeFlair: row.author_bike_flair ? String(row.author_bike_flair) : null,
    discussionUrl,
  };
}

export async function listCommunityRides(
  client: SqlClient,
): Promise<MergedRide[]> {
  const result = await client.execute({
    sql: `SELECT r.*, u.handle AS author_handle, u.display_name AS author_display_name,
                 u.bike_flair AS author_bike_flair
          FROM community_rides r
          JOIN users u ON u.id = r.author_id
          WHERE u.disabled_at IS NULL
          ORDER BY r.starts_at ASC`,
  });
  return result.rows.map(toMergedCommunityRide);
}

export async function createCommunityRide(
  client: SqlClient,
  input: { authorId: string; ride: CommunityRideInput },
): Promise<MergedRide> {
  const base = slugify(input.ride.title) || "community-ride";
  const taken = await client.execute({
    sql: "SELECT slug FROM community_rides WHERE slug = ? OR slug LIKE ?",
    args: [base, `${base}-%`],
  });
  const slug = uniqueSlug(
    base.slice(0, 72),
    taken.rows.map((row) => String(row.slug)),
  );
  const id = randomUUID();
  const now = new Date().toISOString();
  await client.execute({
    sql: `INSERT INTO community_rides (
            id, slug, title, description, starts_at, ends_at, meeting_point,
            destination, distance_km, pace, directions_url, discussion_url,
            image_url, author_id, status, created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'scheduled', ?, ?)`,
    args: [
      id,
      slug,
      input.ride.title,
      input.ride.description,
      input.ride.startsAt,
      input.ride.endsAt,
      input.ride.meetingPoint,
      input.ride.destination,
      input.ride.distanceKm,
      input.ride.pace,
      input.ride.directionsUrl || null,
      input.ride.discussionUrl || null,
      input.ride.imageUrl || null,
      input.authorId,
      now,
      now,
    ],
  });
  const created = await client.execute({
    sql: `SELECT r.*, u.handle AS author_handle, u.display_name AS author_display_name,
                 u.bike_flair AS author_bike_flair
          FROM community_rides r
          JOIN users u ON u.id = r.author_id
          WHERE r.id = ?`,
    args: [id],
  });
  const row = created.rows[0];
  if (!row) throw new CommunityRideError("NOT_FOUND", "Could not load created ride");
  return toMergedCommunityRide(row);
}

export async function cancelCommunityRide(
  client: SqlClient,
  input: { slug: string; user: { id: string; role: string }; reason: string },
): Promise<void> {
  const reason = input.reason.trim();
  if (reason.length < 3) {
    throw new CommunityRideError("INVALID_INPUT", "Give a short cancellation reason");
  }
  const found = await client.execute({
    sql: "SELECT author_id FROM community_rides WHERE slug = ?",
    args: [input.slug],
  });
  const row = found.rows[0];
  if (!row) throw new CommunityRideError("NOT_FOUND", "Community ride not found");
  if (String(row.author_id) !== input.user.id && input.user.role !== "moderator") {
    throw new CommunityRideError("FORBIDDEN", "Only the organizer or a moderator can cancel this ride");
  }
  await client.execute({
    sql: `UPDATE community_rides
          SET status = 'cancelled', cancellation_reason = ?, updated_at = ?
          WHERE slug = ?`,
    args: [reason, new Date().toISOString(), input.slug],
  });
}

export async function deleteCommunityRide(
  client: SqlClient,
  input: { slug: string; user: { id: string; role: string } },
): Promise<void> {
  const found = await client.execute({
    sql: "SELECT author_id FROM community_rides WHERE slug = ?",
    args: [input.slug],
  });
  const row = found.rows[0];
  if (!row) throw new CommunityRideError("NOT_FOUND", "Community ride not found");
  if (String(row.author_id) !== input.user.id && input.user.role !== "moderator") {
    throw new CommunityRideError("FORBIDDEN", "Only the organizer or a moderator can delete this ride");
  }
  await client.batch(
    [
      { sql: "DELETE FROM ride_rsvps WHERE ride_slug = ?", args: [input.slug] },
      { sql: "DELETE FROM community_rides WHERE slug = ?", args: [input.slug] },
    ],
    "write",
  );
}

export async function listRideRsvps(
  client: SqlClient,
  rideSlug: string,
): Promise<RideRsvpRow[]> {
  const result = await client.execute({
    sql: `SELECT r.ride_slug, r.user_id, r.status, r.bike, r.updated_at,
                 u.handle, u.display_name, u.avatar_url, u.bike_flair
          FROM ride_rsvps r
          JOIN users u ON u.id = r.user_id
          WHERE r.ride_slug = ? AND u.disabled_at IS NULL
          ORDER BY CASE r.status WHEN 'going' THEN 0 ELSE 1 END, r.updated_at ASC
          LIMIT 200`,
    args: [rideSlug],
  });
  return result.rows.map((row) => ({
    rideSlug: String(row.ride_slug),
    userId: String(row.user_id),
    status: String(row.status) as "going" | "interested",
    bike: row.bike ? String(row.bike) : null,
    updatedAt: String(row.updated_at),
    rider: {
      handle: String(row.handle),
      displayName: String(row.display_name),
      avatarUrl: row.avatar_url ? String(row.avatar_url) : null,
      bikeFlair: row.bike_flair ? String(row.bike_flair) : null,
    },
  }));
}

export async function upsertRideRsvp(
  client: SqlClient,
  input: { rideSlug: string; userId: string; rsvp: RideRsvpInput },
): Promise<void> {
  const bike = input.rsvp.bike?.trim() || null;
  await client.execute({
    sql: `INSERT INTO ride_rsvps (ride_slug, user_id, status, bike, updated_at)
          VALUES (?, ?, ?, ?, ?)
          ON CONFLICT(ride_slug, user_id) DO UPDATE SET
            status = excluded.status,
            bike = excluded.bike,
            updated_at = excluded.updated_at`,
    args: [
      input.rideSlug,
      input.userId,
      input.rsvp.status,
      bike,
      new Date().toISOString(),
    ],
  });
}

export async function removeRideRsvp(
  client: SqlClient,
  input: { rideSlug: string; userId: string },
): Promise<void> {
  await client.execute({
    sql: "DELETE FROM ride_rsvps WHERE ride_slug = ? AND user_id = ?",
    args: [input.rideSlug, input.userId],
  });
}

export type CommunityRideSummary = {
  slug: string;
  title: string;
  startsAt: string;
  destination: string;
  distanceKm: number;
  status: "scheduled" | "cancelled";
  authorHandle: string;
  goingCount: number;
  interestedCount: number;
};

export async function listCommunityRidesWithCounts(
  client: SqlClient,
  authorId?: string,
): Promise<CommunityRideSummary[]> {
  const where = authorId ? "WHERE r.author_id = ?" : "";
  const args = authorId ? [authorId] : [];
  const result = await client.execute({
    sql: `SELECT r.slug, r.title, r.starts_at, r.destination, r.distance_km, r.status,
                 u.handle AS author_handle,
                 (SELECT COUNT(*) FROM ride_rsvps v WHERE v.ride_slug = r.slug AND v.status = 'going') AS going_count,
                 (SELECT COUNT(*) FROM ride_rsvps v WHERE v.ride_slug = r.slug AND v.status = 'interested') AS interested_count
          FROM community_rides r
          JOIN users u ON u.id = r.author_id
          ${where}
          ORDER BY r.starts_at DESC`,
    args,
  });
  return result.rows.map((row) => ({
    slug: String(row.slug),
    title: String(row.title),
    startsAt: String(row.starts_at),
    destination: String(row.destination),
    distanceKm: Number(row.distance_km),
    status: String(row.status) as "scheduled" | "cancelled",
    authorHandle: String(row.author_handle),
    goingCount: Number(row.going_count ?? 0),
    interestedCount: Number(row.interested_count ?? 0),
  }));
}

export async function reopenCommunityRide(
  client: SqlClient,
  slug: string,
): Promise<boolean> {
  const result = await client.execute({
    sql: `UPDATE community_rides
          SET status = 'scheduled', cancellation_reason = NULL, updated_at = ?
          WHERE slug = ?`,
    args: [new Date().toISOString(), slug],
  });
  return Number(result.rowsAffected ?? 0) > 0;
}

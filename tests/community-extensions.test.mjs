import assert from "node:assert/strict";
import test from "node:test";
import { DatabaseSync } from "node:sqlite";

import { normalizeProfileInput, profileInputSchema } from "../src/lib/auth/profile.ts";
import { insertUser, updateUserProfile } from "../src/lib/auth/repository.ts";
import { migratePosts } from "../src/lib/posts/migrate.ts";
import {
  cancelCommunityRide,
  communityRideInputSchema,
  createCommunityRide,
  deleteCommunityRide,
  listCommunityRides,
  listRideRsvps,
  removeRideRsvp,
  upsertRideRsvp,
} from "../src/lib/rides/community.ts";
import {
  addWorkshopReview,
  deleteWorkshopReview,
  listWorkshopReviews,
  listWorkshopSummaries,
  WorkshopReviewError,
  workshopReviewInputSchema,
} from "../src/lib/workshops/reviews.ts";

function setupDb(t) {
  const db = new DatabaseSync(":memory:");
  t.after(() => db.close());
  const execute = async ({ sql, args = [] }) => {
    const stmt = db.prepare(sql);
    if (stmt.columns().length) return { rows: stmt.all(...args) };
    const result = stmt.run(...args);
    return { rows: [], rowsAffected: Number(result.changes) };
  };
  const client = {
    execute,
    async batch(statements, mode) {
      assert.equal(mode, "write");
      db.exec("BEGIN IMMEDIATE");
      try {
        const results = [];
        for (const stmt of statements) results.push(await execute(stmt));
        db.exec("COMMIT");
        return results;
      } catch (error) {
        db.exec("ROLLBACK");
        throw error;
      }
    },
  };
  return client;
}

test("profile schema and repository store motorcycle flair and riding area", async (t) => {
  const client = setupDb(t);
  await migratePosts(client);

  const user = await insertUser(client, {
    email: "flair@example.test",
    passwordHash: "hash",
    handle: "flair-rider",
    displayName: "Flair Rider",
    createdAt: new Date().toISOString(),
  });

  const parsed = profileInputSchema.safeParse({
    displayName: "Flair Rider",
    bio: "Sunday ghat runs",
    bikeFlair: "2024 Himalayan 450",
    ridingArea: "Indiranagar",
    avatarUrl: "",
  });
  assert.equal(parsed.success, true);

  const updated = await updateUserProfile(
    client,
    user.id,
    normalizeProfileInput(parsed.data),
  );
  assert.equal(updated.bikeFlair, "2024 Himalayan 450");
  assert.equal(updated.ridingArea, "Indiranagar");
});

test("workshop reviews support create, summary aggregation, and owner/mod delete", async (t) => {
  const client = setupDb(t);
  await migratePosts(client);

  const rider = await insertUser(client, {
    email: "w1@example.test",
    passwordHash: "hash",
    handle: "rider-one",
    displayName: "Rider One",
    createdAt: new Date().toISOString(),
  });
  await updateUserProfile(client, rider.id, {
    displayName: "Rider One",
    bio: null,
    bikeFlair: "Interceptor 650",
    ridingArea: "HSR Layout",
    avatarUrl: null,
  });

  const other = await insertUser(client, {
    email: "w2@example.test",
    passwordHash: "hash",
    handle: "rider-two",
    displayName: "Rider Two",
    createdAt: new Date().toISOString(),
  });

  const reviewParsed = workshopReviewInputSchema.safeParse({
    rating: 5,
    bikeModel: "Interceptor 650",
    visitMonth: "Nov 2026",
    body: "Clean valve clearance check, itemized invoice shared upfront and zero upselling.",
  });
  assert.equal(reviewParsed.success, true);

  const reviewId = await addWorkshopReview(client, {
    workshopSlug: "pfb-customs",
    authorId: rider.id,
    review: reviewParsed.data,
  });

  const reviews = await listWorkshopReviews(client, "pfb-customs");
  assert.equal(reviews.length, 1);
  assert.equal(reviews[0].author.bikeFlair, "Interceptor 650");

  const summaries = await listWorkshopSummaries(client);
  assert.deepEqual(summaries["pfb-customs"], {
    workshopSlug: "pfb-customs",
    count: 1,
    averageRating: 5,
  });

  await assert.rejects(
    () =>
      deleteWorkshopReview(client, {
        reviewId,
        user: { id: other.id, role: "rider" },
      }),
    (err) => err instanceof WorkshopReviewError && err.code === "FORBIDDEN",
  );

  await deleteWorkshopReview(client, {
    reviewId,
    user: { id: rider.id, role: "rider" },
  });
  assert.equal((await listWorkshopReviews(client, "pfb-customs")).length, 0);
});

test("community rides support creation, RSVP updates, cancellation, and cleanup", async (t) => {
  const client = setupDb(t);
  await migratePosts(client);

  const organizer = await insertUser(client, {
    email: "org@example.test",
    passwordHash: "hash",
    handle: "org-rider",
    displayName: "Organizer Rider",
    createdAt: new Date().toISOString(),
  });
  const guest = await insertUser(client, {
    email: "guest@example.test",
    passwordHash: "hash",
    handle: "guest-rider",
    displayName: "Guest Rider",
    createdAt: new Date().toISOString(),
  });

  const valid = communityRideInputSchema.safeParse({
    title: "Sunday DD Hills Sunrise Run",
    startsAt: "2035-02-10T05:30:00+05:30",
    endsAt: "2035-02-10T10:30:00+05:30",
    meetingPoint: "Esteem Mall Hebbal",
    destination: "Devarayanadurga Hills",
    distanceKm: 135,
    pace: "Cruising 80-90 km/h",
    directionsUrl: "https://maps.app.goo.gl/example",
    discussionUrl: "https://chat.whatsapp.com/exampleInvite",
    description: "Meet at 5:30 AM sharp, full riding gear mandatory, breakfast stop on return.",
  });
  assert.equal(valid.success, true);

  const created = await createCommunityRide(client, {
    authorId: organizer.id,
    ride: valid.data,
  });
  assert.equal(created.source, "community");
  assert.equal(created.status, "scheduled");

  const list = await listCommunityRides(client);
  assert.equal(list.length, 1);

  await upsertRideRsvp(client, {
    rideSlug: created.slug,
    userId: guest.id,
    rsvp: { status: "going", bike: "Duke 390" },
  });
  let rsvps = await listRideRsvps(client, created.slug);
  assert.equal(rsvps.length, 1);
  assert.equal(rsvps[0].bike, "Duke 390");

  await removeRideRsvp(client, { rideSlug: created.slug, userId: guest.id });
  rsvps = await listRideRsvps(client, created.slug);
  assert.equal(rsvps.length, 0);

  await cancelCommunityRide(client, {
    slug: created.slug,
    user: { id: organizer.id, role: "rider" },
    reason: "Heavy rain forecast",
  });
  assert.equal((await listCommunityRides(client))[0].status, "cancelled");

  await deleteCommunityRide(client, {
    slug: created.slug,
    user: { id: organizer.id, role: "rider" },
  });
  assert.equal((await listCommunityRides(client)).length, 0);
});

import assert from "node:assert/strict";
import test from "node:test";
import { DatabaseSync } from "node:sqlite";

import { articleSchema } from "../src/lib/articleSchema.ts";
import { normalizeProfileInput, profileInputSchema } from "../src/lib/auth/profile.ts";
import {
  createSession,
  findSessionByTokenHash,
  findUserById,
  insertUser,
  listUsersForModeration,
  markEmailVerified,
  updateUserModeration,
  updateUserProfile,
} from "../src/lib/auth/repository.ts";
import { pendingModerationMail } from "../src/lib/mail/templates.ts";
import {
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  notifyModerators,
  notifyUser,
} from "../src/lib/notifications.ts";
import { migratePosts } from "../src/lib/posts/migrate.ts";
import { createDraft, submitPost } from "../src/lib/posts/repository.ts";
import { getPostReactionState, toggleUsefulReaction } from "../src/lib/posts/reactions.ts";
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
import {
  listPendingWorkshops,
  listPublishedSubmittedWorkshops,
  moderateWorkshop,
  submitWorkshop,
  workshopSubmissionSchema,
} from "../src/lib/workshops/submissions.ts";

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
    imageUrl: "https://images.example.test/dd-hills.jpg",
    description: "Meet at 5:30 AM sharp, full riding gear mandatory, breakfast stop on return.",
  });
  assert.equal(valid.success, true);

  const created = await createCommunityRide(client, {
    authorId: organizer.id,
    ride: valid.data,
  });
  assert.equal(created.source, "community");
  assert.equal(created.status, "scheduled");
  assert.equal(created.imageUrl, "https://images.example.test/dd-hills.jpg");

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

test("submitted workshops go through moderation when untrusted and auto-publish when trusted", async (t) => {
  const client = setupDb(t);
  await migratePosts(client);

  const rider = await insertUser(client, {
    email: "sub@example.test",
    passwordHash: "hash",
    handle: "sub-rider",
    displayName: "Sub Rider",
    createdAt: new Date().toISOString(),
  });

  const valid = workshopSubmissionSchema.safeParse({
    name: "Apex Moto HSR",
    area: "South-East / HSR & Koramangala",
    specialities: ["General Service", "KTM"],
    summary: "Replaced fork seals and bled front brake cleanly on Duke 390.",
    mapUrl: "https://maps.app.goo.gl/apexExample",
    imageUrl: "https://images.example.test/apex-garage.jpg",
  });
  assert.equal(valid.success, true);

  const pendingResult = await submitWorkshop(client, {
    authorId: rider.id,
    autoPublish: false,
    workshop: valid.data,
    reservedSlugs: ["pfb-customs"],
  });
  assert.equal(pendingResult.status, "pending");
  assert.equal((await listPublishedSubmittedWorkshops(client)).length, 0);

  const queue = await listPendingWorkshops(client);
  assert.equal(queue.length, 1);
  assert.equal(queue[0].name, "Apex Moto HSR");
  assert.equal(queue[0].imageUrl, "https://images.example.test/apex-garage.jpg");

  await moderateWorkshop(client, { id: queue[0].id, action: "approve" });
  const published = await listPublishedSubmittedWorkshops(client);
  assert.equal(published.length, 1);
  assert.equal(published[0].attribution, "Submitted by @sub-rider");
  assert.equal(published[0].imageUrl, "https://images.example.test/apex-garage.jpg");
});

test("post reactions toggle useful count and moderation user controls enforce guards and revoke sessions", async (t) => {
  const client = setupDb(t);
  await migratePosts(client);

  const mod = await insertUser(client, {
    email: "mod@example.test",
    passwordHash: "hash",
    handle: "mod-user",
    displayName: "Mod User",
    role: "moderator",
    trustLevel: 2,
    createdAt: new Date().toISOString(),
  });
  const rider = await insertUser(client, {
    email: "rider@example.test",
    passwordHash: "hash",
    handle: "regular-rider",
    displayName: "Regular Rider",
    createdAt: new Date().toISOString(),
  });

  const draft = await createDraft(client, {
    authorId: mod.id,
    input: {
      title: "Nandi sunrise gear notes",
      summary: "Quick summary of cold weather gloves and wind protection up Nandi Hills.",
      bodyMd: "## Dawn ride\n\nThermal liner made the difference.",
      tags: ["gear-review"],
    },
  });
  const published = await submitPost(client, {
    id: draft.id,
    authorId: mod.id,
    expectedVersion: draft.version,
    publish: true,
  });
  assert.equal(published.status, "published");

  let state = await getPostReactionState(client, published.id, rider.id);
  assert.deepEqual(state, { usefulCount: 0, viewerUseful: false });

  state = await toggleUsefulReaction(client, { postId: published.id, userId: rider.id });
  assert.deepEqual(state, { usefulCount: 1, viewerUseful: true });

  state = await toggleUsefulReaction(client, { postId: published.id, userId: rider.id });
  assert.deepEqual(state, { usefulCount: 0, viewerUseful: false });

  await createSession(client, {
    userId: rider.id,
    tokenHash: "tok-hash-1",
    createdAt: new Date().toISOString(),
    expiresAt: new Date(Date.now() + 3600_000).toISOString(),
  });

  await updateUserModeration(client, {
    targetUserId: rider.id,
    actorUserId: mod.id,
    action: "trust",
  });
  let list = await listUsersForModeration(client);
  assert.equal(list.find((u) => u.id === rider.id)?.trustLevel, 1);

  await updateUserModeration(client, {
    targetUserId: rider.id,
    actorUserId: mod.id,
    action: "disable",
  });
  assert.equal(await findSessionByTokenHash(client, "tok-hash-1"), null);

  await assert.rejects(() =>
    updateUserModeration(client, {
      targetUserId: mod.id,
      actorUserId: mod.id,
      action: "disable",
    }),
  );

  const mail = pendingModerationMail({
    authorName: "Regular Rider",
    authorHandle: "regular-rider",
    title: "Test review",
    summary: "Summary text",
    queueUrl: "https://example.test/moderation",
  });
  assert.ok(mail.subject.includes("Test review"));
  assert.ok(
    mail.text
      .split("\n")
      .includes("Review it in the moderation queue: https://example.test/moderation"),
  );
});

test("team role assignment protects ADMIN_EMAILS owners and notifications track unread state", async (t) => {
  const client = setupDb(t);
  await migratePosts(client);

  const owner = await insertUser(client, {
    email: "owner@example.test",
    passwordHash: "hash",
    handle: "owner-user",
    displayName: "Owner User",
    role: "moderator",
    trustLevel: 2,
    createdAt: new Date().toISOString(),
  });
  await markEmailVerified(client, owner.id, new Date().toISOString(), "moderator");

  const helper = await insertUser(client, {
    email: "helper@example.test",
    passwordHash: "hash",
    handle: "helper-user",
    displayName: "Helper User",
    createdAt: new Date().toISOString(),
  });
  await markEmailVerified(client, helper.id, new Date().toISOString());

  const ownerEmails = ["owner@example.test"];

  await updateUserModeration(client, {
    targetUserId: helper.id,
    actorUserId: owner.id,
    action: "make-moderator",
    ownerEmails,
  });
  let promoted = await findUserById(client, helper.id);
  assert.equal(promoted?.role, "moderator");

  await assert.rejects(() =>
    updateUserModeration(client, {
      targetUserId: owner.id,
      actorUserId: helper.id,
      action: "remove-moderator",
      ownerEmails,
    }),
  );

  await updateUserModeration(client, {
    targetUserId: helper.id,
    actorUserId: owner.id,
    action: "remove-moderator",
    ownerEmails,
  });
  promoted = await findUserById(client, helper.id);
  assert.equal(promoted?.role, "rider");

  await notifyModerators(client, {
    kind: "moderation",
    title: "Pending post check",
    href: "/moderation",
  });
  await notifyUser(client, {
    userId: helper.id,
    kind: "comment",
    title: "New reply on your post",
    body: "Great ride report",
    href: "/posts/test",
  });

  const ownerFeed = await listNotifications(client, owner.id);
  assert.equal(ownerFeed.unreadCount, 1);
  assert.equal(ownerFeed.notifications[0].title, "Pending post check");

  let helperFeed = await listNotifications(client, helper.id);
  assert.equal(helperFeed.unreadCount, 1);
  await markNotificationRead(client, {
    id: helperFeed.notifications[0].id,
    userId: helper.id,
  });
  helperFeed = await listNotifications(client, helper.id);
  assert.equal(helperFeed.unreadCount, 0);

  await notifyUser(client, {
    userId: helper.id,
    kind: "rsvp",
    title: "Someone joined your ride",
    href: "/rides/test",
  });
  await markAllNotificationsRead(client, helper.id);
  assert.equal((await listNotifications(client, helper.id)).unreadCount, 0);

  await addWorkshopReview(client, {
    workshopSlug: "pfb-customs",
    authorId: helper.id,
    review: {
      rating: 5,
      body: "Clean workshop floor and transparent billing with fork oil change.",
      imageUrl: "https://images.example.test/pfb-bay.jpg",
    },
  });
  const summaries = await listWorkshopSummaries(client);
  assert.equal(summaries["pfb-customs"]?.coverImageUrl, "https://images.example.test/pfb-bay.jpg");

  const parsedArticle = articleSchema.safeParse({
    slug: "western-ghats-loop",
    title: "Monsoon Ride Across Agumbe",
    summary: "Wet grip and gear prep for Bengaluru riders.",
    author: "Test Writer",
    imageUrl: "https://images.example.test/agumbe-cover.jpg",
    imageAlt: "Winding ghat road in rain",
    status: "published",
    permissionConfirmed: true,
    publishedAt: "2026-11-01T06:00:00+05:30",
    updatedAt: "2026-11-01T06:00:00+05:30",
    blocks: [
      { type: "paragraph", text: "Start early from Nelamangala." },
      {
        type: "image",
        url: "https://images.example.test/agumbe-hairpin.jpg",
        alt: "Hairpin turn view",
        caption: "Sunset point before fog rolls in.",
      },
    ],
    sources: [],
  });
  assert.equal(parsedArticle.success, true);
});

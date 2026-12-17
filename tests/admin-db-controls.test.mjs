import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import test from "node:test";

import { migrateDestinations } from "../src/lib/destinations/migrate.ts";
import {
  deleteDestinationRecord,
  getPublishedDestination,
  listDestinationsForPicker,
  upsertDestinationRecord,
} from "../src/lib/destinations/repository.ts";
import { migratePosts } from "../src/lib/posts/migrate.ts";
import {
  createDraft,
  deleteCommentAsAdmin,
  getAuthorPostEngagement,
  listPostsForAdmin,
  listRecentCommentsForAdmin,
  submitPost,
  unpublishOwnPost,
} from "../src/lib/posts/repository.ts";
import {
  createCommunityRide,
  listCommunityRidesWithCounts,
  reopenCommunityRide,
  cancelCommunityRide,
} from "../src/lib/rides/community.ts";
import { insertUser, markEmailVerified } from "../src/lib/auth/repository.ts";
import {
  deleteWorkshopRecord,
  getWorkshopBySlug,
  listWorkshopsForAdmin,
  listWorkshopsForDirectory,
  upsertWorkshopRecord,
} from "../src/lib/workshops/directory.ts";

function memoryDb() {
  const db = new DatabaseSync(":memory:");
  db.exec("PRAGMA foreign_keys = ON;");
  const client = {
    async execute(stmt) {
      const prepared = db.prepare(stmt.sql);
      const args = stmt.args ?? [];
      if (/^\s*(SELECT|PRAGMA)|RETURNING\s+/i.test(stmt.sql)) {
        return { rows: prepared.all(...args) };
      }
      const info = prepared.run(...args);
      return { rows: [], rowsAffected: Number(info.changes ?? 0) };
    },
    async batch(statements) {
      db.exec("BEGIN");
      try {
        const results = [];
        for (const stmt of statements) {
          results.push(await this.execute(stmt));
        }
        db.exec("COMMIT");
        return results;
      } catch (err) {
        db.exec("ROLLBACK");
        throw err;
      }
    },
  };
  return { db, client };
}

test("workshops run from DB and support admin CRUD without modifying static files", async () => {
  const { db, client } = memoryDb();
  try {
    await migratePosts(client);
    const seeded = await listWorkshopsForDirectory(client);
    assert.ok(seeded.length >= 7);
    assert.ok(seeded.some((w) => w.slug === "pfb-customs"));
    const bySlug = await getWorkshopBySlug(client, "bengaluru-motorcycles");
    assert.equal(bySlug?.area, "North-East / Banaswadi & Indiranagar");

    const created = await upsertWorkshopRecord(client, {
      slug: "hebbal-wrench-co",
      name: "Hebbal Wrench Co",
      area: "North / Hebbal & Yelahanka",
      specialities: ["Chain & Sprocket", "Brake Bleed"],
      attribution: "Admin added",
      summary: "Reliable diagnostics and suspension servicing near outer ring road.",
      disclaimer: "Call before visiting.",
      mapUrl: "https://maps.google.com/?q=13.0,77.6",
      imageUrl: "",
      sourceUrl: "https://www.reddit.com/r/bangalorebikes/",
      sourceLabel: "r/BangaloreBikes",
      published: true,
      sortOrder: 10,
    });
    assert.equal(created.slug, "hebbal-wrench-co");

    await upsertWorkshopRecord(client, {
      ...created,
      published: false,
      summary: "Temporarily hidden while verifying new bay address.",
    });
    const visibleAfterHide = await listWorkshopsForDirectory(client);
    assert.ok(!visibleAfterHide.some((w) => w.slug === "hebbal-wrench-co"));
    const allAdmin = await listWorkshopsForAdmin(client);
    assert.ok(allAdmin.some((w) => w.slug === "hebbal-wrench-co" && !w.published));

    assert.equal(await deleteWorkshopRecord(client, "hebbal-wrench-co"), true);
    assert.equal(await deleteWorkshopRecord(client, "hebbal-wrench-co"), false);
  } finally {
    db.close();
  }
});

test("destinations DB CRUD updates picker, published SEO pages, and deletes cleanly", async () => {
  const { db, client } = memoryDb();
  try {
    await migrateDestinations(client);
    const saved = await upsertDestinationRecord(client, {
      id: "kanakapura-twisties",
      name: "Kanakapura Twisties",
      kind: "Hills & Curves",
      address: "Kanakapura Road, Karnataka",
      latitude: 12.55,
      longitude: 77.42,
      distanceKm: 58,
      description: "Early morning tarmac curves before the heat picks up.",
      category: "Road",
      tags: ["breakfast", "curves"],
      archivePath: null,
      imageUrl: "https://images.unsplash.com/photo-1558981403-c5f9899a28bc",
      published: true,
    });
    assert.equal(saved.published, true);
    assert.equal(saved.imageUrl, "https://images.unsplash.com/photo-1558981403-c5f9899a28bc");
    const pubDest = await getPublishedDestination(client, "kanakapura-twisties");
    assert.equal(pubDest?.imageUrl, "https://images.unsplash.com/photo-1558981403-c5f9899a28bc");

    const picker = await listDestinationsForPicker(client, 100);
    assert.ok(picker.some((p) => p.id === "kanakapura-twisties" && p.published));

    assert.equal(await deleteDestinationRecord(client, "kanakapura-twisties"), true);
    assert.equal(await getPublishedDestination(client, "kanakapura-twisties"), null);
  } finally {
    db.close();
  }
});

test("author unpublish, engagement metrics, admin comments, and community ride reopen work end-to-end", async () => {
  const { db, client } = memoryDb();
  try {
    await migratePosts(client);
    const now = new Date().toISOString();
    const author = await insertUser(client, {
      email: "trusted@example.test",
      displayName: "Trusted Rider",
      handle: "trusted-rider",
      role: "rider",
      createdAt: now,
      passwordHash: "hash",
    });
    await markEmailVerified(client, author.id, now, "moderator");

    const draft = await createDraft(client, {
      authorId: author.id,
      input: {
        title: "Morning ride notes along NH 44",
        summary: "Short tarmac loop north of Devanahalli with clean chai stops.",
        bodyMd: "Roll out by 05:45 to beat airport highway traffic and return by 09:30.",
        tags: ["breakfast"],
      },
    });
    const pub = await submitPost(client, {
      id: draft.id,
      authorId: author.id,
      expectedVersion: draft.version,
      publish: true,
    });
    assert.equal(pub.status, "published");

    await client.execute({
      sql: `INSERT INTO post_comments (id, post_id, author_id, body_md, body_html, status, created_at)
            VALUES ('c1', ?, ?, 'Clean route tip!', '<p>Clean route tip!</p>', 'published', ?)`,
      args: [pub.id, author.id, now],
    });
    const eng = await getAuthorPostEngagement(client, author.id);
    assert.equal(eng[pub.id]?.comments, 1);

    const adminPosts = await listPostsForAdmin(client, { status: "published" });
    assert.equal(adminPosts.length, 1);
    assert.equal(adminPosts[0].commentCount, 1);

    const comments = await listRecentCommentsForAdmin(client, 10);
    assert.equal(comments.length, 1);
    assert.equal(await deleteCommentAsAdmin(client, "c1"), true);
    assert.equal((await listRecentCommentsForAdmin(client, 10)).length, 0);

    const unpublished = await unpublishOwnPost(client, {
      id: pub.id,
      actorId: author.id,
      expectedVersion: pub.version,
    });
    assert.equal(unpublished.status, "unpublished");

    const start = new Date(Date.now() + 86_400_000).toISOString();
    const end = new Date(Date.now() + 97_200_000).toISOString();
    const ride = await createCommunityRide(client, {
      authorId: author.id,
      ride: {
        title: "Sunday Kolar Highway Cruise",
        description: "Smooth 4-lane highway breakfast run ending before midday heat.",
        startsAt: start,
        endsAt: end,
        meetingPoint: "KR Puram Hanging Bridge",
        destination: "Kolar CCD",
        distanceKm: 75,
        pace: "Moderate 80-95 km/h",
      },
    });
    await cancelCommunityRide(client, {
      slug: ride.slug,
      user: { id: author.id, role: "moderator" },
      reason: "Heavy forecast rain",
    });
    assert.equal(await reopenCommunityRide(client, ride.slug), true);
    const list = await listCommunityRidesWithCounts(client, author.id);
    assert.equal(list[0]?.status, "scheduled");
  } finally {
    db.close();
  }
});

import assert from "node:assert/strict";
import test from "node:test";
import { DatabaseSync } from "node:sqlite";

import { migrateDestinations } from "../src/lib/destinations/migrate.ts";
import {
  savedPlaceDescription,
  savedPlaceKind,
  savedPlaceMapsUrl,
  savedPlacePath,
} from "../src/lib/destinations/model.ts";
import {
  archivePathForSavedPlace,
  createArchiveIndex,
  selectPublishedSavedPlaceIds,
} from "../src/lib/destinations/publish.ts";
import {
  countDestinations,
  getDestination,
  getPublishedDestination,
  listAllDestinations,
  listDestinationLists,
  listDestinations,
  listPublishedDestinationIds,
  nearbyPublishedDestinations,
  saveDestinations,
} from "../src/lib/destinations/repository.ts";

function fixture(t) {
  const db = new DatabaseSync(":memory:");
  t.after(() => db.close());
  const execute = async ({ sql, args = [] }) => {
    const prepared = db.prepare(sql);
    if (prepared.columns().length) return { rows: prepared.all(...args) };
    const result = prepared.run(...args);
    return { rows: [], rowsAffected: Number(result.changes) };
  };
  const client = {
    execute,
    async batch(statements, mode) {
      assert.equal(mode, "write");
      db.exec("BEGIN IMMEDIATE");
      try {
        const results = [];
        for (const entry of statements) results.push(await execute(entry));
        db.exec("COMMIT");
        return results;
      } catch (error) {
        db.exec("ROLLBACK");
        throw error;
      }
    },
  };
  return { db, client };
}

const WANT_TO_GO = {
  id: "want-to-go",
  title: "Want to go",
  note: "Someday",
  author: "A Rider",
  shareUrl: "https://maps.app.goo.gl/want",
  placeCount: 3,
};

const ONE_DAY = {
  id: "one-day-trips",
  title: "One day trips",
  note: null,
  author: "Another Rider",
  shareUrl: "https://maps.app.goo.gl/day",
  placeCount: 2,
};

function place(overrides = {}) {
  return {
    id: "nandi-hills",
    source: "maps",
    name: "Nandi Hills",
    kind: "hill",
    address: "Chikkaballapur",
    latitude: 13.3702,
    longitude: 77.6835,
    distanceKm: 48,
    description: "A hill with a temple and sunrise crowds.",
    category: "VIEWPOINT",
    tags: ["sunrise", "hill"],
    lists: [WANT_TO_GO],
    ftid: "0x123:0x456",
    mid: "/m/abc",
    archivePath: null,
    published: true,
    ...overrides,
  };
}

function seed(client, overrides = {}) {
  return saveDestinations(
    client,
    {
      destinations: [
        place(),
        place({
          id: "chunchi-falls",
          name: "Chunchi Falls",
          kind: "water body",
          address: "Kanakapura",
          latitude: 12.5594,
          longitude: 77.4391,
          distanceKm: 60,
          description: "Waterfalls below a rocky riverbed.",
          category: "WATERBODY",
          tags: [],
          lists: [WANT_TO_GO, ONE_DAY],
          ftid: null,
          mid: null,
        }),
        place({
          id: "dodda-alada-mara",
          source: "community",
          name: "Dodda Alada Mara",
          kind: "saved place",
          address: "Bengaluru",
          latitude: 13.006,
          longitude: 77.4465,
          distanceKm: 25,
          description: null,
          category: null,
          tags: [],
          lists: [],
          ftid: null,
          mid: null,
          published: false,
        }),
      ],
      ...overrides,
    },
    "2026-12-12T10:00:00.000Z",
  );
}

test("migration creates the destinations table", async (t) => {
  const { db, client } = fixture(t);
  const report = await migrateDestinations(client);
  assert.equal(report.statements, 4);
  const rows = db
    .prepare("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name")
    .all();
  assert.deepEqual(
    rows.map((row) => row.name),
    ["destinations"],
  );
});

test("saving stores list metadata with each destination", async (t) => {
  const { client } = fixture(t);
  await migrateDestinations(client);
  const result = await seed(client);
  assert.deepEqual(result, { destinations: 3, removed: 0 });

  const lists = await listDestinationLists(client);
  assert.deepEqual(
    lists.map((entry) => entry.id),
    ["one-day-trips", "want-to-go"],
  );
  assert.equal(lists[1].placeCount, 3);
  assert.equal(lists[1].author, "A Rider");

  const stored = await getDestination(client, "nandi-hills");
  assert.equal(stored.name, "Nandi Hills");
  assert.deepEqual(stored.lists.map((list) => list.id), ["want-to-go"]);
  assert.deepEqual(stored.tags, ["sunrise", "hill"]);
  assert.equal(stored.published, true);
});

test("directory filters by list, query and kind", async (t) => {
  const { client } = fixture(t);
  await migrateDestinations(client);
  await seed(client);

  assert.equal(await countDestinations(client), 3);
  assert.equal(await countDestinations(client, { list: "one-day-trips" }), 1);
  assert.equal(await countDestinations(client, { query: "falls" }), 1);
  assert.equal(await countDestinations(client, { query: "water body" }), 1);
  assert.equal(await countDestinations(client, { query: "nothing" }), 0);

  const page = await listDestinations(client, { limit: 2, offset: 0 });
  assert.equal(page.length, 2);
  assert.deepEqual(
    page.map((entry) => entry.id),
    ["dodda-alada-mara", "nandi-hills"],
  );

  const second = await listDestinations(client, { limit: 2, offset: 2 });
  assert.deepEqual(
    second.map((entry) => entry.id),
    ["chunchi-falls"],
  );
});

test("only published places get a page", async (t) => {
  const { client } = fixture(t);
  await migrateDestinations(client);
  await seed(client);

  assert.equal((await getPublishedDestination(client, "nandi-hills")).id, "nandi-hills");
  assert.equal(await getPublishedDestination(client, "dodda-alada-mara"), null);
  assert.equal(await getPublishedDestination(client, "missing"), null);
  assert.deepEqual(await listPublishedDestinationIds(client), [
    "nandi-hills",
    "chunchi-falls",
  ]);
});

test("nearby places exclude self, unpublished pins and far pins", async (t) => {
  const { client } = fixture(t);
  await migrateDestinations(client);
  await seed(client);

  const nandi = await getDestination(client, "nandi-hills");
  const nearby = await nearbyPublishedDestinations(client, nandi, 5, 120);
  assert.deepEqual(
    nearby.map((entry) => entry.place.id),
    ["chunchi-falls"],
  );
  assert.ok(nearby[0].km > 0 && nearby[0].km < 120);

  const chunchi = await getDestination(client, "chunchi-falls");
  const onlyNearby = await nearbyPublishedDestinations(client, chunchi, 5, 10);
  assert.deepEqual(onlyNearby, []);
});

test("a full replace removes rows that are no longer present", async (t) => {
  const { client } = fixture(t);
  await migrateDestinations(client);
  await seed(client);
  const result = await saveDestinations(
    client,
    { destinations: [place()] },
    "2026-12-13T10:00:00.000Z",
    { replaceAll: true },
  );
  assert.equal(result.removed, 2);
  assert.equal(await countDestinations(client), 1);
  assert.equal(await getDestination(client, "chunchi-falls"), null);
});

test("listAllDestinations returns every row for the importer", async (t) => {
  const { client } = fixture(t);
  await migrateDestinations(client);
  await seed(client);
  const rows = await listAllDestinations(client);
  assert.equal(rows.length, 3);
  assert.ok(rows.some((row) => row.source === "community"));
});

test("archive pages absorb matching pins", () => {
  const archive = createArchiveIndex([
    { id: "5-nandi-hills", sourceNumber: "5", name: "Nandi Hills" },
    { id: "8-shivagange", sourceNumber: "8", name: "Shivagange" },
  ]);
  assert.equal(
    archivePathForSavedPlace("Nandi Hills", archive),
    "/destinations/nandi-hills",
  );
  assert.equal(
    archivePathForSavedPlace("Nandi Betta", archive),
    "/destinations/nandi-hills",
  );
  assert.equal(
    archivePathForSavedPlace("Shivagange Betta", archive),
    "/destinations/shivagange",
  );
  assert.equal(archivePathForSavedPlace("Chunchi Falls", archive), null);
});

test("publication skips archive matches, excluded ids and twins", () => {
  const archive = createArchiveIndex([
    { id: "5-nandi-hills", sourceNumber: "5", name: "Nandi Hills" },
  ]);
  const places = [
    { id: "nandi-hills", name: "Nandi Hills", latitude: 13.37, longitude: 77.68, description: "Archive copy" },
    { id: "subbanna-mess", name: "Subbanna Mess", latitude: 12.66, longitude: 76.6, description: "Town copy" },
    { id: "chunchi-falls", name: "Chunchi Falls", latitude: 12.55, longitude: 77.43, description: "Short" },
    { id: "chunchi-falls-copy", name: "Chunchi Falls", latitude: 12.5502, longitude: 77.4302, description: "A much longer description of the falls" },
    { id: "no-copy", name: "No Copy", latitude: 12.1, longitude: 77.1, description: null },
  ];
  const published = selectPublishedSavedPlaceIds(places, archive);
  assert.deepEqual([...published], ["chunchi-falls-copy"]);
});

test("presentation helpers describe distance and kind honestly", () => {
  assert.equal(savedPlaceKind({ category: "WATERBODY" }), "water body");
  assert.equal(savedPlaceKind({ category: "viewpoint" }), "viewpoint");
  assert.equal(savedPlaceKind({ category: null }), "saved place");
  assert.equal(savedPlacePath("chunchi-falls"), "/destinations/saved/chunchi-falls");
  assert.match(
    savedPlaceMapsUrl({ latitude: 12.55, longitude: 77.43 }),
    /^https:\/\/www\.google\.com\/maps\/search\/\?api=1&query=12\.55%2C77\.43$/,
  );
  const text = savedPlaceDescription({
    id: "x",
    name: "Chunchi Falls",
    latitude: 12.55,
    longitude: 77.43,
    distanceKm: 60,
    description: "Waterfalls below a rocky riverbed.",
    category: "WATERBODY",
  });
  assert.match(text, /water body/);
  assert.match(text, /60 km in a straight line/);
  assert.ok(text.length <= 158);
});

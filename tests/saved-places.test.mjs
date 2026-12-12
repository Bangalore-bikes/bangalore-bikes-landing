import assert from "node:assert/strict";
import test from "node:test";
import { DatabaseSync } from "node:sqlite";

import { migrateSavedPlaces } from "../src/lib/places/migrate.ts";
import {
  savedPlaceDescription,
  savedPlaceKind,
  savedPlaceMapsUrl,
  savedPlacePath,
} from "../src/lib/places/model.ts";
import {
  archivePathForSavedPlace,
  createArchiveIndex,
  selectPublishedSavedPlaceIds,
} from "../src/lib/places/publish.ts";
import {
  countSavedPlaces,
  getPublishedSavedPlace,
  getSavedPlace,
  listPublishedSavedPlaceIds,
  listSavedPlaceLists,
  listSavedPlaces,
  nearbyPublishedSavedPlaces,
  saveSavedPlaces,
} from "../src/lib/places/repository.ts";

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

const LISTS = [
  {
    id: "want-to-go",
    title: "Want to go",
    note: "Someday",
    author: "A Rider",
    shareUrl: "https://maps.app.goo.gl/want",
    placeCount: 3,
  },
  {
    id: "one-day-trips",
    title: "One day trips",
    note: null,
    author: "Another Rider",
    shareUrl: "https://maps.app.goo.gl/day",
    placeCount: 2,
  },
];

function place(overrides = {}) {
  return {
    id: "nandi-hills",
    name: "Nandi Hills",
    kind: "hill",
    address: "Chikkaballapur",
    latitude: 13.3702,
    longitude: 77.6835,
    ftid: "0x123:0x456",
    mid: "/m/abc",
    lists: ["want-to-go"],
    distanceKm: 48,
    description: "A hill with a temple and sunrise crowds.",
    category: "VIEWPOINT",
    tags: ["sunrise", "hill"],
    archivePath: null,
    published: true,
    ...overrides,
  };
}

function seed(client, overrides = {}) {
  return saveSavedPlaces(
    client,
    {
      lists: LISTS,
      places: [
        place(),
        place({
          id: "chunchi-falls",
          name: "Chunchi Falls",
          kind: "water body",
          address: "Kanakapura",
          latitude: 12.5594,
          longitude: 77.4391,
          ftid: null,
          mid: null,
          lists: ["want-to-go", "one-day-trips"],
          distanceKm: 60,
          description: "Waterfalls below a rocky riverbed.",
          category: "WATERBODY",
          tags: [],
          published: true,
        }),
        place({
          id: "dodda-alada-mara",
          name: "Dodda Alada Mara",
          kind: "saved place",
          address: "Bengaluru",
          latitude: 13.006,
          longitude: 77.4465,
          ftid: null,
          mid: null,
          lists: [],
          distanceKm: 25,
          description: null,
          category: null,
          tags: [],
          published: false,
        }),
      ],
    },
    "2026-12-12T10:00:00.000Z",
  );
}

test("migration creates the saved-places tables", async (t) => {
  const { db, client } = fixture(t);
  const report = await migrateSavedPlaces(client);
  assert.equal(report.statements, 4);
  const rows = db
    .prepare(
      "SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name",
    )
    .all();
  const names = rows.map((row) => row.name);
  assert.ok(names.includes("saved_places"));
  assert.ok(names.includes("saved_place_lists"));
});

test("saving stores lists and places", async (t) => {
  const { client } = fixture(t);
  await migrateSavedPlaces(client);
  const result = await seed(client);
  assert.deepEqual(result, { lists: 2, places: 3, removed: 0 });

  const lists = await listSavedPlaceLists(client);
  assert.deepEqual(
    lists.map((entry) => entry.id),
    ["one-day-trips", "want-to-go"],
  );
  assert.equal(lists[1].placeCount, 3);

  const stored = await getSavedPlace(client, "nandi-hills");
  assert.equal(stored.name, "Nandi Hills");
  assert.deepEqual(stored.lists, ["want-to-go"]);
  assert.deepEqual(stored.tags, ["sunrise", "hill"]);
  assert.equal(stored.published, true);
});

test("directory filters by list, query and kind", async (t) => {
  const { client } = fixture(t);
  await migrateSavedPlaces(client);
  await seed(client);

  assert.equal(await countSavedPlaces(client), 3);
  assert.equal(await countSavedPlaces(client, { list: "one-day-trips" }), 1);
  assert.equal(await countSavedPlaces(client, { query: "falls" }), 1);
  assert.equal(await countSavedPlaces(client, { query: "water body" }), 1);
  assert.equal(await countSavedPlaces(client, { query: "nothing" }), 0);

  const page = await listSavedPlaces(client, { limit: 2, offset: 0 });
  assert.equal(page.length, 2);
  assert.deepEqual(
    page.map((entry) => entry.id),
    ["dodda-alada-mara", "nandi-hills"],
  );

  const second = await listSavedPlaces(client, { limit: 2, offset: 2 });
  assert.deepEqual(
    second.map((entry) => entry.id),
    ["chunchi-falls"],
  );
});

test("only published places get a page", async (t) => {
  const { client } = fixture(t);
  await migrateSavedPlaces(client);
  await seed(client);

  assert.equal(
    (await getPublishedSavedPlace(client, "nandi-hills")).id,
    "nandi-hills",
  );
  assert.equal(await getPublishedSavedPlace(client, "dodda-alada-mara"), null);
  assert.equal(await getPublishedSavedPlace(client, "missing"), null);
  assert.deepEqual(await listPublishedSavedPlaceIds(client), [
    "nandi-hills",
    "chunchi-falls",
  ]);
});

test("nearby places exclude self, unpublished pins and far pins", async (t) => {
  const { client } = fixture(t);
  await migrateSavedPlaces(client);
  await seed(client);

  const nandi = await getSavedPlace(client, "nandi-hills");
  const nearby = await nearbyPublishedSavedPlaces(client, nandi, 5, 120);
  assert.deepEqual(
    nearby.map((entry) => entry.place.id),
    ["chunchi-falls"],
  );
  assert.ok(nearby[0].km > 0 && nearby[0].km < 120);

  const chunchi = await getSavedPlace(client, "chunchi-falls");
  const onlyNearby = await nearbyPublishedSavedPlaces(client, chunchi, 5, 10);
  assert.deepEqual(onlyNearby, []);
});

test("a re-import removes rows that are no longer in the lists", async (t) => {
  const { client } = fixture(t);
  await migrateSavedPlaces(client);
  await seed(client);
  const result = await saveSavedPlaces(
    client,
    { lists: LISTS, places: [place()] },
    "2026-12-13T10:00:00.000Z",
  );
  assert.equal(result.removed, 2);
  assert.equal(await countSavedPlaces(client), 1);
  assert.equal(await getSavedPlace(client, "chunchi-falls"), null);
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
    {
      id: "nandi-hills",
      name: "Nandi Hills",
      latitude: 13.37,
      longitude: 77.68,
      description: "Archive copy",
    },
    {
      id: "subbanna-mess",
      name: "Subbanna Mess",
      latitude: 12.66,
      longitude: 76.6,
      description: "Town copy",
    },
    {
      id: "chunchi-falls",
      name: "Chunchi Falls",
      latitude: 12.55,
      longitude: 77.43,
      description: "Short",
    },
    {
      id: "chunchi-falls-copy",
      name: "Chunchi Falls",
      latitude: 12.5502,
      longitude: 77.4302,
      description: "A much longer description of the falls",
    },
    {
      id: "no-copy",
      name: "No Copy",
      latitude: 12.1,
      longitude: 77.1,
      description: null,
    },
  ];
  const published = selectPublishedSavedPlaceIds(places, archive);
  assert.deepEqual([...published], ["chunchi-falls-copy"]);
});

test("presentation helpers describe distance and kind honestly", () => {
  assert.equal(savedPlaceKind({ category: "WATERBODY" }), "water body");
  assert.equal(savedPlaceKind({ category: "viewpoint" }), "viewpoint");
  assert.equal(savedPlaceKind({ category: null }), "saved place");
  assert.equal(
    savedPlacePath("chunchi-falls"),
    "/destinations/saved/chunchi-falls",
  );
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

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import {
  distanceBetweenKm,
  nearbySavedPlaces,
  publishedSavedPlaces,
  savedPlaceDescription,
  savedPlaceKind,
  savedPlaceMapsUrl,
  savedPlacePath,
  savedPlaceSchema,
  savedPlacesArchiveSchema,
  savedPlacePageTitle,
} from "../src/lib/savedPlaces.ts";

const data = savedPlacesArchiveSchema.parse(
  JSON.parse(
    readFileSync(
      new URL("../src/data/saved-places.json", import.meta.url),
      "utf8",
    ),
  ),
);
const archive = JSON.parse(
  readFileSync(
    new URL("../src/data/wiki-destinations.json", import.meta.url),
    "utf8",
  ),
);
const pages = publishedSavedPlaces(data.places, archive.rows);

const place = (overrides) =>
  savedPlaceSchema.parse({
    id: "test-place",
    name: "Test Place",
    address: "Somewhere, Karnataka",
    latitude: 12.9,
    longitude: 77.5,
    ftid: null,
    mid: null,
    lists: [],
    distanceKm: 40,
    ...overrides,
  });

test("the saved places dataset parses and has unique ids", () => {
  assert.ok(data.places.length > 700);
  assert.equal(
    new Set(data.places.map((entry) => entry.id)).size,
    data.places.length,
  );
});

test("every list id used by a place is declared", () => {
  const declared = new Set(data.lists.map((list) => list.id));
  for (const entry of data.places) {
    for (const list of entry.lists)
      assert.ok(declared.has(list), `${entry.name}: ${list}`);
    assert.ok(entry.lists.length <= declared.size);
  }
});

test("declared list counts match the places that carry them", () => {
  for (const list of data.lists) {
    const actual = data.places.filter((entry) =>
      entry.lists.includes(list.id),
    ).length;
    assert.ok(actual > 0, `${list.id} has no places`);
    assert.ok(
      actual <= list.placeCount,
      `${list.id}: ${actual} > ${list.placeCount}`,
    );
  }
});

test("distances are whole kilometres and coordinates are real", () => {
  for (const entry of data.places) {
    assert.ok(
      Number.isInteger(entry.distanceKm) && entry.distanceKm >= 0,
      entry.name,
    );
    // The want-to-go list reaches the Himalayas, so these are India-wide bounds.
    assert.ok(
      entry.latitude >= 6 && entry.latitude <= 36,
      `${entry.name} latitude`,
    );
    assert.ok(
      entry.longitude >= 68 && entry.longitude <= 98,
      `${entry.name} longitude`,
    );
  }
});

test("only described places with their own subject become pages", () => {
  assert.ok(pages.length > 30);
  for (const entry of pages) assert.ok(entry.description);
  assert.equal(new Set(pages.map((entry) => entry.id)).size, pages.length);
  const archiveKeys = new Set(
    archive.rows.map((row) =>
      row.name.toLowerCase().replace(/[^a-z0-9]+/g, ""),
    ),
  );
  for (const entry of pages) {
    const key = entry.name.toLowerCase().replace(/[^a-z0-9]+/g, "");
    const covered = [...archiveKeys].some(
      (slug) => slug.length >= 6 && key.includes(slug),
    );
    assert.ok(!covered, `${entry.name} repeats a worksheet page`);
  }
});

test("page selection collapses duplicate pins and identical names", () => {
  for (let i = 0; i < pages.length; i += 1) {
    for (let j = i + 1; j < pages.length; j += 1) {
      const nameMatch =
        pages[i].name.toLowerCase().replace(/[^a-z0-9]+/g, "") ===
        pages[j].name.toLowerCase().replace(/[^a-z0-9]+/g, "");
      const close = distanceBetweenKm(pages[i], pages[j]) < 0.5;
      assert.ok(!(nameMatch || close), `${pages[i].name} / ${pages[j].name}`);
    }
  }
});

test("published places stay in distance order", () => {
  for (let i = 1; i < pages.length; i += 1) {
    assert.ok(pages[i - 1].distanceKm <= pages[i].distanceKm);
  }
});

test("page titles and descriptions are unique and short enough", () => {
  const titles = new Set();
  for (const entry of pages) {
    const title = savedPlacePageTitle(entry);
    const description = savedPlaceDescription(entry);
    assert.ok(title.includes(entry.name));
    assert.ok(
      description.length <= 158,
      `${entry.name}: ${description.length}`,
    );
    assert.ok(description.includes(entry.name));
    assert.ok(!titles.has(title), title);
    titles.add(title);
  }
});

test("map links carry the pin, never a guessed name", () => {
  const url = savedPlaceMapsUrl(
    place({ latitude: 12.2958, longitude: 76.6394 }),
  );
  assert.equal(
    url,
    "https://www.google.com/maps/search/?api=1&query=12.2958%2C76.6394",
  );
  assert.ok(url.startsWith("https://"));
});

test("kinds fall back to the recorded category and then to a neutral label", () => {
  assert.equal(savedPlaceKind(place({ category: "WATERBODY" })), "water body");
  assert.equal(
    savedPlaceKind(place({ category: "Heritage Monument" })),
    "heritage monument",
  );
  assert.equal(savedPlaceKind(place({})), "saved place");
});

test("nearby places exclude the subject and stay inside the radius", () => {
  const subject = place({ id: "subject", latitude: 12.9, longitude: 77.5 });
  const close = place({ id: "close", latitude: 12.95, longitude: 77.5 });
  const far = place({ id: "far", latitude: 14.5, longitude: 77.5 });
  const result = nearbySavedPlaces(subject, [subject, close, far], 4, 30);
  assert.deepEqual(
    result.map((entry) => entry.place.id),
    ["close"],
  );
  assert.ok(result[0].km > 0 && result[0].km < 30);
});

test("paths are stable and slug shaped", () => {
  assert.equal(
    savedPlacePath("chunchi-falls"),
    "/destinations/saved/chunchi-falls",
  );
  for (const entry of pages) assert.match(entry.id, /^[a-z0-9-]+$/);
});

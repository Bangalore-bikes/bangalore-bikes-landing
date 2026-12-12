#!/usr/bin/env node
/**
 * Builds src/data/saved-places.json from three public Google Maps lists plus
 * an optional export of the community places table (which carries the written
 * descriptions).
 *
 *   node scripts/import-saved-places.mjs --places <places_rows.json>
 *
 * The lists are read through the same JSON endpoint the Maps web app uses for
 * shared lists. It needs no session and returns name, address, coordinates and
 * the Google place identifiers. Re-run this when a list changes; the output is
 * checked in, so the build never talks to Google.
 */
import { readFileSync, writeFileSync } from "node:fs";

const LISTS = [
  {
    id: "want-to-go",
    shareUrl: "https://maps.app.goo.gl/xH8GFYXmnYUN5Luc8",
    listId: "1b4n2pIEdAIr9Nkpztb6uMSeyLJM",
  },
  {
    id: "breakfast-rides",
    shareUrl: "https://maps.app.goo.gl/HRbgxMuDiqvkvKtN6",
    listId: "STTQQWF5_MmF8fHbgY5JSoevj24fsg",
  },
  {
    id: "one-day-trips",
    shareUrl: "https://maps.app.goo.gl/hP2umn3SPZxiSMKy9",
    listId: "ZYk5fBFVNTu9JlhbK454GAf7gBgiyQ",
  },
];

const BENGALURU = { lat: 12.9716, lng: 77.5946 };
const EARTH_KM = 6371;
const MATCH_RADIUS_KM = 0.4;
const OUT = new URL("../src/data/saved-places.json", import.meta.url);

const rad = (degrees) => (degrees * Math.PI) / 180;
const normalize = (value) => value.toLowerCase().replace(/[^a-z0-9]/g, "");
const slugify = (value) =>
  value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

function kmBetween(aLat, aLng, bLat, bLng) {
  const dLat = rad(bLat - aLat);
  const dLng = rad(bLng - aLng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(aLat)) * Math.cos(rad(bLat)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_KM * Math.asin(Math.sqrt(h));
}

function parseTags(raw) {
  try {
    const parsed = JSON.parse(raw ?? "[]");
    return Array.isArray(parsed)
      ? parsed.filter((tag) => typeof tag === "string" && tag.trim())
      : [];
  } catch {
    return [];
  }
}

async function fetchList({ listId }) {
  const pb = `!1m4!1s${listId}!2e1!3m1!1e1!2e2!3e2!4i1000`;
  const url =
    "https://www.google.com/maps/preview/entitylist/getlist" +
    `?authuser=0&hl=en&gl=in&pb=${encodeURIComponent(pb)}`;
  const response = await fetch(url, {
    headers: {
      accept: "*/*",
      "accept-language": "en-US,en;q=0.9",
      "user-agent":
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36",
    },
  });
  if (!response.ok)
    throw new Error(`List ${listId} returned ${response.status}`);
  const text = (await response.text()).replace(/^\)\]\}'/, "");
  const [root] = JSON.parse(text);
  if (!Array.isArray(root?.[8]))
    throw new Error(`List ${listId} had no entries`);
  return {
    title: root[4],
    note: root[5] || null,
    author:
      typeof root[3]?.[0] === "string" ? root[3][0] : (root[3]?.[0]?.[0] ?? ""),
    entries: root[8],
  };
}

const placesArgIndex = process.argv.indexOf("--places");
const placesPath =
  placesArgIndex > -1 ? process.argv[placesArgIndex + 1] : null;
const editorial = placesPath
  ? JSON.parse(readFileSync(placesPath, "utf8")).filter((row) =>
      row.description?.trim(),
    )
  : [];

// One entry per real place. Lists are merged on the Google feature id, then
// the places table is attached by name or by being within 400 m.
const byKey = new Map();
const lists = [];

for (const config of LISTS) {
  const list = await fetchList(config);
  lists.push({
    id: config.id,
    title: list.title,
    note: list.note,
    author: list.author,
    shareUrl: config.shareUrl,
    placeCount: list.entries.length,
  });

  for (const entry of list.entries) {
    const name = entry[2];
    const latitude = entry[1]?.[5]?.[2];
    const longitude = entry[1]?.[5]?.[3];
    if (typeof latitude !== "number" || typeof longitude !== "number") continue;
    const ftid = entry[1]?.[6]?.join(":") ?? null;
    const key =
      ftid ??
      `${normalize(name)}@${latitude.toFixed(3)},${longitude.toFixed(3)}`;
    const existing = byKey.get(key);
    if (existing) {
      if (!existing.lists.includes(config.id)) existing.lists.push(config.id);
      continue;
    }
    byKey.set(key, {
      name,
      address: entry[1]?.[4] ?? "",
      latitude,
      longitude,
      ftid,
      mid: entry[1]?.[7] ?? null,
      lists: [config.id],
    });
  }
}

// The same place is often pinned more than once in the same list. Collapse
// identical names that sit within 1 km of each other, keeping both list links.
const collapsed = [];
for (const place of byKey.values()) {
  const twin = collapsed.find(
    (other) =>
      normalize(other.name) === normalize(place.name) &&
      kmBetween(
        other.latitude,
        other.longitude,
        place.latitude,
        place.longitude,
      ) < 1,
  );
  if (!twin) {
    collapsed.push(place);
    continue;
  }
  for (const list of place.lists)
    if (!twin.lists.includes(list)) twin.lists.push(list);
}

// Attach each written description to exactly one place: exact name first, then
// the nearest unmatched match inside the radius. Whatever is left becomes its
// own entry so nothing from the community table is dropped.
const claimed = new Map();
const takenEditorial = new Set();

for (const place of collapsed) {
  const exact = editorial.find(
    (row) =>
      !takenEditorial.has(row) && normalize(row.name) === normalize(place.name),
  );
  if (exact) {
    claimed.set(place, exact);
    takenEditorial.add(exact);
  }
}

for (const place of collapsed) {
  if (claimed.has(place)) continue;
  let best = null;
  let bestKm = MATCH_RADIUS_KM;
  for (const row of editorial) {
    if (takenEditorial.has(row)) continue;
    const distance = kmBetween(
      place.latitude,
      place.longitude,
      row.latitude,
      row.longitude,
    );
    if (distance < bestKm) {
      best = row;
      bestKm = distance;
    }
  }
  if (best) {
    claimed.set(place, best);
    takenEditorial.add(best);
  }
}

for (const row of editorial) {
  if (takenEditorial.has(row)) continue;
  const place = {
    name: row.name,
    address: row.address ?? "",
    latitude: Number(row.latitude),
    longitude: Number(row.longitude),
    ftid: null,
    mid: null,
    lists: [],
  };
  collapsed.push(place);
  claimed.set(place, row);
  takenEditorial.add(row);
}

const used = new Set();
const places = collapsed
  .map((place, index) => {
    const match = claimed.get(place);
    let id = slugify(place.name) || `place-${index + 1}`;
    if (used.has(id)) id = `${id}-${index + 1}`;
    used.add(id);
    const tags = match ? parseTags(match.tags) : [];
    return {
      id,
      name: place.name,
      address: place.address,
      latitude: Number(place.latitude.toFixed(6)),
      longitude: Number(place.longitude.toFixed(6)),
      ftid: place.ftid,
      mid: place.mid,
      lists: place.lists,
      distanceKm: Math.round(
        kmBetween(
          BENGALURU.lat,
          BENGALURU.lng,
          place.latitude,
          place.longitude,
        ),
      ),
      ...(match
        ? {
            description: match.description.trim(),
            category: match.category?.trim() || null,
            tags,
          }
        : {}),
    };
  })
  .sort(
    (a, b) =>
      a.distanceKm - b.distanceKm ||
      a.name.localeCompare(b.name, "en", { sensitivity: "base" }),
  );

const data = {
  notice:
    "Saved places from three public Google Maps lists, joined with the community places record. Coordinates are Google's; distances are straight-line from central Bengaluru, never road distances.",
  lists,
  places,
};

writeFileSync(OUT, `${JSON.stringify(data, null, 2)}\n`);

const described = places.filter((place) => place.description);
console.log(`places: ${places.length}`);
console.log(`with a written description: ${described.length}`);
console.log(
  `inside 300 km: ${described.filter((place) => place.distanceKm <= 300).length}`,
);
console.log(
  `lists: ${lists.map((list) => `${list.id}=${list.placeCount}`).join(" ")}`,
);

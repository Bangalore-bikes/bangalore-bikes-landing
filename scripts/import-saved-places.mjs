#!/usr/bin/env node
/**
 * Load the three public Google Maps lists into the configured libSQL database.
 * Nothing is written into the repository: the database is the only copy.
 *
 *   npm run db:migrate:places
 *   npm run db:import:places
 *
 * Descriptions come from the community places record. Pass that export when it
 * is available; without it a re-import keeps the copy already in the database.
 *
 *   node --experimental-strip-types scripts/import-saved-places.mjs \
 *     --places <places_rows.json>
 *
 * `--seed <saved-places.json>` is a one-off bootstrap path for a dataset built
 * before the move to the database. It skips the network and writes those rows.
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import { createClient } from "@libsql/client";

import { baseDestinationSlug } from "../src/lib/destinations.ts";
import { migrateSavedPlaces } from "../src/lib/places/migrate.ts";
import { savedPlaceKind } from "../src/lib/places/model.ts";
import {
  archivePathForSavedPlace,
  createArchiveIndex,
  selectPublishedSavedPlaceIds,
} from "../src/lib/places/publish.ts";
import {
  listSavedPlacesForImport,
  saveSavedPlaces,
} from "../src/lib/places/repository.ts";
import { toStoreClient } from "../src/lib/sql-client.ts";

const root = fileURLToPath(new URL("..", import.meta.url));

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

function loadEnvFile(name) {
  const path = join(root, name);
  if (!existsSync(path)) return;
  for (const line of readFileSync(path, "utf8").split(/\r?\n/)) {
    const match = /^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/.exec(line);
    if (!match) continue;
    let value = match[2];
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (process.env[match[1]] === undefined) process.env[match[1]] = value;
  }
}

function abort(message) {
  console.error(`\nAborted: ${message}\n`);
  process.exit(1);
}

function argument(name) {
  const index = process.argv.indexOf(name);
  return index > -1 ? process.argv[index + 1] : null;
}

const rad = (degrees) => (degrees * Math.PI) / 180;
const normalize = (value) => value.toLowerCase().replace(/[^a-z0-9]/g, "");

function kmBetween(aLat, aLng, bLat, bLng) {
  const dLat = rad(bLat - aLat);
  const dLng = rad(bLng - aLng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(aLat)) * Math.cos(rad(bLat)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_KM * Math.asin(Math.sqrt(h));
}

function parseTags(raw) {
  if (Array.isArray(raw)) return raw.filter((tag) => typeof tag === "string");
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

function distanceFromBengaluru(place) {
  return Math.round(
    kmBetween(BENGALURU.lat, BENGALURU.lng, place.latitude, place.longitude),
  );
}

function uniqueId(name, used, index) {
  let id = baseDestinationSlug(name) || `place-${index + 1}`;
  if (used.has(id)) id = `${id}-${index + 1}`;
  let suffix = 2;
  while (used.has(id)) {
    id = `${baseDestinationSlug(name)}-${index + 1}-${suffix}`;
    suffix += 1;
  }
  used.add(id);
  return id;
}

function sortPlaces(places) {
  return places.sort(
    (a, b) =>
      a.distanceKm - b.distanceKm ||
      a.name.localeCompare(b.name, "en", { sensitivity: "base" }),
  );
}

function asEditorialRow(row) {
  return {
    name: String(row.name ?? "").trim(),
    description:
      typeof row.description === "string" && row.description.trim()
        ? row.description.trim()
        : null,
    category:
      typeof row.category === "string" && row.category.trim()
        ? row.category.trim()
        : null,
    tags: parseTags(row.tags),
    address: typeof row.address === "string" ? row.address : "",
    latitude: Number(row.latitude),
    longitude: Number(row.longitude),
  };
}

function editorialMatches(listPlaces, editorial) {
  const claimed = new Map();
  const taken = new Set();
  for (const place of listPlaces) {
    const exact = editorial.find(
      (row) => !taken.has(row) && normalize(row.name) === normalize(place.name),
    );
    if (exact) {
      claimed.set(place, exact);
      taken.add(exact);
    }
  }
  for (const place of listPlaces) {
    if (claimed.has(place)) continue;
    let best = null;
    let bestKm = MATCH_RADIUS_KM;
    for (const row of editorial) {
      if (taken.has(row)) continue;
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
      taken.add(best);
    }
  }
  return { claimed, taken };
}

async function buildFromLists() {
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
      if (typeof latitude !== "number" || typeof longitude !== "number")
        continue;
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

  // The same place is often pinned more than once in the same list.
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
    for (const list of place.lists) {
      if (!twin.lists.includes(list)) twin.lists.push(list);
    }
  }
  return { lists, collapsed };
}

function mergeEditorial(collapsed, editorial) {
  const { claimed, taken } = editorialMatches(collapsed, editorial);
  for (const row of editorial) {
    if (taken.has(row)) continue;
    if (!Number.isFinite(row.latitude) || !Number.isFinite(row.longitude)) {
      continue;
    }
    if (!row.name) continue;
    const place = {
      name: row.name,
      address: row.address,
      latitude: row.latitude,
      longitude: row.longitude,
      ftid: null,
      mid: null,
      lists: [],
      description: row.description,
      category: row.category,
      tags: row.tags,
    };
    collapsed.push(place);
    claimed.set(place, row);
    taken.add(row);
  }
  return claimed;
}

async function main() {
  loadEnvFile(".env.local");
  loadEnvFile(".env");

  const url = process.env.TURSO_DATABASE_URL?.trim();
  const authToken = process.env.TURSO_AUTH_TOKEN?.trim();
  if (!url) {
    abort(
      "TURSO_DATABASE_URL is not set. Configure the target database first.",
    );
  }
  if (!url.startsWith("file:") && !authToken) {
    abort(
      "TURSO_AUTH_TOKEN is not set. A remote database requires a write token.",
    );
  }

  const client = createClient(authToken ? { url, authToken } : { url });
  const store = toStoreClient(client);

  try {
    const target = new URL(url);
    console.log(
      `Target: ${target.protocol}//${target.host}${target.pathname === "/" ? "" : target.pathname}`,
    );
    await migrateSavedPlaces(store);

    const archiveRows = JSON.parse(
      readFileSync(join(root, "src/data/wiki-destinations.json"), "utf8"),
    ).rows;
    const archive = createArchiveIndex(archiveRows);

    const seedPath = argument("--seed");
    const placesPath = argument("--places");
    let lists;
    let places;

    let editorialSource = null;
    if (placesPath) {
      const raw = JSON.parse(readFileSync(placesPath, "utf8"));
      editorialSource = (Array.isArray(raw) ? raw : (raw.places ?? []))
        .map(asEditorialRow)
        .filter((row) => row.description);
    }

    if (seedPath) {
      const seed = JSON.parse(readFileSync(seedPath, "utf8"));
      lists = seed.lists;
      places = seed.places.map((place) => ({
        ...place,
        kind: savedPlaceKind(place),
        distanceKm: Number.isFinite(place.distanceKm)
          ? place.distanceKm
          : distanceFromBengaluru(place),
        description: place.description ?? null,
        category: place.category ?? null,
        tags: parseTags(place.tags),
      }));
      places = sortPlaces(places);
    } else {
      const built = await buildFromLists();
      lists = built.lists;

      if (!editorialSource) {
        const existing = await listSavedPlacesForImport(store);
        editorialSource = existing
          .filter((row) => row.description)
          .map((row) => ({
            ...row,
            address: "",
            tags: row.tags ?? [],
          }));
      }

      const claimed = mergeEditorial(built.collapsed, editorialSource ?? []);
      const used = new Set();
      places = sortPlaces(
        built.collapsed.map((place, index) => {
          const row = claimed.get(place);
          const id = uniqueId(place.name, used, index);
          return {
            id,
            name: place.name,
            address: place.address,
            latitude: Number(place.latitude.toFixed(6)),
            longitude: Number(place.longitude.toFixed(6)),
            ftid: place.ftid,
            mid: place.mid,
            lists: place.lists,
            distanceKm: distanceFromBengaluru(place),
            description: row?.description ?? null,
            category: row?.category ?? null,
            tags: row?.tags ?? [],
            kind: savedPlaceKind({ category: row?.category ?? null }),
          };
        }),
      );
    }

    const published = selectPublishedSavedPlaceIds(places, archive);
    const rows = places.map((place) => ({
      ...place,
      kind: savedPlaceKind(place),
      archivePath: null,
      published: published.has(place.id),
    }));

    // A pin that the archive already covers keeps its worksheet link, whether
    // or not it has copy of its own. Import-time decisions live in the row, so
    // the pages never need the static worksheet.
    for (const row of rows) {
      // Imported lazily to keep the pure publish helpers free of I/O.
      const match = archivePathForSavedPlace(row.name, archive);
      row.archivePath = match;
      if (match) row.published = false;
    }

    const result = await saveSavedPlaces(
      store,
      { lists, places: rows },
      new Date().toISOString(),
    );

    const withCopy = rows.filter((row) => row.description).length;
    const internal = rows.filter((row) => row.published).length;
    const archiveLinked = rows.filter((row) => row.archivePath).length;
    console.log(`places: ${result.places}`);
    console.log(`with written copy: ${withCopy}`);
    console.log(`pages published: ${internal}`);
    console.log(`linked to 2010 worksheet: ${archiveLinked}`);
    console.log(`stale rows removed: ${result.removed}`);
    console.log(
      `lists: ${lists.map((list) => `${list.id}=${list.placeCount}`).join(" ")}`,
    );
  } finally {
    client.close();
  }
}

// The archive helper is imported with the publish helpers above so the row
// carries its worksheet link without another lookup at request time.

main().catch((error) => {
  abort(error instanceof Error ? error.message : String(error));
});

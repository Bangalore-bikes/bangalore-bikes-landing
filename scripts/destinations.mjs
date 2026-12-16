#!/usr/bin/env node
/**
 * Bulk import and export for the `destinations` table. The database is the only
 * copy of the places; nothing is written into the repository.
 *
 *   npm run db:migrate:destinations
 *   npm run places:import
 *   npm run places:import -- --list "https://maps.app.goo.gl/..."
 *   npm run places:export -- --out places.json
 *   npm run places:export -- --format csv --out places.csv
 *
 * A Google Maps share link is resolved to the list id the same way the Maps
 * web app does, then read through its public JSON endpoint. Descriptions come
 * from the community places export when supplied; otherwise copy already in the
 * database is kept.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import { createClient } from "@libsql/client";

import { baseDestinationSlug } from "../src/lib/destinations.ts";
import { migrateDestinations } from "../src/lib/destinations/migrate.ts";
import {
  distanceBetweenKm,
  savedPlaceKind,
} from "../src/lib/destinations/model.ts";
import {
  archivePathForSavedPlace,
  createArchiveIndex,
  selectPublishedSavedPlaceIds,
} from "../src/lib/destinations/publish.ts";
import {
  listAllDestinations,
  saveDestinations,
} from "../src/lib/destinations/repository.ts";
import { toStoreClient } from "../src/lib/sql-client.ts";

const root = fileURLToPath(new URL("..", import.meta.url));

const DEFAULT_LISTS = [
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

function valuesFor(name) {
  const values = [];
  for (let index = 0; index < process.argv.length; index += 1) {
    if (process.argv[index] === name && process.argv[index + 1]) {
      values.push(process.argv[index + 1]);
    }
  }
  return values;
}

function valueFor(name) {
  return valuesFor(name)[0] ?? null;
}

function hasFlag(name) {
  return process.argv.includes(name);
}

const normalize = (value) => value.toLowerCase().replace(/[^a-z0-9]/g, "");

function slugify(value) {
  return baseDestinationSlug(value);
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

function distanceFromBengaluru(place) {
  return Math.round(
    distanceBetweenKm(
      { latitude: BENGALURU.lat, longitude: BENGALURU.lng },
      place,
    ),
  );
}

function uniqueId(name, used, index = 0) {
  const base = slugify(name) || `place-${index + 1}`;
  let id = base;
  let suffix = 2;
  while (used.has(id)) {
    id = `${base}-${suffix}`;
    suffix += 1;
  }
  used.add(id);
  return id;
}

async function resolveListId(input) {
  const trimmed = input.trim();
  if (/^[A-Za-z0-9_-]{10,}$/.test(trimmed)) return trimmed;
  let url;
  try {
    url = new URL(trimmed);
  } catch {
    throw new Error(`Not a Maps link or list id: ${input}`);
  }
  if (!/^(maps\.app\.goo\.gl|(www\.)?google\.[a-z.]+)$/i.test(url.hostname)) {
    throw new Error(`Not a Google Maps link: ${input}`);
  }
  const response = await fetch(url, {
    redirect: "follow",
    headers: {
      accept: "text/html",
      "user-agent":
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36",
    },
  });
  const finalUrl = response.url;
  const match =
    /!2s([A-Za-z0-9_-]{10,})!3e/.exec(finalUrl) ??
    /!1s([A-Za-z0-9_-]{10,})/.exec(finalUrl) ??
    /\/placelists\/list\/([A-Za-z0-9_-]{10,})/.exec(finalUrl);
  if (!match) {
    throw new Error(
      `Could not find a list id in ${finalUrl}. Open the list in Maps, share it, and pass the share link.`,
    );
  }
  return match[1];
}

async function fetchList(listId) {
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
  if (!response.ok) throw new Error(`List ${listId} returned ${response.status}`);
  const text = (await response.text()).replace(/^\)\]\}'/, "");
  const [data] = JSON.parse(text);
  if (!Array.isArray(data?.[8])) throw new Error(`List ${listId} had no entries`);
  return {
    title: String(data[4] ?? "Saved places"),
    note: data[5] ? String(data[5]) : null,
    author:
      typeof data[3]?.[0] === "string"
        ? data[3][0]
        : (data[3]?.[0]?.[0] ?? ""),
    entries: data[8],
  };
}

function listRecord(config, list) {
  return {
    id: config.id,
    title: list.title,
    note: list.note,
    author: list.author,
    shareUrl: config.shareUrl,
    placeCount: list.entries.length,
  };
}

function listObject(list) {
  return {
    id: list.id,
    title: list.title,
    note: list.note,
    author: list.author,
    shareUrl: list.shareUrl,
    placeCount: list.placeCount,
  };
}

function sameListMembership(left, right) {
  return left.some((list) => list.id === right.id);
}

function addMembership(lists, list) {
  if (sameListMembership(lists, list)) return;
  lists.push(listObject(list));
}

function findExisting(existing, pin) {
  if (pin.ftid) {
    const byFtid = existing.find((row) => row.ftid === pin.ftid);
    if (byFtid) return byFtid;
  }
  const name = normalize(pin.name);
  return (
    existing.find(
      (row) =>
        normalize(row.name) === name &&
        distanceBetweenKm(row, pin) < MATCH_RADIUS_KM,
    ) ?? null
  );
}

function attachEditorial(rows, editorial) {
  const taken = new Set();
  // Editorial that already sits on a row is used up. Without this, a second
  // run would add every described place a second time.
  for (const entry of editorial) {
    const alreadyOnRow = rows.some(
      (row) =>
        row.description && distanceBetweenKm(row, entry) < MATCH_RADIUS_KM,
    );
    if (alreadyOnRow) taken.add(entry);
  }
  for (const row of rows) {
    if (row.description) continue;
    const exact = editorial.find(
      (entry) =>
        !taken.has(entry) && normalize(entry.name) === normalize(row.name),
    );
    if (exact) {
      row.description = exact.description;
      row.category = exact.category ?? row.category;
      row.tags = exact.tags ?? row.tags;
      taken.add(exact);
    }
  }
  for (const row of rows) {
    if (row.description) continue;
    let best = null;
    let bestKm = MATCH_RADIUS_KM;
    for (const entry of editorial) {
      if (taken.has(entry)) continue;
      const km = distanceBetweenKm(row, entry);
      if (km < bestKm) {
        best = entry;
        bestKm = km;
      }
    }
    if (best) {
      row.description = best.description;
      row.category = best.category ?? row.category;
      row.tags = best.tags ?? row.tags;
      taken.add(best);
    }
  }
  for (const entry of editorial) {
    if (taken.has(entry)) continue;
    if (!Number.isFinite(entry.latitude) || !Number.isFinite(entry.longitude)) {
      continue;
    }
    rows.push({
      id: null,
      source: "community",
      name: entry.name,
      address: entry.address ?? "",
      latitude: entry.latitude,
      longitude: entry.longitude,
      description: entry.description,
      category: entry.category ?? null,
      tags: entry.tags ?? [],
      lists: [],
      ftid: null,
      mid: null,
    });
    taken.add(entry);
  }
}

function collapseDuplicates(rows) {
  const collapsed = [];
  for (const row of rows) {
    const twin = collapsed.find(
      (other) =>
        normalize(other.name) === normalize(row.name) &&
        distanceBetweenKm(other, row) < 1,
    );
    if (!twin) {
      collapsed.push(row);
      continue;
    }
    for (const list of row.lists) addMembership(twin.lists, list);
    if ((row.description?.length ?? 0) > (twin.description?.length ?? 0)) {
      twin.description = row.description;
      twin.category = row.category;
      twin.tags = row.tags;
    }
    twin.ftid = twin.ftid ?? row.ftid;
    twin.mid = twin.mid ?? row.mid;
    if (!twin.address && row.address) twin.address = row.address;
  }
  return collapsed;
}

function finalize(rows, archive) {
  const used = new Set(rows.map((row) => row.id).filter(Boolean));
  rows.forEach((row, index) => {
    if (!row.id) row.id = uniqueId(row.name, used, index);
  });

  const publishable = rows.map((row) => ({
    id: row.id,
    name: row.name,
    latitude: row.latitude,
    longitude: row.longitude,
    description: row.description,
  }));
  const published = selectPublishedSavedPlaceIds(publishable, archive);

  return rows.map((row) => {
    const archivePath = archivePathForSavedPlace(row.name, archive);
    return {
      ...row,
      source: row.lists.length > 0 ? "maps" : "community",
      kind: savedPlaceKind({ category: row.category }),
      distanceKm: distanceFromBengaluru(row),
      archivePath,
      published: !archivePath && published.has(row.id),
    };
  });
}

function normalizeListInput(value) {
  if (Array.isArray(value)) return value;
  return [];
}

/**
 * Copy already in the destinations table is the only place editorial text can
 * come from once the legacy tables are gone, so a re-run of the Maps import
 * never erases a description someone wrote.
 */
async function carriedOverEditorial(client) {
  try {
    const result = await client.execute(
      `SELECT name, address, latitude, longitude, description, category, tags
       FROM destinations
       WHERE description IS NOT NULL AND description <> ''
         AND source <> 'worksheet'`,
    );
    return result.rows.map((row) => ({
      name: String(row.name),
      address: String(row.address ?? ""),
      latitude: Number(row.latitude),
      longitude: Number(row.longitude),
      description: String(row.description),
      category:
        row.category === null || row.category === undefined
          ? null
          : String(row.category),
      tags: parseTags(row.tags),
    }));
  } catch {
    return [];
  }
}

async function editorialFromFile(path) {
  const raw = JSON.parse(readFileSync(path, "utf8"));
  const rows = Array.isArray(raw) ? raw : (raw.places ?? raw.destinations ?? []);
  return rows
    .map((row) => ({
      name: String(row.name ?? "").trim(),
      address: typeof row.address === "string" ? row.address : "",
      latitude: Number(row.latitude),
      longitude: Number(row.longitude),
      description:
        typeof row.description === "string" && row.description.trim()
          ? row.description.trim()
          : null,
      category:
        typeof row.category === "string" && row.category.trim()
          ? row.category.trim()
          : null,
      tags: parseTags(row.tags),
    }))
    .filter((row) => row.description && row.name);
}

async function importFromLists(client, listInputs, placesPath) {
  const configs = [];
  for (const input of listInputs) {
    const listId = await resolveListId(input);
    const known = DEFAULT_LISTS.find((entry) => entry.listId === listId);
    configs.push(
      known ?? { id: listId, shareUrl: input, listId },
    );
  }

  const fetched = [];
  for (const config of configs) {
    const list = await fetchList(config.listId);
    fetched.push({ config, list, record: listRecord(config, list) });
  }

  const existing = await listAllDestinations(client);
  const importedListIds = new Set(fetched.map((entry) => entry.record.id));
  const rows = existing.map((row) => ({
    ...row,
    lists: row.lists.filter((list) => !importedListIds.has(list.id)),
  }));

  for (const { list, record } of fetched) {
    for (const entry of list.entries) {
      const name = entry[2];
      const latitude = entry[1]?.[5]?.[2];
      const longitude = entry[1]?.[5]?.[3];
      if (typeof latitude !== "number" || typeof longitude !== "number") {
        continue;
      }
      const pin = {
        name: String(name),
        address: entry[1]?.[4] ?? "",
        latitude,
        longitude,
        ftid: entry[1]?.[6]?.join(":") ?? null,
        mid: entry[1]?.[7] ?? null,
      };
      const match = findExisting(rows, pin);
      if (match) {
        match.name = pin.name;
        match.address = pin.address || match.address;
        match.latitude = pin.latitude;
        match.longitude = pin.longitude;
        match.ftid = pin.ftid ?? match.ftid;
        match.mid = pin.mid ?? match.mid;
        addMembership(match.lists, record);
      } else {
        rows.push({
          id: null,
          source: "maps",
          name: pin.name,
          address: pin.address,
          latitude: pin.latitude,
          longitude: pin.longitude,
          description: null,
          category: null,
          tags: [],
          lists: [listObject(record)],
          ftid: pin.ftid,
          mid: pin.mid,
        });
      }
    }
  }

  const kept = rows.filter(
    (row) => row.lists.length > 0 || row.description,
  );

  const editorial = placesPath
    ? await editorialFromFile(placesPath)
    : await carriedOverEditorial(client);
  attachEditorial(kept, editorial);

  const finalRows = kept;
  const lists = fetched.map((entry) => entry.record);
  return { lists, rows: finalRows };
}

function importFromSeed(path) {
  const seed = JSON.parse(readFileSync(path, "utf8"));
  const lists = normalizeListInput(seed.lists);
  const byId = new Map(lists.map((list) => [list.id, list]));
  const rows = (seed.places ?? seed.destinations ?? []).map((place) => ({
    id: place.id ?? null,
    source: "maps",
    name: String(place.name),
    address: String(place.address ?? ""),
    latitude: Number(place.latitude),
    longitude: Number(place.longitude),
    description: place.description ?? null,
    category: place.category ?? null,
    tags: parseTags(place.tags),
    lists: normalizeListInput(place.lists).map(
      (id) => byId.get(id) ?? { id, title: id, note: null, author: "", shareUrl: "", placeCount: 0 },
    ),
    ftid: place.ftid ?? null,
    mid: place.mid ?? null,
  }));
  return { lists, rows };
}

function importFromExport(path) {
  const data = JSON.parse(readFileSync(path, "utf8"));
  const lists = normalizeListInput(data.lists);
  const byId = new Map(lists.map((list) => [list.id, list]));
  const rows = (data.destinations ?? data.places ?? []).map((place) => ({
    id: place.id ?? null,
    source: place.source ?? "maps",
    name: String(place.name),
    address: String(place.address ?? ""),
    latitude: Number(place.latitude),
    longitude: Number(place.longitude),
    description: place.description ?? null,
    category: place.category ?? null,
    tags: parseTags(place.tags),
    lists: normalizeListInput(place.lists).map((entry) => {
      if (typeof entry === "string") {
        return byId.get(entry) ?? {
          id: entry,
          title: entry,
          note: null,
          author: "",
          shareUrl: "",
          placeCount: 0,
        };
      }
      return entry;
    }),
    ftid: place.ftid ?? null,
    mid: place.mid ?? null,
  }));
  return { lists, rows };
}

function csvEscape(value) {
  const text = value === null || value === undefined ? "" : String(value);
  return /[",\n\r]/.test(text) ? '"' + text.replace(/"/g, '""') + '"' : text;
}

async function exportDestinations(client, format, outPath) {
  const rows = await listAllDestinations(client);
  const lists = [];
  const seen = new Set();
  for (const row of rows) {
    for (const list of row.lists) {
      if (seen.has(list.id)) continue;
      seen.add(list.id);
      lists.push(list);
    }
  }
  lists.sort((a, b) => a.title.localeCompare(b.title));

  if (format === "csv") {
    const header = [
      "id",
      "source",
      "name",
      "kind",
      "address",
      "latitude",
      "longitude",
      "distance_km",
      "description",
      "category",
      "tags",
      "lists",
      "ftid",
      "mid",
      "archive_path",
      "published",
      "google_maps_url",
    ];
    const lines = [header.join(",")];
    for (const row of rows) {
      lines.push(
        [
          row.id,
          row.source,
          row.name,
          row.kind,
          row.address,
          row.latitude,
          row.longitude,
          row.distanceKm,
          row.description ?? "",
          row.category ?? "",
          row.tags.join(";"),
          row.lists.map((list) => list.id).join(";"),
          row.ftid ?? "",
          row.mid ?? "",
          row.archivePath ?? "",
          row.published ? "true" : "false",
          `https://www.google.com/maps/search/?api=1&query=${row.latitude}%2C${row.longitude}`,
        ]
          .map(csvEscape)
          .join(","),
      );
    }
    const text = lines.join("\n") + "\n";
    if (outPath) writeFileSync(outPath, text);
    else process.stdout.write(text);
    return rows.length;
  }

  const payload = {
    version: 1,
    exportedAt: new Date().toISOString(),
    lists,
    destinations: rows.map((row) => ({
      id: row.id,
      source: row.source,
      name: row.name,
      kind: row.kind,
      address: row.address,
      latitude: row.latitude,
      longitude: row.longitude,
      distanceKm: row.distanceKm,
      description: row.description,
      category: row.category,
      tags: row.tags,
      lists: row.lists.map((list) => list.id),
      ftid: row.ftid,
      mid: row.mid,
      archivePath: row.archivePath,
      published: row.published,
    })),
  };
  const text = `${JSON.stringify(payload, null, 2)}\n`;
  if (outPath) writeFileSync(outPath, text);
  else process.stdout.write(text);
  return rows.length;
}

async function main() {
  loadEnvFile(".env.local");
  loadEnvFile(".env");

  const url = process.env.TURSO_DATABASE_URL?.trim();
  const authToken = process.env.TURSO_AUTH_TOKEN?.trim();
  if (!url) {
    abort("TURSO_DATABASE_URL is not set. Configure the target database first.");
  }
  if (!url.startsWith("file:") && !authToken) {
    abort("TURSO_AUTH_TOKEN is not set. A remote database requires a write token.");
  }

  const client = createClient(authToken ? { url, authToken } : { url });
  const store = toStoreClient(client);

  try {
    const target = new URL(url);
    console.log(
      `Target: ${target.protocol}//${target.host}${target.pathname === "/" ? "" : target.pathname}`,
    );

    const command = process.argv[2] ?? "import";

    if (command === "migrate") {
      const report = await migrateDestinations(store);
      console.log(`Statements: ${report.statements}`);
      console.log("destinations table is ready.");
      return;
    }

    if (command === "export") {
      await migrateDestinations(store);
      const format =
        valueFor("--format") ??
        (valueFor("--out")?.toLowerCase().endsWith(".csv") ? "csv" : "json");
      if (!["json", "csv"].includes(format)) {
        abort(`Unknown export format: ${format}`);
      }
      const count = await exportDestinations(
        store,
        format,
        valueFor("--out"),
      );
      if (valueFor("--out")) {
        console.log(`Exported ${count} destinations as ${format}.`);
      }
      return;
    }

    if (command === "cleanup-legacy") {
      if (!hasFlag("--yes")) {
        abort("Pass --yes to drop the old saved_places and saved_place_lists tables.");
      }
      const count = await client.execute("SELECT COUNT(*) AS n FROM destinations");
      if (Number(count.rows[0]?.n ?? 0) === 0) {
        abort("destinations is empty; refusing to drop the legacy tables.");
      }
      for (const table of ["saved_places", "saved_place_lists"]) {
        await client.execute(`DROP TABLE IF EXISTS ${table}`);
        console.log(`Dropped ${table}.`);
      }
      return;
    }

    if (command !== "import") {
      abort(`Unknown command: ${command}`);
    }

    await migrateDestinations(store);

    const filePath = valueFor("--file");
    const seedPath = valueFor("--seed");
    const placesPath = valueFor("--places");
    const listInputs = valuesFor("--list");
    let dataset;

    if (filePath) {
      dataset = importFromExport(filePath);
    } else if (seedPath) {
      dataset = importFromSeed(seedPath);
    } else {
      dataset = await importFromLists(
        store,
        listInputs.length > 0 ? listInputs : DEFAULT_LISTS.map((entry) => entry.shareUrl),
        placesPath,
      );
    }

    const archiveRows = JSON.parse(
      readFileSync(join(root, "src/data/wiki-destinations.json"), "utf8"),
    ).rows;
    const archive = createArchiveIndex(archiveRows);
    const rows = finalize(collapseDuplicates(dataset.rows), archive);

    if (hasFlag("--dry-run")) {
      console.log(`Dry run: ${rows.length} destinations, no writes.`);
      console.log(
        `Published: ${rows.filter((row) => row.published).length}; linked to worksheet: ${rows.filter((row) => row.archivePath).length}.`,
      );
      return;
    }

    const importedAt = new Date().toISOString();
    const result = await saveDestinations(
      store,
      { destinations: rows },
      importedAt,
      { replaceAll: true },
    );

    console.log(`destinations: ${result.destinations}`);
    console.log(`with written copy: ${rows.filter((row) => row.description).length}`);
    console.log(`pages published: ${rows.filter((row) => row.published).length}`);
    console.log(
      `linked to 2010 worksheet: ${rows.filter((row) => row.archivePath).length}`,
    );
    console.log(`stale rows removed: ${result.removed}`);
    console.log(
      `lists: ${dataset.lists.map((list) => `${list.id}=${list.placeCount}`).join(" ")}`,
    );
  } finally {
    client.close();
  }
}

main().catch((error) => {
  abort(error instanceof Error ? error.message : String(error));
});

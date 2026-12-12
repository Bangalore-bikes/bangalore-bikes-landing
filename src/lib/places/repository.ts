import type { SqlClient, SqlStatement, SqlValue } from "../content-store.ts";

/** Rows are written only by the importer; the site reads them. */

export type SavedPlaceListRecord = {
  id: string;
  title: string;
  note: string | null;
  author: string;
  shareUrl: string;
  placeCount: number;
};

export type SavedPlaceRecord = {
  id: string;
  name: string;
  kind: string;
  address: string;
  latitude: number;
  longitude: number;
  ftid: string | null;
  mid: string | null;
  lists: string[];
  distanceKm: number;
  description: string | null;
  category: string | null;
  tags: string[];
  /** Set when the 2010 worksheet already has a page for this place. */
  archivePath: string | null;
  published: boolean;
};

export type SavedPlaceFilters = {
  list?: string;
  query?: string;
};

const COLUMNS = `id, name, kind, address, latitude, longitude, ftid, mid,
  lists, distance_km, description, category, tags, archive_path, published`;

function parseArray(value: unknown): string[] {
  if (typeof value !== "string" || value === "") return [];
  try {
    const parsed: unknown = JSON.parse(value);
    return Array.isArray(parsed)
      ? parsed.filter((entry): entry is string => typeof entry === "string")
      : [];
  } catch {
    return [];
  }
}

function toPlace(row: Record<string, unknown>): SavedPlaceRecord {
  return {
    id: String(row.id),
    name: String(row.name),
    kind: String(row.kind),
    address: String(row.address ?? ""),
    latitude: Number(row.latitude),
    longitude: Number(row.longitude),
    ftid: row.ftid === null || row.ftid === undefined ? null : String(row.ftid),
    mid: row.mid === null || row.mid === undefined ? null : String(row.mid),
    lists: parseArray(row.lists),
    distanceKm: Number(row.distance_km),
    description:
      row.description === null || row.description === undefined
        ? null
        : String(row.description),
    category:
      row.category === null || row.category === undefined
        ? null
        : String(row.category),
    tags: parseArray(row.tags),
    archivePath:
      row.archive_path === null || row.archive_path === undefined
        ? null
        : String(row.archive_path),
    published: Number(row.published) === 1,
  };
}

function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (character) => "\\" + character);
}

function filtersToSql(filters: SavedPlaceFilters): {
  clause: string;
  args: SqlValue[];
} {
  const conditions: string[] = [];
  const args: SqlValue[] = [];
  const list = filters.list?.trim();
  if (list) {
    conditions.push(
      "EXISTS (SELECT 1 FROM json_each(saved_places.lists) WHERE json_each.value = ?)",
    );
    args.push(list);
  }
  const query = filters.query?.trim();
  if (query) {
    const needle = "%" + escapeLike(query) + "%";
    conditions.push(
      "(name LIKE ? ESCAPE '\\' OR address LIKE ? ESCAPE '\\' OR kind LIKE ? ESCAPE '\\')",
    );
    args.push(needle, needle, needle);
  }
  return {
    clause: conditions.length ? " WHERE " + conditions.join(" AND ") : "",
    args,
  };
}

export async function listSavedPlaceLists(
  client: SqlClient,
): Promise<SavedPlaceListRecord[]> {
  const result = await client.execute({
    sql: "SELECT id, title, note, author, share_url, place_count FROM saved_place_lists ORDER BY title",
  });
  return result.rows.map((row) => ({
    id: String(row.id),
    title: String(row.title),
    note: row.note === null ? null : String(row.note),
    author: String(row.author),
    shareUrl: String(row.share_url),
    placeCount: Number(row.place_count),
  }));
}

/** Existing copy is carried forward when a re-import runs without the places export. */
export type SavedPlaceImportRow = Pick<
  SavedPlaceRecord,
  "id" | "name" | "latitude" | "longitude" | "description" | "category" | "tags"
>;

export async function listSavedPlacesForImport(
  client: SqlClient,
): Promise<SavedPlaceImportRow[]> {
  const result = await client.execute({
    sql: "SELECT id, name, latitude, longitude, description, category, tags FROM saved_places",
  });
  return result.rows.map((row) => ({
    id: String(row.id),
    name: String(row.name),
    latitude: Number(row.latitude),
    longitude: Number(row.longitude),
    description:
      row.description === null || row.description === undefined
        ? null
        : String(row.description),
    category:
      row.category === null || row.category === undefined
        ? null
        : String(row.category),
    tags: parseArray(row.tags),
  }));
}

export async function countSavedPlaces(
  client: SqlClient,
  filters: SavedPlaceFilters = {},
): Promise<number> {
  const { clause, args } = filtersToSql(filters);
  const result = await client.execute({
    sql: "SELECT COUNT(*) AS total FROM saved_places" + clause,
    args,
  });
  return Number(result.rows[0]?.total ?? 0);
}

export async function listSavedPlaces(
  client: SqlClient,
  options: SavedPlaceFilters & { limit: number; offset: number },
): Promise<SavedPlaceRecord[]> {
  const { clause, args } = filtersToSql(options);
  const result = await client.execute({
    sql:
      "SELECT " +
      COLUMNS +
      " FROM saved_places" +
      clause +
      " ORDER BY distance_km ASC, name COLLATE NOCASE ASC LIMIT ? OFFSET ?",
    args: [...args, options.limit, options.offset],
  });
  return result.rows.map(toPlace);
}

export async function getSavedPlace(
  client: SqlClient,
  id: string,
): Promise<SavedPlaceRecord | null> {
  const result = await client.execute({
    sql: "SELECT " + COLUMNS + " FROM saved_places WHERE id = ? LIMIT 1",
    args: [id],
  });
  return result.rows[0] ? toPlace(result.rows[0]) : null;
}

/** Only places with written copy are published; the importer decides that. */
export async function getPublishedSavedPlace(
  client: SqlClient,
  id: string,
): Promise<SavedPlaceRecord | null> {
  const result = await client.execute({
    sql:
      "SELECT " +
      COLUMNS +
      " FROM saved_places WHERE id = ? AND published = 1 LIMIT 1",
    args: [id],
  });
  return result.rows[0] ? toPlace(result.rows[0]) : null;
}

export async function listPublishedSavedPlaceIds(
  client: SqlClient,
): Promise<string[]> {
  const result = await client.execute({
    sql: "SELECT id FROM saved_places WHERE published = 1 ORDER BY distance_km ASC, name COLLATE NOCASE ASC",
  });
  return result.rows.map((row) => String(row.id));
}

export async function nearbyPublishedSavedPlaces(
  client: SqlClient,
  place: SavedPlaceRecord,
  limit = 5,
  radiusKm = 90,
): Promise<Array<{ place: SavedPlaceRecord; km: number }>> {
  // A degree of latitude is ~111 km; this box is widened by one degree of
  // longitude at these latitudes, then trimmed with the real distance below.
  const degrees = radiusKm / 111;
  const result = await client.execute({
    sql:
      "SELECT " +
      COLUMNS +
      " FROM saved_places WHERE id <> ? AND published = 1" +
      " AND latitude BETWEEN ? AND ? AND longitude BETWEEN ? AND ?",
    args: [
      place.id,
      place.latitude - degrees,
      place.latitude + degrees,
      place.longitude - degrees * 1.1,
      place.longitude + degrees * 1.1,
    ],
  });
  return result.rows
    .map(toPlace)
    .map((other) => ({ place: other, km: distanceKm(place, other) }))
    .filter((entry) => entry.km > 0 && entry.km <= radiusKm)
    .sort((a, b) => a.km - b.km || a.place.name.localeCompare(b.place.name))
    .slice(0, limit);
}

function distanceKm(
  a: Pick<SavedPlaceRecord, "latitude" | "longitude">,
  b: Pick<SavedPlaceRecord, "latitude" | "longitude">,
): number {
  const rad = (degrees: number) => (degrees * Math.PI) / 180;
  const dLat = rad(b.latitude - a.latitude);
  const dLng = rad(b.longitude - a.longitude);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(a.latitude)) *
      Math.cos(rad(b.latitude)) *
      Math.sin(dLng / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

export type SavedPlacesImport = {
  lists: SavedPlaceListRecord[];
  places: Array<Omit<SavedPlaceRecord, "published"> & { published: boolean }>;
};

const UPSERT_LIST = `INSERT INTO saved_place_lists
  (id, title, note, author, share_url, place_count, imported_at)
  VALUES (?, ?, ?, ?, ?, ?, ?)
  ON CONFLICT(id) DO UPDATE SET
    title = excluded.title, note = excluded.note, author = excluded.author,
    share_url = excluded.share_url, place_count = excluded.place_count,
    imported_at = excluded.imported_at`;

const UPSERT_PLACE = `INSERT INTO saved_places
  (id, name, kind, address, latitude, longitude, ftid, mid, lists,
   distance_km, description, category, tags, archive_path, published, imported_at)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  ON CONFLICT(id) DO UPDATE SET
    name = excluded.name, kind = excluded.kind, address = excluded.address,
    latitude = excluded.latitude, longitude = excluded.longitude,
    ftid = excluded.ftid, mid = excluded.mid, lists = excluded.lists,
    distance_km = excluded.distance_km, description = excluded.description,
    category = excluded.category, tags = excluded.tags,
    archive_path = excluded.archive_path,
    published = excluded.published, imported_at = excluded.imported_at`;

/**
 * One transaction per batch. Rows are upserted on their slug, then anything
 * that was not part of this import is removed, so a list that loses a place
 * loses it here too.
 */
export async function saveSavedPlaces(
  client: SqlClient,
  data: SavedPlacesImport,
  importedAt = new Date().toISOString(),
): Promise<{ lists: number; places: number; removed: number }> {
  const listStatements: SqlStatement[] = data.lists.map((list) => ({
    sql: UPSERT_LIST,
    args: [
      list.id,
      list.title,
      list.note,
      list.author,
      list.shareUrl,
      list.placeCount,
      importedAt,
    ],
  }));

  const placeStatements: SqlStatement[] = data.places.map((place) => ({
    sql: UPSERT_PLACE,
    args: [
      place.id,
      place.name,
      place.kind,
      place.address,
      place.latitude,
      place.longitude,
      place.ftid,
      place.mid,
      JSON.stringify(place.lists),
      place.distanceKm,
      place.description,
      place.category,
      JSON.stringify(place.tags),
      place.archivePath,
      place.published ? 1 : 0,
      importedAt,
    ],
  }));

  for (let index = 0; index < listStatements.length; index += 100) {
    await client.batch(listStatements.slice(index, index + 100), "write");
  }
  for (let index = 0; index < placeStatements.length; index += 100) {
    await client.batch(placeStatements.slice(index, index + 100), "write");
  }

  const stale = await client.execute({
    sql: "DELETE FROM saved_places WHERE imported_at < ?",
    args: [importedAt],
  });
  await client.execute({
    sql: "DELETE FROM saved_place_lists WHERE imported_at < ?",
    args: [importedAt],
  });

  return {
    lists: data.lists.length,
    places: data.places.length,
    removed: Number(stale.rowsAffected ?? 0),
  };
}

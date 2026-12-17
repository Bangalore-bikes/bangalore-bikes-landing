import type { SqlClient, SqlStatement, SqlValue } from "../content-store.ts";

/**
 * Saved destinations live in the `destinations` table alongside any other
 * destination rows the site may add later. These helpers scope themselves to
 * non-worksheet rows so a future archive import cannot leak into the saved
 * directory.
 */

export type DestinationList = {
  id: string;
  title: string;
  note: string | null;
  author: string;
  shareUrl: string;
  placeCount: number;
};

export type DestinationRecord = {
  id: string;
  source: string;
  name: string;
  kind: string;
  address: string;
  latitude: number;
  longitude: number;
  distanceKm: number;
  description: string | null;
  category: string | null;
  tags: string[];
  lists: DestinationList[];
  ftid: string | null;
  mid: string | null;
  /** Set when the 2010 worksheet already has a page for this place. */
  archivePath: string | null;
  imageUrl?: string | null;
  published: boolean;
};

export type DestinationFilters = {
  list?: string;
  kind?: string;
  query?: string;
  published?: boolean;
};

/**
 * A worksheet row, if one is ever loaded, belongs to the historical archive
 * rather than the rider directory. The current data only holds pin rows.
 */
const ROW_SCOPE = "source <> 'worksheet'";

const COLUMNS = `id, source, name, kind, address, latitude, longitude,
  distance_km, description, category, tags, lists, ftid, mid, archive_path,
  image_url, published`;

function parseStringArray(value: unknown): string[] {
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

function parseLists(value: unknown): DestinationList[] {
  if (typeof value !== "string" || value === "") return [];
  try {
    const parsed: unknown = JSON.parse(value);
    if (!Array.isArray(parsed)) return [];
    return parsed.flatMap((entry): DestinationList[] => {
      if (typeof entry === "string") {
        return [
          {
            id: entry,
            title: entry,
            note: null,
            author: "",
            shareUrl: "",
            placeCount: 0,
          },
        ];
      }
      if (!entry || typeof entry !== "object") return [];
      const record = entry as Record<string, unknown>;
      if (typeof record.id !== "string") return [];
      return [
        {
          id: record.id,
          title:
            typeof record.title === "string" ? record.title : record.id,
          note: typeof record.note === "string" ? record.note : null,
          author: typeof record.author === "string" ? record.author : "",
          shareUrl:
            typeof record.shareUrl === "string" ? record.shareUrl : "",
          placeCount:
            typeof record.placeCount === "number" ? record.placeCount : 0,
        },
      ];
    });
  } catch {
    return [];
  }
}

function toDestination(row: Record<string, unknown>): DestinationRecord {
  return {
    id: String(row.id),
    source: String(row.source ?? "maps"),
    name: String(row.name),
    kind: String(row.kind),
    address: String(row.address ?? ""),
    latitude: Number(row.latitude),
    longitude: Number(row.longitude),
    distanceKm: Number(row.distance_km),
    description:
      row.description === null || row.description === undefined
        ? null
        : String(row.description),
    category:
      row.category === null || row.category === undefined
        ? null
        : String(row.category),
    tags: parseStringArray(row.tags),
    lists: parseLists(row.lists),
    ftid: row.ftid === null || row.ftid === undefined ? null : String(row.ftid),
    mid: row.mid === null || row.mid === undefined ? null : String(row.mid),
    archivePath:
      row.archive_path === null || row.archive_path === undefined
        ? null
        : String(row.archive_path),
    imageUrl:
      row.image_url === null || row.image_url === undefined
        ? null
        : String(row.image_url),
    published: Number(row.published) === 1,
  };
}

function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (character) => "\\" + character);
}

function filtersToSql(filters: DestinationFilters): {
  clause: string;
  args: SqlValue[];
} {
  const conditions: string[] = [ROW_SCOPE];
  const args: SqlValue[] = [];
  const list = filters.list?.trim();
  if (list) {
    conditions.push(
      "EXISTS (SELECT 1 FROM json_each(destinations.lists) AS j WHERE json_extract(j.value, '$.id') = ?)",
    );
    args.push(list);
  }
  const kind = filters.kind?.trim();
  if (kind) {
    conditions.push("kind = ?");
    args.push(kind);
  }
  if (typeof filters.published === "boolean") {
    conditions.push("published = ?");
    args.push(filters.published ? 1 : 0);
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
    clause: " WHERE " + conditions.join(" AND "),
    args,
  };
}

export async function listDestinationLists(
  client: SqlClient,
): Promise<DestinationList[]> {
  const result = await client.execute({
    sql: `SELECT
      json_extract(j.value, '$.id') AS list_id,
      MAX(json_extract(j.value, '$.title')) AS title,
      MAX(json_extract(j.value, '$.note')) AS note,
      MAX(json_extract(j.value, '$.author')) AS author,
      MAX(json_extract(j.value, '$.shareUrl')) AS share_url,
      MAX(json_extract(j.value, '$.placeCount')) AS place_count
    FROM destinations, json_each(destinations.lists) AS j
    WHERE destinations.${ROW_SCOPE}
    GROUP BY list_id
    ORDER BY title COLLATE NOCASE`,
  });
  return result.rows.map((row) => ({
    id: String(row.list_id),
    title: String(row.title ?? row.list_id),
    note: row.note === null || row.note === undefined ? null : String(row.note),
    author: String(row.author ?? ""),
    shareUrl: String(row.share_url ?? ""),
    placeCount: Number(row.place_count ?? 0),
  }));
}

/** The distinct kinds a visitor can filter by, in alphabetical order. */
export async function listDestinationKinds(
  client: SqlClient,
): Promise<string[]> {
  const result = await client.execute({
    sql:
      "SELECT kind FROM destinations WHERE " +
      ROW_SCOPE +
      " GROUP BY kind ORDER BY kind COLLATE NOCASE",
  });
  return result.rows.map((row) => String(row.kind));
}

export async function countDestinations(
  client: SqlClient,
  filters: DestinationFilters = {},
): Promise<number> {
  const { clause, args } = filtersToSql(filters);
  const result = await client.execute({
    sql: "SELECT COUNT(*) AS total FROM destinations" + clause,
    args,
  });
  return Number(result.rows[0]?.total ?? 0);
}

export async function listDestinations(
  client: SqlClient,
  options: DestinationFilters & { limit: number; offset: number },
): Promise<DestinationRecord[]> {
  const { clause, args } = filtersToSql(options);
  const result = await client.execute({
    sql:
      "SELECT " +
      COLUMNS +
      " FROM destinations" +
      clause +
      " ORDER BY distance_km ASC, name COLLATE NOCASE ASC LIMIT ? OFFSET ?",
    args: [...args, options.limit, options.offset],
  });
  return result.rows.map(toDestination);
}

export async function getDestination(
  client: SqlClient,
  id: string,
): Promise<DestinationRecord | null> {
  const result = await client.execute({
    sql:
      "SELECT " +
      COLUMNS +
      " FROM destinations WHERE id = ? AND " +
      ROW_SCOPE +
      " LIMIT 1",
    args: [id],
  });
  return result.rows[0] ? toDestination(result.rows[0]) : null;
}

/** Only places with written copy are published; the importer decides that. */
export async function getPublishedDestination(
  client: SqlClient,
  id: string,
): Promise<DestinationRecord | null> {
  const result = await client.execute({
    sql:
      "SELECT " +
      COLUMNS +
      " FROM destinations WHERE id = ? AND published = 1 AND " +
      ROW_SCOPE +
      " LIMIT 1",
    args: [id],
  });
  return result.rows[0] ? toDestination(result.rows[0]) : null;
}

export async function listPublishedDestinationIds(
  client: SqlClient,
): Promise<string[]> {
  const result = await client.execute({
    sql:
      "SELECT id FROM destinations WHERE published = 1 AND " +
      ROW_SCOPE +
      " ORDER BY distance_km ASC, name COLLATE NOCASE ASC",
  });
  return result.rows.map((row) => String(row.id));
}

export async function nearbyPublishedDestinations(
  client: SqlClient,
  destination: DestinationRecord,
  limit = 5,
  radiusKm = 90,
): Promise<Array<{ place: DestinationRecord; km: number }>> {
  // A degree of latitude is ~111 km; the longitude box is widened at these
  // latitudes and then trimmed with the real distance below.
  const degrees = radiusKm / 111;
  const result = await client.execute({
    sql:
      "SELECT " +
      COLUMNS +
      " FROM destinations WHERE id <> ? AND published = 1 AND " +
      ROW_SCOPE +
      " AND latitude BETWEEN ? AND ? AND longitude BETWEEN ? AND ?",
    args: [
      destination.id,
      destination.latitude - degrees,
      destination.latitude + degrees,
      destination.longitude - degrees * 1.1,
      destination.longitude + degrees * 1.1,
    ],
  });
  return result.rows
    .map(toDestination)
    .map((other) => ({ place: other, km: distanceKm(destination, other) }))
    .filter((entry) => entry.km > 0 && entry.km <= radiusKm)
    .sort((a, b) => a.km - b.km || a.place.name.localeCompare(b.place.name))
    .slice(0, limit);
}

/** Every row, including any future worksheet rows. Used by the importer. */
export async function listAllDestinations(
  client: SqlClient,
): Promise<DestinationRecord[]> {
  const result = await client.execute({
    sql: "SELECT " + COLUMNS + " FROM destinations",
  });
  return result.rows.map(toDestination);
}

function distanceKm(
  a: Pick<DestinationRecord, "latitude" | "longitude">,
  b: Pick<DestinationRecord, "latitude" | "longitude">,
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

export type DestinationImport = {
  destinations: Array<Omit<DestinationRecord, "published"> & { published: boolean }>;
};

const UPSERT_DESTINATION = `INSERT INTO destinations
  (id, source, name, kind, address, latitude, longitude, distance_km,
   description, category, tags, lists, ftid, mid, archive_path, published,
   imported_at)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  ON CONFLICT(id) DO UPDATE SET
    source = excluded.source, name = excluded.name, kind = excluded.kind,
    address = excluded.address, latitude = excluded.latitude,
    longitude = excluded.longitude, distance_km = excluded.distance_km,
    description = excluded.description, category = excluded.category,
    tags = excluded.tags, lists = excluded.lists, ftid = excluded.ftid,
    mid = excluded.mid, archive_path = excluded.archive_path,
    published = excluded.published, imported_at = excluded.imported_at`;

/**
 * Writes the full set in batches. `replaceAll` removes rows that this import
 * did not touch, which is what the importer wants after it has merged every
 * list into one complete set.
 */
export async function saveDestinations(
  client: SqlClient,
  data: DestinationImport,
  importedAt = new Date().toISOString(),
  options: { replaceAll?: boolean } = {},
): Promise<{ destinations: number; removed: number }> {
  const statements: SqlStatement[] = data.destinations.map((place) => ({
    sql: UPSERT_DESTINATION,
    args: [
      place.id,
      place.source,
      place.name,
      place.kind,
      place.address,
      place.latitude,
      place.longitude,
      place.distanceKm,
      place.description,
      place.category,
      JSON.stringify(place.tags),
      JSON.stringify(place.lists),
      place.ftid,
      place.mid,
      place.archivePath,
      place.published ? 1 : 0,
      importedAt,
    ],
  }));

  for (let index = 0; index < statements.length; index += 100) {
    await client.batch(statements.slice(index, index + 100), "write");
  }

  let removed = 0;
  if (options.replaceAll) {
    const stale = await client.execute({
      sql: "DELETE FROM destinations WHERE imported_at < ?",
      args: [importedAt],
    });
    removed = Number(stale.rowsAffected ?? 0);
  }

  return { destinations: data.destinations.length, removed };
}

export type DestinationUpsertInput = {
  id: string;
  name: string;
  kind: string;
  address: string;
  latitude: number;
  longitude: number;
  distanceKm: number;
  description: string | null;
  category: string | null;
  tags: string[];
  archivePath: string | null;
  imageUrl?: string | null;
  published: boolean;
};

export async function listDestinationsForPicker(
  client: SqlClient,
  limit = 1000,
): Promise<
  Array<{
    id: string;
    name: string;
    kind: string;
    distanceKm: number;
    archivePath: string | null;
    imageUrl: string | null;
    published: boolean;
  }>
> {
  const result = await client.execute({
    sql:
      "SELECT id, name, kind, distance_km, archive_path, image_url, published FROM destinations WHERE distance_km > 0 AND " +
      ROW_SCOPE +
      " ORDER BY published DESC, distance_km ASC, name COLLATE NOCASE ASC LIMIT ?",
    args: [limit],
  });
  return result.rows.map((row) => ({
    id: String(row.id),
    name: String(row.name),
    kind: String(row.kind),
    distanceKm: Number(row.distance_km),
    archivePath:
      row.archive_path === null || row.archive_path === undefined
        ? null
        : String(row.archive_path),
    imageUrl:
      row.image_url === null || row.image_url === undefined
        ? null
        : String(row.image_url),
    published: Number(row.published) === 1,
  }));
}

export async function upsertDestinationRecord(
  client: SqlClient,
  input: DestinationUpsertInput,
): Promise<DestinationRecord> {
  const now = new Date().toISOString();
  await client.execute({
    sql: `INSERT INTO destinations (
            id, source, name, kind, address, latitude, longitude, distance_km,
            description, category, tags, lists, ftid, mid, archive_path,
            image_url, published, imported_at
          ) VALUES (?, 'community', ?, ?, ?, ?, ?, ?, ?, ?, ?, '[]', NULL, NULL, ?, ?, ?, ?)
          ON CONFLICT(id) DO UPDATE SET
            name = excluded.name,
            kind = excluded.kind,
            address = excluded.address,
            latitude = excluded.latitude,
            longitude = excluded.longitude,
            distance_km = excluded.distance_km,
            description = excluded.description,
            category = excluded.category,
            tags = excluded.tags,
            archive_path = excluded.archive_path,
            image_url = excluded.image_url,
            published = excluded.published,
            imported_at = excluded.imported_at`,
    args: [
      input.id,
      input.name,
      input.kind,
      input.address,
      input.latitude,
      input.longitude,
      input.distanceKm,
      input.description,
      input.category,
      JSON.stringify(input.tags),
      input.archivePath,
      input.imageUrl ?? null,
      input.published ? 1 : 0,
      now,
    ],
  });
  const saved = await getDestination(client, input.id);
  if (!saved) throw new Error("Failed to read saved destination");
  return saved;
}

export async function deleteDestinationRecord(
  client: SqlClient,
  id: string,
): Promise<boolean> {
  const result = await client.execute({
    sql: "DELETE FROM destinations WHERE id = ? AND " + ROW_SCOPE,
    args: [id],
  });
  return Number(result.rowsAffected ?? 0) > 0;
}

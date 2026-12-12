import type { SqlClient } from "../content-store.ts";

/**
 * Tables for the saved-places directory. Rows are written by
 * `scripts/import-saved-places.mjs`; the site only reads them. Both are created
 * with IF NOT EXISTS, so running this against a live database is a no-op for
 * anything already there.
 */
const STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS saved_place_lists (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    note TEXT,
    author TEXT NOT NULL,
    share_url TEXT NOT NULL,
    place_count INTEGER NOT NULL,
    imported_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS saved_places (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    kind TEXT NOT NULL,
    address TEXT NOT NULL DEFAULT '',
    latitude REAL NOT NULL,
    longitude REAL NOT NULL,
    ftid TEXT,
    mid TEXT,
    lists TEXT NOT NULL DEFAULT '[]',
    distance_km INTEGER NOT NULL,
    description TEXT,
    category TEXT,
    tags TEXT NOT NULL DEFAULT '[]',
    archive_path TEXT,
    published INTEGER NOT NULL DEFAULT 0,
    imported_at TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS saved_places_distance ON saved_places (distance_km, name)`,
  `CREATE INDEX IF NOT EXISTS saved_places_published ON saved_places (published)`,
];

export async function migrateSavedPlaces(
  client: SqlClient,
): Promise<{ statements: number }> {
  for (const sql of STATEMENTS) await client.execute({ sql });
  return { statements: STATEMENTS.length };
}

export const savedPlacesSchemaTables = ["saved_place_lists", "saved_places"];

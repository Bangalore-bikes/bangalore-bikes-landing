import type { SqlClient } from "../content-store.ts";

/**
 * The destinations table holds every place the site knows about. Rows are
 * written by `scripts/destinations.mjs`; the site only reads them.
 *
 * `source` is `maps` for a pin from a Google Maps list, `community` for copy
 * that came from the community places record, and reserved for `worksheet`
 * if the historical archive is ever loaded here too.
 */
const STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS destinations (
    id TEXT PRIMARY KEY,
    source TEXT NOT NULL DEFAULT 'maps',
    name TEXT NOT NULL,
    kind TEXT NOT NULL,
    address TEXT NOT NULL DEFAULT '',
    latitude REAL NOT NULL,
    longitude REAL NOT NULL,
    distance_km INTEGER NOT NULL,
    description TEXT,
    category TEXT,
    tags TEXT NOT NULL DEFAULT '[]',
    lists TEXT NOT NULL DEFAULT '[]',
    ftid TEXT,
    mid TEXT,
    archive_path TEXT,
    image_url TEXT,
    published INTEGER NOT NULL DEFAULT 0,
    imported_at TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS destinations_distance ON destinations (distance_km, name)`,
  `CREATE INDEX IF NOT EXISTS destinations_published ON destinations (published)`,
  `CREATE INDEX IF NOT EXISTS destinations_source ON destinations (source)`,
];

export async function migrateDestinations(
  client: SqlClient,
): Promise<{ statements: number }> {
  for (const sql of STATEMENTS) await client.execute({ sql });
  const info = await client.execute({ sql: "PRAGMA table_info(destinations)" });
  const cols = new Set(info.rows.map((row) => String(row.name)));
  if (!cols.has("image_url")) {
    await client.execute({ sql: "ALTER TABLE destinations ADD COLUMN image_url TEXT" });
  }
  return { statements: STATEMENTS.length };
}

export const destinationsSchemaTables = ["destinations"];

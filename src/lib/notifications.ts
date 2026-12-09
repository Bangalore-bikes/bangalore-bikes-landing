import { randomUUID } from "node:crypto";

import type { SqlClient, SqlResult } from "./content-store.ts";

export type NotificationRow = {
  id: string;
  kind: string;
  title: string;
  body: string | null;
  href: string;
  readAt: string | null;
  createdAt: string;
};

function toNotification(row: SqlResult["rows"][number]): NotificationRow {
  return {
    id: String(row.id),
    kind: String(row.kind),
    title: String(row.title),
    body: row.body ? String(row.body) : null,
    href: String(row.href),
    readAt: row.read_at ? String(row.read_at) : null,
    createdAt: String(row.created_at),
  };
}

export async function notifyUser(
  client: SqlClient,
  input: {
    userId: string;
    kind: string;
    title: string;
    body?: string | null;
    href: string;
  },
): Promise<void> {
  await client.execute({
    sql: `INSERT INTO notifications (id, user_id, kind, title, body, href, created_at)
          VALUES (?, ?, ?, ?, ?, ?, ?)`,
    args: [
      randomUUID(),
      input.userId,
      input.kind,
      input.title.slice(0, 140),
      input.body ? input.body.slice(0, 240) : null,
      input.href,
      new Date().toISOString(),
    ],
  });
}

export async function notifyModerators(
  client: SqlClient,
  input: {
    kind: string;
    title: string;
    body?: string | null;
    href: string;
    excludeUserId?: string;
  },
): Promise<void> {
  const mods = await client.execute({
    sql: "SELECT id FROM users WHERE role = 'moderator' AND disabled_at IS NULL",
  });
  const now = new Date().toISOString();
  const targets = mods.rows
    .map((row) => String(row.id))
    .filter((id) => id !== input.excludeUserId);
  if (targets.length === 0) return;

  await client.batch(
    targets.map((userId) => ({
      sql: `INSERT INTO notifications (id, user_id, kind, title, body, href, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?)`,
      args: [
        randomUUID(),
        userId,
        input.kind,
        input.title.slice(0, 140),
        input.body ? input.body.slice(0, 240) : null,
        input.href,
        now,
      ],
    })),
    "write",
  );
}

export async function listNotifications(
  client: SqlClient,
  userId: string,
  limit = 30,
): Promise<{ notifications: NotificationRow[]; unreadCount: number }> {
  const [rowsRes, countRes] = await Promise.all([
    client.execute({
      sql: `SELECT id, kind, title, body, href, read_at, created_at
            FROM notifications
            WHERE user_id = ?
            ORDER BY created_at DESC
            LIMIT ?`,
      args: [userId, limit],
    }),
    client.execute({
      sql: `SELECT COUNT(*) AS unread
            FROM notifications
            WHERE user_id = ? AND read_at IS NULL`,
      args: [userId],
    }),
  ]);
  return {
    notifications: rowsRes.rows.map(toNotification),
    unreadCount: Number(countRes.rows[0]?.unread ?? 0),
  };
}

export async function markNotificationRead(
  client: SqlClient,
  input: { id: string; userId: string },
): Promise<void> {
  await client.execute({
    sql: `UPDATE notifications SET read_at = COALESCE(read_at, ?)
          WHERE id = ? AND user_id = ?`,
    args: [new Date().toISOString(), input.id, input.userId],
  });
}

export async function markAllNotificationsRead(
  client: SqlClient,
  userId: string,
): Promise<void> {
  await client.execute({
    sql: `UPDATE notifications SET read_at = ?
          WHERE user_id = ? AND read_at IS NULL`,
    args: [new Date().toISOString(), userId],
  });
}

import type { SqlClient } from "../content-store.ts";

export type PostReactionState = {
  usefulCount: number;
  viewerUseful: boolean;
};

export async function getPostReactionState(
  client: SqlClient,
  postId: string,
  viewerId?: string | null,
): Promise<PostReactionState> {
  const countRes = await client.execute({
    sql: `SELECT COUNT(*) AS count
          FROM post_reactions
          WHERE post_id = ? AND kind = 'useful'`,
    args: [postId],
  });
  const usefulCount = Number(countRes.rows[0]?.count ?? 0);
  if (!viewerId) return { usefulCount, viewerUseful: false };

  const viewerRes = await client.execute({
    sql: `SELECT 1 AS hit
          FROM post_reactions
          WHERE post_id = ? AND user_id = ? AND kind = 'useful'`,
    args: [postId, viewerId],
  });
  return { usefulCount, viewerUseful: viewerRes.rows.length > 0 };
}

export async function toggleUsefulReaction(
  client: SqlClient,
  input: { postId: string; userId: string },
): Promise<PostReactionState> {
  const existing = await client.execute({
    sql: `SELECT 1 AS hit
          FROM post_reactions
          WHERE post_id = ? AND user_id = ? AND kind = 'useful'`,
    args: [input.postId, input.userId],
  });

  if (existing.rows.length > 0) {
    await client.execute({
      sql: `DELETE FROM post_reactions
            WHERE post_id = ? AND user_id = ? AND kind = 'useful'`,
      args: [input.postId, input.userId],
    });
  } else {
    await client.execute({
      sql: `INSERT INTO post_reactions (post_id, user_id, kind, created_at)
            VALUES (?, ?, 'useful', ?)`,
      args: [input.postId, input.userId, new Date().toISOString()],
    });
  }

  return getPostReactionState(client, input.postId, input.userId);
}

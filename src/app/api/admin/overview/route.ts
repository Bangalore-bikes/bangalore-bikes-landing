import { jsonError, requireAdmin } from "@/lib/admin-api";
import { getPostsClient } from "@/lib/db";
import { ensureWorkshopsSeeded } from "@/lib/workshops/directory";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const guard = await requireAdmin(request);
  if (!guard.ok) return jsonError(guard.status, guard.message);

  try {
    const client = getPostsClient();
    await ensureWorkshopsSeeded(client).catch(() => undefined);

    const [
      usersRow,
      postsRow,
      commentsRow,
      reactionsRow,
      destinationsRow,
      workshopsRow,
      pendingWorkshopsRow,
      ridesRow,
      rsvpsRow,
    ] = await Promise.all([
      client.execute({
        sql: `SELECT
                COUNT(*) AS total,
                SUM(CASE WHEN email_verified_at IS NOT NULL THEN 1 ELSE 0 END) AS verified,
                SUM(CASE WHEN role = 'moderator' THEN 1 ELSE 0 END) AS moderators,
                SUM(CASE WHEN trust_level >= 1 AND disabled_at IS NULL THEN 1 ELSE 0 END) AS trusted,
                SUM(CASE WHEN disabled_at IS NOT NULL THEN 1 ELSE 0 END) AS disabled
              FROM users`,
      }),
      client.execute({
        sql: `SELECT
                COUNT(*) AS total,
                SUM(CASE WHEN status = 'published' THEN 1 ELSE 0 END) AS published,
                SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) AS pending,
                SUM(CASE WHEN status = 'draft' THEN 1 ELSE 0 END) AS draft,
                SUM(CASE WHEN status IN ('rejected','unpublished') THEN 1 ELSE 0 END) AS archived
              FROM posts`,
      }),
      client.execute({
        sql: "SELECT COUNT(*) AS total FROM post_comments WHERE deleted_at IS NULL",
      }),
      client.execute({
        sql: "SELECT COUNT(*) AS total FROM post_reactions WHERE kind = 'useful'",
      }),
      client
        .execute({
          sql: `SELECT
                  COUNT(*) AS total,
                  SUM(CASE WHEN published = 1 THEN 1 ELSE 0 END) AS published
                FROM destinations WHERE source <> 'worksheet'`,
        })
        .catch(() => ({ rows: [{ total: 0, published: 0 }] })),
      client
        .execute({
          sql: `SELECT
                  COUNT(*) AS total,
                  SUM(CASE WHEN published = 1 THEN 1 ELSE 0 END) AS published
                FROM workshops`,
        })
        .catch(() => ({ rows: [{ total: 0, published: 0 }] })),
      client
        .execute({
          sql: "SELECT COUNT(*) AS pending FROM submitted_workshops WHERE status = 'pending'",
        })
        .catch(() => ({ rows: [{ pending: 0 }] })),
      client
        .execute({
          sql: `SELECT
                  COUNT(*) AS total,
                  SUM(CASE WHEN status = 'scheduled' THEN 1 ELSE 0 END) AS scheduled
                FROM community_rides`,
        })
        .catch(() => ({ rows: [{ total: 0, scheduled: 0 }] })),
      client
        .execute({ sql: "SELECT COUNT(*) AS total FROM ride_rsvps" })
        .catch(() => ({ rows: [{ total: 0 }] })),
    ]);

    const u = usersRow.rows[0] ?? {};
    const p = postsRow.rows[0] ?? {};
    const d = destinationsRow.rows[0] ?? {};
    const w = workshopsRow.rows[0] ?? {};
    const r = ridesRow.rows[0] ?? {};

    return Response.json(
      {
        users: {
          total: Number(u.total ?? 0),
          verified: Number(u.verified ?? 0),
          moderators: Number(u.moderators ?? 0),
          trusted: Number(u.trusted ?? 0),
          disabled: Number(u.disabled ?? 0),
        },
        posts: {
          total: Number(p.total ?? 0),
          published: Number(p.published ?? 0),
          pending: Number(p.pending ?? 0),
          draft: Number(p.draft ?? 0),
          archived: Number(p.archived ?? 0),
        },
        comments: Number(commentsRow.rows[0]?.total ?? 0),
        reactions: Number(reactionsRow.rows[0]?.total ?? 0),
        destinations: {
          total: Number(d.total ?? 0),
          published: Number(d.published ?? 0),
        },
        workshops: {
          total: Number(w.total ?? 0),
          published: Number(w.published ?? 0),
          pendingSuggestions: Number(pendingWorkshopsRow.rows[0]?.pending ?? 0),
        },
        rides: {
          total: Number(r.total ?? 0),
          scheduled: Number(r.scheduled ?? 0),
          rsvps: Number(rsvpsRow.rows[0]?.total ?? 0),
        },
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return jsonError(500, "Could not load site overview metrics.");
  }
}

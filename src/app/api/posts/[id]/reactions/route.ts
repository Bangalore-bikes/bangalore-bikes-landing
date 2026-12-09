import { requireUser, resolveUser } from "@/lib/auth/guards";
import { getPostsClient, hasDatabaseConfig } from "@/lib/db";
import { errorResponse, jsonError, jsonOk } from "@/lib/http";
import { notifyUser } from "@/lib/notifications";
import {
  getPostReactionState,
  toggleUsefulReaction,
} from "@/lib/posts/reactions";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

export async function GET(request: Request, context: Context) {
  if (!hasDatabaseConfig()) {
    return jsonOk({ usefulCount: 0, viewerUseful: false, signedIn: false });
  }
  const { id } = await context.params;
  const client = getPostsClient();
  const viewer = await resolveUser(request, client);
  const state = await getPostReactionState(client, id, viewer?.id);
  return jsonOk({ ...state, signedIn: Boolean(viewer) });
}

export async function POST(request: Request, context: Context) {
  if (!hasDatabaseConfig()) {
    return jsonError(503, "Community reactions are not configured yet.");
  }
  const { id } = await context.params;
  const client = getPostsClient();
  const guard = await requireUser(request, client);
  if (!guard.ok) return jsonError(guard.status, guard.message);

  const post = await client.execute({
    sql: "SELECT id, slug, title, author_id FROM posts WHERE id = ? AND status = 'published'",
    args: [id],
  });
  const postRow = post.rows[0];
  if (!postRow) return jsonError(404, "Post not found");

  try {
    const state = await toggleUsefulReaction(client, {
      postId: id,
      userId: guard.user.id,
    });
    if (state.viewerUseful && String(postRow.author_id) !== guard.user.id) {
      await notifyUser(client, {
        userId: String(postRow.author_id),
        kind: "reaction",
        title: `${guard.user.displayName} found "${String(postRow.title)}" useful`,
        href: `/posts/${String(postRow.slug)}`,
      }).catch(() => undefined);
    }
    return jsonOk({ ...state, signedIn: true });
  } catch (error) {
    return errorResponse(error);
  }
}

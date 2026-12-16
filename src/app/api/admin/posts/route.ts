import { revalidatePath } from "next/cache";

import { jsonError, requireAdmin } from "@/lib/admin-api";
import { getPostsClient } from "@/lib/db";
import {
  deleteCommentAsAdmin,
  deletePost,
  getPostById,
  listPostsForAdmin,
  listRecentCommentsForAdmin,
} from "@/lib/posts/repository";
import { revalidatePost } from "@/lib/posts/revalidate";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const guard = await requireAdmin(request);
  if (!guard.ok) return jsonError(guard.status, guard.message);

  const url = new URL(request.url);
  const status = url.searchParams.get("status") ?? "all";
  const query = url.searchParams.get("q") ?? "";

  const client = getPostsClient();
  const [posts, comments] = await Promise.all([
    listPostsForAdmin(client, { status, query, limit: 60 }),
    listRecentCommentsForAdmin(client, 40),
  ]);

  return Response.json(
    { posts, comments },
    { headers: { "Cache-Control": "no-store" } },
  );
}

export async function DELETE(request: Request) {
  const guard = await requireAdmin(request);
  if (!guard.ok) return jsonError(guard.status, guard.message);

  const url = new URL(request.url);
  const commentId = url.searchParams.get("commentId")?.trim();
  const postId = url.searchParams.get("postId")?.trim();

  const client = getPostsClient();

  if (commentId) {
    const removed = await deleteCommentAsAdmin(client, commentId);
    if (!removed) return jsonError(404, "Comment not found");
    revalidatePath("/posts");
    revalidatePath("/admin");
    return Response.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  }

  if (postId) {
    const post = await getPostById(client, postId);
    if (!post) return jsonError(404, "Post not found");
    await deletePost(client, { id: postId, authorId: post.authorId, moderator: true });
    revalidatePost(post.slug);
    revalidatePath("/admin");
    return Response.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  }

  return jsonError(400, "Specify commentId or postId");
}

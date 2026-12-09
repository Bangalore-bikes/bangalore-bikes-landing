import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { ModerationQueue, type QueueItem } from "@/components/posts/moderation-queue";
import { ModerationUsers } from "@/components/posts/moderation-users";
import { ModerationWorkshops } from "@/components/posts/moderation-workshops";
import { listUsersForModeration } from "@/lib/auth/repository";
import { getServerUser } from "@/lib/auth/server";
import { getPostsClient } from "@/lib/db";
import { listPending } from "@/lib/posts/repository";
import { listPendingWorkshops } from "@/lib/workshops/submissions";

export const metadata: Metadata = {
  title: "Moderation queue",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function ModerationPage() {
  const user = await getServerUser();
  if (!user) redirect("/login?next=/moderation");

  if (user.role !== "moderator") {
    return (
      <main className="py-16">
        <h1 className="text-3xl font-semibold tracking-tight">Moderators only</h1>
        <p className="mt-2 text-muted-foreground">
          This page is for the moderators who review new authors&apos; first posts.
        </p>
      </main>
    );
  }

  const client = getPostsClient();
  const ownerEmails = (process.env.ADMIN_EMAILS ?? "").split(",");
  const [pending, pendingWorkshops, users] = await Promise.all([
    listPending(client),
    listPendingWorkshops(client),
    listUsersForModeration(client, ownerEmails),
  ]);

  const items: QueueItem[] = pending.map((post) => ({
    id: post.id,
    title: post.title,
    summary: post.summary,
    bodyHtml: post.bodyHtml,
    authorName: post.author?.displayName ?? "Unknown author",
    authorHandle: post.author?.handle ?? "unknown",
    authorAvatarUrl: post.author?.avatarUrl ?? null,
    trustLevel: post.author?.trustLevel ?? 0,
    updatedAt: post.updatedAt,
    version: post.version,
  }));

  return (
    <main className="space-y-12 py-10">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-6">
        <div className="space-y-2">
          <h1 className="text-3xl font-semibold tracking-tight">Moderation console</h1>
          <p className="text-muted-foreground">
            {items.length} post{items.length === 1 ? "" : "s"} and {pendingWorkshops.length}{" "}
            workshop suggestion{pendingWorkshops.length === 1 ? "" : "s"} waiting ·{" "}
            {users.length} rider account{users.length === 1 ? "" : "s"}.
          </p>
        </div>
        <Link href="/admin" className="text-sm underline underline-offset-4">
          Open content admin (stories, curated rides &amp; notices)
        </Link>
      </header>

      <section aria-labelledby="pending-posts-title" className="space-y-4">
        <h2 id="pending-posts-title" className="text-2xl font-semibold tracking-tight">
          Pending rider posts ({items.length})
        </h2>
        <ModerationQueue items={items} />
      </section>

      <section aria-labelledby="pending-workshops-title" className="space-y-4">
        <h2 id="pending-workshops-title" className="text-2xl font-semibold tracking-tight">
          Workshop suggestions ({pendingWorkshops.length})
        </h2>
        <ModerationWorkshops items={pendingWorkshops} />
      </section>

      <section aria-labelledby="users-moderation-title" className="space-y-4">
        <h2 id="users-moderation-title" className="text-2xl font-semibold tracking-tight">
          Riders &amp; trust levels ({users.length})
        </h2>
        <ModerationUsers initialUsers={users} viewerId={user.id} />
      </section>
    </main>
  );
}

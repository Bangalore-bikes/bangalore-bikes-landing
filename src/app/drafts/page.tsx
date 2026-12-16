import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { DraftsList, type DraftRow } from "@/components/posts/drafts-list";
import { Avatar } from "@/components/user/avatar";
import { Button } from "@/components/ui/button";
import { getServerUser } from "@/lib/auth/server";
import { getPostsClient } from "@/lib/db";
import {
  getAuthorPostEngagement,
  listByAuthor,
} from "@/lib/posts/repository";
import { listCommunityRidesWithCounts } from "@/lib/rides/community";
import { listAuthorWorkshopSubmissions } from "@/lib/workshops/submissions";

export const metadata: Metadata = {
  title: "Author control panel",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

function wordCount(markdown: string): number {
  const trimmed = markdown.trim();
  return trimmed ? trimmed.split(/\s+/).length : 0;
}

export default async function DraftsPage() {
  const user = await getServerUser();
  if (!user) redirect("/login?next=/drafts");

  const client = getPostsClient();
  const [posts, engagement, rides, workshops] = await Promise.all([
    listByAuthor(client, user.id),
    getAuthorPostEngagement(client, user.id).catch(
      () => ({}) as Record<string, { comments: number; useful: number }>,
    ),
    listCommunityRidesWithCounts(client, user.id).catch(() => []),
    listAuthorWorkshopSubmissions(client, user.id).catch(() => []),
  ]);

  const drafts: DraftRow[] = posts.map((post) => ({
    id: post.id,
    slug: post.slug,
    title: post.title,
    status: post.status,
    updatedAt: post.updatedAt,
    version: post.version,
    wordCount: wordCount(post.bodyMd),
    moderationNote: post.moderationNote,
    commentCount: engagement[post.id]?.comments ?? 0,
    usefulCount: engagement[post.id]?.useful ?? 0,
  }));

  const publishedCount = drafts.filter((d) => d.status === "published").length;
  const totalComments = drafts.reduce((sum, d) => sum + (d.commentCount ?? 0), 0);
  const totalUseful = drafts.reduce((sum, d) => sum + (d.usefulCount ?? 0), 0);

  return (
    <main className="space-y-8 py-10">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-6">
        <div className="flex items-center gap-4">
          <Link href={`/writers/${user.handle}`} aria-label={`${user.displayName}'s profile`}>
            <Avatar
              name={user.displayName}
              handle={user.handle}
              src={user.avatarUrl}
              size="lg"
              ring
            />
          </Link>
          <div className="space-y-1">
            <h1 className="font-display text-3xl font-bold tracking-tight">Your posts</h1>
            <p className="text-sm text-muted-foreground">
              Signed in as {user.displayName} (@{user.handle}).{" "}
              {user.role === "moderator" || user.trustLevel >= 1
                ? "Your posts publish live immediately."
                : "New authors are reviewed before publishing (3 approved posts unlock instant publish)."}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-3">
          <Button asChild variant="outline" className="h-11">
            <Link href="/account/profile">Edit profile</Link>
          </Button>
          <Button asChild variant="outline" className="h-11">
            <Link href="/rides/new">Post a ride</Link>
          </Button>
          {user.role === "moderator" && (
            <Button asChild variant="outline" className="h-11">
              <Link href="/admin">Admin panel</Link>
            </Button>
          )}
          <Button asChild className="h-11">
            <Link href="/write">Write a new post</Link>
          </Button>
        </div>
      </header>

      <section aria-label="Author stats" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-border bg-card p-4">
          <p className="text-xs text-muted-foreground">Published posts</p>
          <p className="mt-1 text-2xl font-bold tabular-nums">{publishedCount}</p>
        </div>
        <div className="rounded-xl border border-border bg-card p-4">
          <p className="text-xs text-muted-foreground">Rider comments received</p>
          <p className="mt-1 text-2xl font-bold tabular-nums">{totalComments}</p>
        </div>
        <div className="rounded-xl border border-border bg-card p-4">
          <p className="text-xs text-muted-foreground">Useful votes</p>
          <p className="mt-1 text-2xl font-bold tabular-nums">{totalUseful}</p>
        </div>
        <div className="rounded-xl border border-border bg-card p-4">
          <p className="text-xs text-muted-foreground">Rides organised</p>
          <p className="mt-1 text-2xl font-bold tabular-nums">{rides.length}</p>
        </div>
      </section>

      <DraftsList drafts={drafts} rides={rides} workshops={workshops} />
    </main>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { CoverImage } from "@/components/posts/cover-image";
import { PostCard } from "@/components/posts/post-card";
import { Avatar } from "@/components/user/avatar";
import { ProfileOwnerLink } from "@/components/user/profile-owner-link";
import { findUserByHandle } from "@/lib/auth/repository";
import { getPostsClient, hasDatabaseConfig } from "@/lib/db";
import { formatDate, readingMinutes, tagLabel } from "@/lib/posts/format";
import { listByAuthor } from "@/lib/posts/repository";
import { breadcrumbJsonLd, jsonLdScript, profilePageJsonLd } from "@/lib/seo/jsonld";
import { ogImageUrl } from "@/lib/seo/og";
import { isPreviewDeployment, siteName, siteOrigin } from "@/lib/siteMetadata";

export const revalidate = 60;

type Props = { params: Promise<{ handle: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { handle } = await params;
  if (!hasDatabaseConfig()) return { title: "Writer not found", robots: { index: false } };
  const user = await findUserByHandle(getPostsClient(), handle).catch(() => null);
  if (!user) return { title: "Writer not found", robots: { index: false } };
  const url = `${siteOrigin}/writers/${user.handle}`;
  const description =
    user.bio?.slice(0, 160) ??
    `Ride reports and notes written by ${user.displayName} for the Bangalore Bikes community.`;
  const image = ogImageUrl({
    title: user.displayName,
    subtitle: `@${user.handle} · ${description}`,
    kind: "Rider profile",
  });
  return {
    title: `${user.displayName} — rider posts`,
    description,
    alternates: { canonical: url },
    robots: { index: !isPreviewDeployment, follow: true },
    openGraph: {
      type: "profile",
      siteName,
      title: `${user.displayName} — Bangalore Bikes`,
      description,
      url,
      images: [{ url: image, width: 1200, height: 630, alt: user.displayName }],
    },
    twitter: {
      card: "summary_large_image",
      title: `${user.displayName} — Bangalore Bikes`,
      description,
      images: [image],
    },
  };
}

export default async function WriterPage({ params }: Props) {
  const { handle } = await params;
  if (!hasDatabaseConfig()) notFound();

  const client = getPostsClient();
  const user = await findUserByHandle(client, handle);
  if (!user) notFound();

  const posts = await listByAuthor(client, user.id, { publishedOnly: true });
  const totalMinutes = posts.reduce((sum, post) => sum + readingMinutes(post.bodyMd), 0);
  const topics = Array.from(new Set(posts.flatMap((post) => post.tags))).slice(0, 6);

  return (
    <main className="py-10 sm:py-14">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: jsonLdScript([
            profilePageJsonLd(user),
            breadcrumbJsonLd([
              { name: "Home", path: "/" },
              { name: "Rider posts", path: "/posts" },
              { name: user.displayName, path: `/writers/${user.handle}` },
            ]),
          ]),
        }}
      />
      <header className="rounded-2xl border bg-card p-6 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-6">
          <div className="flex flex-wrap items-center gap-5">
            <Avatar
              name={user.displayName}
              handle={user.handle}
              src={user.avatarUrl}
              size="2xl"
              ring
              animate="always"
            />
            <div className="space-y-1.5">
              <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
                {user.displayName}
              </h1>
              <p className="text-sm text-muted-foreground">
                @{user.handle} · Joined {formatDate(user.createdAt)}
              </p>
              {(user.bikeFlair || user.ridingArea) && (
                <div className="flex flex-wrap gap-2 pt-1">
                  {user.bikeFlair && (
                    <span className="rounded-full bg-secondary px-3 py-1 text-xs font-medium text-secondary-foreground">
                      Rides: {user.bikeFlair}
                    </span>
                  )}
                  {user.ridingArea && (
                    <span className="rounded-full border border-border px-3 py-1 text-xs text-muted-foreground">
                      {user.ridingArea}
                    </span>
                  )}
                </div>
              )}
              {user.bio && (
                <p className="max-w-2xl pt-2 leading-relaxed text-muted-foreground">
                  {user.bio}
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-col items-start gap-4 sm:items-end">
            <dl className="flex gap-6 text-sm">
              <div>
                <dt className="text-xs uppercase tracking-wider text-muted-foreground">Posts</dt>
                <dd className="mt-0.5 text-xl font-semibold tabular-nums">{posts.length}</dd>
              </div>
              {totalMinutes > 0 && (
                <div>
                  <dt className="text-xs uppercase tracking-wider text-muted-foreground">Reading</dt>
                  <dd className="mt-0.5 text-xl font-semibold tabular-nums">{totalMinutes} min</dd>
                </div>
              )}
            </dl>
            <ProfileOwnerLink handle={user.handle} />
          </div>
        </div>
        {user.bikeImageUrl && (
          <div className="mt-6 overflow-hidden rounded-xl border border-border bg-muted">
            <div className="aspect-[21/9] w-full">
              <CoverImage
                src={user.bikeImageUrl}
                alt={
                  user.bikeFlair
                    ? `${user.displayName}'s ${user.bikeFlair}`
                    : `${user.displayName}'s motorcycle`
                }
                width={1200}
                height={514}
                priority
                className="h-full w-full object-cover"
              />
            </div>
          </div>
        )}
        {topics.length > 0 && (
          <div className="mt-6 flex flex-wrap items-center gap-2 border-t pt-4">
            <span className="text-xs uppercase tracking-wider text-muted-foreground">
              Writes on
            </span>
            {topics.map((tag) => (
              <Link
                key={tag}
                href={`/posts?tag=${tag}`}
                className="rounded-full border border-border px-3 py-1 text-xs text-muted-foreground transition-colors hover:border-dixie hover:text-foreground"
              >
                {tagLabel(tag)}
              </Link>
            ))}
          </div>
        )}
      </header>

      <div className="mt-10 flex items-end justify-between gap-4">
        <h2 className="text-2xl font-semibold tracking-tight">Rider posts</h2>
        <Link
          href="/posts"
          className="text-sm text-muted-foreground underline-offset-4 hover:underline"
        >
          All posts
        </Link>
      </div>

      {posts.length === 0 ? (
        <div className="mt-5 rounded-xl border border-dashed bg-card/50 p-10 text-center">
          <p className="font-medium">No published posts yet</p>
          <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">
            When {user.displayName.split(" ")[0]} publishes a ride report, it will appear here.
          </p>
        </div>
      ) : (
        <ul className="mt-5 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {posts.map((post) => (
            <li key={post.id}>
              <PostCard post={post} />
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}

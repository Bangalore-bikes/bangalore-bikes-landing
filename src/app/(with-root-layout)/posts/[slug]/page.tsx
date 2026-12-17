import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { PostBody } from "@/components/posts/post-body";
import { PostCard } from "@/components/posts/post-card";
import { PostComments } from "@/components/posts/post-comments";
import { PostOwnerActions } from "@/components/posts/post-owner-actions";
import { PostReactions } from "@/components/posts/post-reactions";
import { ShareStrip } from "@/components/common/share-strip";
import { CoverImage } from "@/components/posts/cover-image";
import { Avatar } from "@/components/user/avatar";
import { getPostsClient, hasDatabaseConfig } from "@/lib/db";
import { formatDate, readingMinutes, tagLabel } from "@/lib/posts/format";
import { getPostBySlug, listPublished } from "@/lib/posts/repository";
import { faqPageFromHtmlJsonLd } from "@/lib/seo/jsonld";
import {
  blogPostingJsonLd,
  breadcrumbJsonLd,
  jsonLdScript,
} from "@/lib/seo/post-jsonld";
import { ogImageUrl } from "@/lib/seo/og";
import { isPreviewDeployment, siteName, siteOrigin } from "@/lib/siteMetadata";

export const revalidate = 60;
export const dynamicParams = true;

type Props = { params: Promise<{ slug: string }> };

export async function generateStaticParams() {
  if (!hasDatabaseConfig()) return [];
  try {
    const posts = await listPublished(getPostsClient(), { limit: 100 });
    return posts.map((post) => ({ slug: post.slug }));
  } catch {
    return [];
  }
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  if (!hasDatabaseConfig()) return { title: "Post not found", robots: { index: false } };

  let post = null;
  try {
    post = await getPostBySlug(getPostsClient(), slug);
  } catch {
    post = null;
  }
  if (!post) return { title: "Post not found", robots: { index: false } };

  const url = `${siteOrigin}/posts/${post.slug}`;
  const image =
    post.coverImageUrl ??
    ogImageUrl({
      title: post.title,
      subtitle: post.summary,
      kind: "Rider post",
    });
  return {
    title: post.title,
    description: post.summary.slice(0, 160),
    alternates: {
      canonical: url,
      types: { "text/markdown": `${siteOrigin}/md/posts/${post.slug}` },
    },
    authors: post.author ? [{ name: post.author.displayName }] : undefined,
    robots: { index: !isPreviewDeployment, follow: true },
    openGraph: {
      type: "article",
      siteName,
      title: post.title,
      description: post.summary,
      url,
      publishedTime: post.publishedAt ?? undefined,
      modifiedTime: post.updatedAt,
      authors: post.author ? [post.author.displayName] : undefined,
      tags: post.tags,
      images: [{ url: image, alt: post.title }],
    },
    twitter: {
      card: "summary_large_image",
      title: post.title,
      description: post.summary,
      images: [image],
    },
  };
}

export default async function PostPage({ params }: Props) {
  const { slug } = await params;
  if (!hasDatabaseConfig()) notFound();

  const client = getPostsClient();
  const post = await getPostBySlug(client, slug);
  if (!post) notFound();

  const related = (await listPublished(client, { limit: 4 })).filter(
    (entry) => entry.id !== post.id,
  ).slice(0, 3);

  const author = post.author;
  const published = formatDate(post.publishedAt ?? post.updatedAt);
  const updated = formatDate(post.updatedAt);
  const showUpdated = post.updatedAt.slice(0, 10) !== (post.publishedAt ?? "").slice(0, 10);

  const faqJsonLd = post.bodyHtml
    ? faqPageFromHtmlJsonLd(post.bodyHtml, `${siteOrigin}/posts/${post.slug}`)
    : null;

  return (
    <main className="py-10 sm:py-14">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: jsonLdScript([
            blogPostingJsonLd(post),
            breadcrumbJsonLd([
              { name: "Home", path: "/" },
              { name: "Rider posts", path: "/posts" },
              { name: post.title, path: `/posts/${post.slug}` },
            ]),
            ...(faqJsonLd ? [faqJsonLd] : []),
          ]),
        }}
      />

      <nav aria-label="Breadcrumb" className="text-sm text-muted-foreground">
        <Link className="underline-offset-4 hover:underline" href="/posts">
          Rider posts
        </Link>
        <span aria-hidden="true"> / </span>
        <span>{post.title}</span>
      </nav>

      <article className="mt-6 space-y-8">
        <header className="space-y-5">
          {post.tags.length > 0 && (
            <p className="flex flex-wrap gap-x-3 text-xs uppercase tracking-[0.15em] text-muted-foreground">
              {post.tags.map((tag) => (
                <Link key={tag} className="hover:underline" href={`/posts?tag=${tag}`}>
                  {tagLabel(tag)}
                </Link>
              ))}
            </p>
          )}
          <h1 className="max-w-4xl text-4xl font-semibold leading-tight tracking-tight sm:text-5xl">
            {post.title}
          </h1>
          <p className="max-w-3xl text-xl leading-relaxed text-muted-foreground">
            {post.summary}
          </p>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-muted-foreground">
            {author && (
              <Link
                className="flex items-center gap-2 font-medium text-foreground hover:underline"
                href={`/writers/${author.handle}`}
              >
                <Avatar
                  name={author.displayName}
                  handle={author.handle}
                  src={author.avatarUrl}
                  size="sm"
                />
                {author.displayName}
              </Link>
            )}
            {author?.bikeFlair && (
              <span className="rounded-full bg-secondary px-2.5 py-0.5 text-xs text-secondary-foreground">
                {author.bikeFlair}
              </span>
            )}
            <span aria-hidden="true">·</span>
            <time dateTime={post.publishedAt ?? post.updatedAt}>Published {published}</time>
            <span aria-hidden="true">·</span>
            <span>{readingMinutes(post.bodyMd)} min read</span>
            {showUpdated && (
              <>
                <span aria-hidden="true">·</span>
                <time dateTime={post.updatedAt}>Updated {updated}</time>
              </>
            )}
            <span className="ml-auto">
              <PostOwnerActions postId={post.id} />
            </span>
          </div>
        </header>

        {post.coverImageUrl && (
          <div className="aspect-[16/9] w-full overflow-hidden rounded-xl border bg-muted">
            <CoverImage
              src={post.coverImageUrl}
              alt={`Cover photo for ${post.title}`}
              width={1280}
              height={720}
              className="h-full w-full object-cover"
            />
          </div>
        )}

        <div className="rounded-lg border border-border bg-muted/40 px-5 py-4">
          <p className="text-xs font-medium uppercase tracking-[0.15em] text-muted-foreground">
            In short
          </p>
          <p className="mt-1 leading-relaxed">{post.summary}</p>
        </div>

        <PostBody html={post.bodyHtml ?? ""} />

        <ShareStrip url={`${siteOrigin}/posts/${post.slug}`} title={post.title} />

        <PostReactions postId={post.id} slug={post.slug} />

        <PostComments postId={post.id} slug={post.slug} />

        {author && (
          <aside className="mt-12 flex flex-wrap items-start justify-between gap-5 rounded-xl border bg-card p-6">
            <div className="flex flex-wrap items-start gap-4">
              <Avatar
                name={author.displayName}
                handle={author.handle}
                src={author.avatarUrl}
                size="xl"
                ring
                animate="always"
              />
              <div className="space-y-1">
                <p className="text-xs uppercase tracking-[0.15em] text-muted-foreground">Written by</p>
                <div className="flex flex-wrap items-baseline gap-2">
                  <Link className="text-lg font-medium hover:underline" href={`/writers/${author.handle}`}>
                    {author.displayName}
                  </Link>
                  <span className="text-xs text-muted-foreground">@{author.handle}</span>
                </div>
                <p className="text-sm text-muted-foreground">
                  {author.trustLevel >= 1
                    ? "A trusted contributor to Bangalore Bikes."
                    : "A rider in the Bangalore Bikes community."}
                </p>
              </div>
            </div>
            <Link
              href={`/writers/${author.handle}`}
              className="text-sm font-medium underline underline-offset-4"
            >
              Rider profile
            </Link>
          </aside>
        )}

        {related.length > 0 && (
          <section className="space-y-4 pt-6">
            <h2 className="text-2xl font-semibold tracking-tight">Keep reading</h2>
            <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {related.map((entry) => (
                <li key={entry.id}>
                  <PostCard post={entry} />
                </li>
              ))}
            </ul>
          </section>
        )}
      </article>
    </main>
  );
}

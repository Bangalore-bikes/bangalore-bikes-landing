import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { ArticleContent } from "@/components/common/article-content";
import { CoverImage } from "@/components/posts/cover-image";
import { Avatar } from "@/components/user/avatar";
import { getArticles } from "@/lib/content-source";
import {
  breadcrumbJsonLd,
  communityArticleJsonLd,
  jsonLdScript,
} from "@/lib/seo/jsonld";
import { ogImageUrl } from "@/lib/seo/og";
import { isPreviewDeployment, siteOrigin, siteName } from "@/lib/siteMetadata";

type Props = { params: Promise<{ slug: string }> };

export const revalidate = 60;

export async function generateStaticParams() {
  const articles = await getArticles();
  return articles.map((article) => ({ slug: article.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const articles = await getArticles();
  const article = articles.find((entry) => entry.slug === slug);
  if (!article) return { title: "Article not found", robots: { index: false } };
  const url = siteOrigin + "/blogs/" + article.slug;
  const image =
    article.imageUrl ??
    ogImageUrl({
      title: article.title,
      subtitle: article.summary,
      kind: "Community story",
    });
  return {
    title: article.title,
    description: article.summary,
    authors: [{ name: article.author }],
    alternates: { canonical: url },
    robots: { index: !isPreviewDeployment, follow: true },
    openGraph: {
      type: "article",
      siteName,
      title: article.title,
      description: article.summary,
      url,
      publishedTime: article.publishedAt,
      modifiedTime: article.updatedAt,
      authors: [article.author],
      images: [{ url: image, width: 1200, height: 630, alt: article.title }],
    },
    twitter: {
      card: "summary_large_image",
      title: article.title,
      description: article.summary,
      images: [image],
    },
  };
}

export default async function ArticlePage({ params }: Props) {
  const { slug } = await params;
  const articles = await getArticles();
  const article = articles.find((entry) => entry.slug === slug);
  if (!article) notFound();
  return (
    <main className="mx-auto w-full max-w-3xl space-y-8 py-12 sm:py-20">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: jsonLdScript([
            communityArticleJsonLd(article),
            breadcrumbJsonLd([
              { name: "Home", path: "/" },
              { name: "Community stories", path: "/blogs" },
              { name: article.title, path: `/blogs/${article.slug}` },
            ]),
          ]),
        }}
      />
      <Link className="underline underline-offset-4" href="/blogs">
        All community stories
      </Link>
      <article className="space-y-8">
        <header className="space-y-4">
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
            {article.title}
          </h1>
          <p className="text-lg leading-relaxed text-muted-foreground">
            {article.summary}
          </p>
          <p className="flex items-center gap-2 font-medium">
            <Avatar name={article.author} size="sm" />
            <span>By {article.author}</span>
          </p>
          <p className="text-sm text-muted-foreground">
            Published{" "}
            <time dateTime={article.publishedAt}>
              {new Intl.DateTimeFormat("en-IN", {
                dateStyle: "long",
                timeZone: "Asia/Kolkata",
              }).format(new Date(article.publishedAt ?? article.updatedAt))}
            </time>
          </p>
          {article.updatedAt !== article.publishedAt && (
            <p className="text-sm text-muted-foreground">
              Updated{" "}
              <time dateTime={article.updatedAt}>
                {new Intl.DateTimeFormat("en-IN", {
                  dateStyle: "long",
                  timeZone: "Asia/Kolkata",
                }).format(new Date(article.updatedAt))}
              </time>
            </p>
          )}
        </header>
        {article.imageUrl && (
          <div className="aspect-[16/9] w-full overflow-hidden rounded-xl border border-border bg-muted">
            <CoverImage
              src={article.imageUrl}
              alt={article.imageAlt ?? article.title}
              width={1200}
              height={675}
              priority
              className="h-full w-full object-cover"
            />
          </div>
        )}
        <ArticleContent article={article} />
      </article>
    </main>
  );
}

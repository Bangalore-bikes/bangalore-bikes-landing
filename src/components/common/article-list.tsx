import Link from "next/link";
import { CoverImage } from "@/components/posts/cover-image";
import { Avatar } from "@/components/user/avatar";
import type { CommunityArticle } from "@/lib/articleSchema";

function articleThumb(article: CommunityArticle): string | null {
  if (article.imageUrl) return article.imageUrl;
  const img = article.blocks.find((block) => block.type === "image");
  return img && img.type === "image" ? img.url : null;
}

export function ArticleList({
  articles,
  headingLevel = 2,
}: {
  articles: readonly CommunityArticle[];
  headingLevel?: 2 | 3;
}) {
  const Heading = headingLevel === 3 ? "h3" : "h2";
  return (
    <ul className="divide-y divide-border">
      {articles.map((article) => {
        const thumb = articleThumb(article);
        return (
          <li key={article.slug} className="py-6 first:pt-0">
            <div className={thumb ? "grid gap-5 sm:grid-cols-[220px_1fr] sm:items-start" : ""}>
              {thumb && (
                <Link
                  href={"/blogs/" + article.slug}
                  className="block aspect-[16/10] w-full overflow-hidden rounded-lg border border-border bg-muted"
                >
                  <CoverImage
                    src={thumb}
                    alt={article.imageAlt ?? article.title}
                    width={640}
                    height={400}
                    className="h-full w-full object-cover transition-transform duration-300 hover:scale-[1.02]"
                  />
                </Link>
              )}
              <div className="space-y-3">
                <Heading className="text-2xl font-semibold">
                  <Link
                    className="underline underline-offset-4"
                    href={"/blogs/" + article.slug}
                  >
                    {article.title}
                  </Link>
                </Heading>
                <p className="max-w-prose leading-relaxed text-muted-foreground">
                  {article.summary}
                </p>
                <p className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Avatar name={article.author} size="xs" />
                  <span>
                    By {article.author} ·{" "}
                    <time dateTime={article.publishedAt ?? article.updatedAt}>
                      {new Intl.DateTimeFormat("en-IN", {
                        dateStyle: "medium",
                        timeZone: "Asia/Kolkata",
                      }).format(new Date(article.publishedAt ?? article.updatedAt))}
                    </time>
                  </span>
                </p>
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

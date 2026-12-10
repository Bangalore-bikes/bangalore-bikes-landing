import { ArticleList } from "@/components/common/article-list";
import { SectionHeading } from "@/components/home/SectionHeading";
import { getArticles } from "@/lib/content-source";

export async function LatestArticles() {
  const articles = await getArticles();
  if (articles.length === 0) return null;
  return (
    <section aria-labelledby="latest-articles-title" className="border-t border-border pt-10">
      <SectionHeading
        id="latest-articles-title"
        eyebrow="Reading"
        title="Community stories"
      />
      <ArticleList articles={articles.slice(0, 3)} headingLevel={3} />
    </section>
  );
}

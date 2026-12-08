import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";

export function HomeHero({
  stats,
}: {
  stats: Array<{ label: string; value: number }>;
}) {
  const summary = stats
    .map((stat) => `${stat.value} ${stat.label.toLowerCase()}`)
    .join(" · ");

  return (
    <section className="pt-8 sm:pt-12">
      <div className="grid gap-6 border-b border-border pb-7 lg:grid-cols-12 lg:items-end lg:gap-10">
        <div className="lg:col-span-7">
          <h1 className="max-w-2xl text-4xl font-bold leading-[1.03] tracking-[-0.03em] sm:text-5xl lg:text-6xl">
            Find your next ride out of Bangalore.
          </h1>
        </div>

        <div className="space-y-5 lg:col-span-5">
          <p className="max-w-md text-base leading-relaxed text-muted-foreground sm:text-lg">
            Pick a distance and a month, read what riders recorded, then show up on
            Sunday mornings.
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <Link
              href="#plan"
              className="inline-flex min-h-11 items-center gap-2 rounded-md bg-dixie px-5 text-sm font-semibold text-black transition-colors hover:bg-dixie-400"
            >
              Plan a ride <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
            <Link
              href="/join"
              className="inline-flex min-h-11 items-center rounded-md border border-border px-5 text-sm font-semibold transition-colors hover:border-foreground"
            >
              Join the community
            </Link>
          </div>
          {summary && (
            <p className="text-xs text-muted-foreground">{summary}</p>
          )}
        </div>
      </div>

      <figure className="mt-6">
        <div className="relative aspect-[16/9] w-full overflow-hidden rounded-xl border border-border bg-muted sm:aspect-[21/9]">
          <Image
            src="/hero-banner.webp"
            alt="Bangalore riders lined up with their motorcycles on a Sunday morning ride"
            fill
            priority
            sizes="(min-width: 1280px) 1216px, 100vw"
            className="object-cover object-[center_45%]"
          />
        </div>
        <figcaption className="mt-3 flex flex-wrap items-center justify-between gap-3 text-xs text-muted-foreground">
          <span>r/BangaloreBikes Sunday morning lineup · all brands welcome</span>
          <Link
            href="/wiki/ride-rules"
            className="font-medium text-foreground underline underline-offset-4"
          >
            First group ride guide
          </Link>
        </figcaption>
      </figure>
    </section>
  );
}

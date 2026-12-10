import Image from "next/image";
import Link from "next/link";
import { ArrowRight, ArrowUpRight } from "lucide-react";

type HeroStat = { label: string; value: number };

export function HomeHero({ stats }: { stats: HeroStat[] }) {
  return (
    <section className="pt-5 sm:pt-7">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1 border-b border-border pb-3 text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
        <span className="text-foreground">r/BangaloreBikes</span>
        <span className="hidden sm:inline">Bengaluru, Karnataka</span>
        <span>Every brand, every pace</span>
      </div>

      <div className="grid gap-8 pt-8 pb-9 sm:gap-10 lg:grid-cols-12 lg:items-center lg:gap-12 lg:pt-10">
        <div className="lg:col-span-7">
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-dixie-700 dark:text-dixie-400">
            Ride reports · road notes · workshop finds
          </p>

          <h1 className="mt-4 max-w-3xl text-balance text-[clamp(2.4rem,6vw,4.75rem)] font-bold leading-[0.95] tracking-[-0.045em]">
            The road out of{" "}
            <span className="font-serif font-normal italic tracking-[-0.02em]">
              Bangalore
            </span>
            , mapped by the people who ride it.
          </h1>

          <p className="mt-6 max-w-md text-base leading-relaxed text-muted-foreground sm:text-lg">
            Pick a distance and a month, read what riders actually recorded, then
            show up on Sunday morning.
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3">
            <Link
              href="#plan"
              className="group inline-flex min-h-12 items-center gap-2 bg-foreground px-6 text-sm font-semibold text-background transition-colors hover:bg-dixie hover:text-black"
            >
              Plan a ride
              <ArrowRight
                className="size-4 transition-transform group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </Link>
            <Link
              href="/join"
              className="inline-flex min-h-12 items-center text-sm font-semibold underline decoration-border decoration-2 underline-offset-[6px] transition-colors hover:decoration-dixie"
            >
              Join the community
            </Link>
          </div>
        </div>

        <figure className="lg:col-span-5">
          <div className="relative aspect-[4/3] w-full overflow-hidden bg-muted sm:aspect-[16/10] lg:aspect-[5/6]">
            <Image
              src="/hero-banner.webp"
              alt="Bangalore riders lined up with their motorcycles on a Sunday morning ride"
              fill
              priority
              fetchPriority="high"
              sizes="(min-width: 1024px) 480px, 100vw"
              className="object-cover object-[center_45%]"
            />
            <span className="absolute left-3 top-3 bg-background/90 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.16em] backdrop-blur">
              Sunday lineup
            </span>
          </div>
          <figcaption className="mt-3 flex items-center justify-between gap-4 text-xs text-muted-foreground">
            <span>All brands welcome · photo from the subreddit</span>
            <Link
              href="/wiki/ride-rules"
              className="inline-flex shrink-0 items-center gap-1 font-medium text-foreground underline underline-offset-4"
            >
              First ride guide
              <ArrowUpRight className="size-3" aria-hidden="true" />
            </Link>
          </figcaption>
        </figure>
      </div>

      <div className="flex flex-wrap items-end justify-between gap-6 border-y border-border py-5">
        <dl className="flex flex-wrap items-end gap-x-10 gap-y-4">
          {stats.map((stat) => (
            <div key={stat.label}>
              <dt className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                {stat.label}
              </dt>
              <dd className="mt-1 text-3xl font-bold leading-none tabular-nums">
                {stat.value}
              </dd>
            </div>
          ))}
        </dl>
        <Link
          href="/destinations"
          className="group inline-flex items-center gap-1.5 text-sm font-semibold underline underline-offset-4"
        >
          Browse the destination archive
          <ArrowUpRight
            className="size-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-dixie"
            aria-hidden="true"
          />
        </Link>
      </div>
    </section>
  );
}

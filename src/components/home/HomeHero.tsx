import Image from "next/image";
import Link from "next/link";

import { Button } from "@/components/ui/button";

type HomeHeroProps = {
  destinationCount: number | null;
  guideCount: number;
};

export function HomeHero({ destinationCount, guideCount }: HomeHeroProps) {
  return (
    <section aria-labelledby="home-hero-title" className="pt-6 sm:pt-8">
      <div className="grid gap-6 lg:grid-cols-12 lg:items-start lg:gap-10">
        <div className="lg:col-span-7">
          <h1
            id="home-hero-title"
            className="font-display text-[clamp(2.25rem,4.6vw,3.9rem)] font-bold leading-[1.01] tracking-[-0.03em] text-balance"
          >
            Bangalore bikes, Sunday rides, and route logs.
          </h1>
        </div>

        <div className="lg:col-span-5 lg:pt-1">
          <p className="max-w-md text-base leading-relaxed text-muted-foreground sm:text-lg">
            Every motorcycle and riding pace welcome in Bengaluru.{" "}
            {destinationCount !== null
              ? `Explore ${destinationCount} rider-mapped destinations across Karnataka, read ${guideCount} rider guides, or roll out this weekend.`
              : `Explore rider-mapped destinations across Karnataka, read ${guideCount} rider guides, or roll out this weekend.`}
          </p>

          <div className="mt-4 flex flex-wrap items-center gap-3">
            <Button
              asChild
              size="lg"
              className="min-h-11 bg-dixie-400 px-6 font-semibold text-charcoal-900 hover:bg-dixie-500"
            >
              <Link href="#plan">Plan a ride</Link>
            </Button>
            <Button
              asChild
              size="lg"
              variant="outline"
              className="min-h-11 px-5 font-semibold"
            >
              <Link href="/destinations">Browse destinations</Link>
            </Button>
          </div>
        </div>
      </div>

      <div className="relative mt-7 aspect-[16/9] w-full overflow-hidden rounded-lg border border-border bg-muted sm:mt-8 sm:aspect-[21/9] lg:h-[clamp(280px,43svh,440px)] lg:aspect-auto">
        <Image
          src="/hero-banner.webp"
          alt="Bangalore riders lined up with their motorcycles on red Karnataka dirt before a Sunday morning ride"
          fill
          priority
          fetchPriority="high"
          sizes="(min-width: 1280px) 1216px, calc(100vw - 2rem)"
          className="object-cover object-[center_56%]"
        />
      </div>
    </section>
  );
}

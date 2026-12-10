import Link from "next/link";

import { RideDirectory } from "@/components/rides/ride-directory";
import { Button } from "@/components/ui/button";
import { SectionHeading } from "@/components/home/SectionHeading";
import { getMergedRides } from "@/lib/rides/merged";

export async function UpcomingRides() {
  const rides = await getMergedRides();
  return (
    <section className="border-t border-border pt-10" aria-labelledby="UpcomingRides-title">
      <SectionHeading id="UpcomingRides-title" eyebrow="Calendar" title="Upcoming rides" />
      <div className="max-w-prose leading-relaxed">
        <RideDirectory rides={rides} upcomingOnly />
      </div>
      <Button asChild variant="outline" className="mt-6 min-h-11">
        <Link href="/rides">Explore community rides</Link>
      </Button>
    </section>
  );
}

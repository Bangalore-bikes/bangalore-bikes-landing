import Link from "next/link";

import { CommunityPage } from "@/components/common/community-page";
import { RideDirectory } from "@/components/rides/ride-directory";
import { Button } from "@/components/ui/button";
import { getMergedRides } from "@/lib/rides/merged";
import { createPageMetadata } from "@/lib/siteMetadata";

export const revalidate = 60;

export async function generateMetadata() {
  const rides = await getMergedRides();
  return createPageMetadata("/rides", { index: rides.length > 0 });
}

export default async function RidesPage() {
  const rides = await getMergedRides();
  return (
    <CommunityPage
      title="Community rides"
      description="Explore community ride plans or post a breakfast run to share into the WhatsApp group. Confirm the meeting point, route, pace, and gear rules before setting off."
      actionLabel="Visit ride discussions on Reddit"
    >
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-4">
        <p className="text-sm text-muted-foreground">
          Most group rides coordinate live on WhatsApp — post a run here for an RSVP list,
          directions link, and calendar export.
        </p>
        <Button asChild className="min-h-10">
          <Link href="/rides/new">Post a ride</Link>
        </Button>
      </div>
      <RideDirectory rides={rides} />
    </CommunityPage>
  );
}

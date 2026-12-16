import Link from "next/link";

import { CommunityPage } from "@/components/common/community-page";
import { WorkshopDirectory } from "@/components/maintenance/workshop-directory";
import { WORKSHOPS, type WorkshopEntry } from "@/data/workshops";
import { getPostsClient, hasDatabaseConfig } from "@/lib/db";
import {
  listWorkshopSummaries,
  type WorkshopReviewSummary,
} from "@/lib/workshops/reviews";
import { listWorkshopsForDirectory } from "@/lib/workshops/directory";
import { jsonLdScript, workshopsJsonLd } from "@/lib/seo/jsonld";

export const revalidate = 60;

export default async function GaragesPage() {
  let summaries: Record<string, WorkshopReviewSummary> = {};
  let workshops: readonly WorkshopEntry[] = WORKSHOPS;
  if (hasDatabaseConfig()) {
    try {
      const client = getPostsClient();
      const [loadedSummaries, loadedWorkshops] = await Promise.all([
        listWorkshopSummaries(client),
        listWorkshopsForDirectory(client),
      ]);
      summaries = loadedSummaries;
      if (loadedWorkshops.length > 0) workshops = loadedWorkshops;
    } catch {
      summaries = {};
      workshops = WORKSHOPS;
    }
  }

  return (
    <>
      {workshops.length > 0 && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: jsonLdScript(workshopsJsonLd(workshops)),
          }}
        />
      )}
      <CommunityPage
      title="Bengaluru workshops &amp; rider reviews"
      description="Start with attributed community mentions and first-hand rider reviews, not fabricated ratings. Confirm the workshop's current hours, bike support and estimate directly before visiting."
      actionLabel="Browse manufacturer manuals"
      actionUrl="/maintenance/manuals"
    >
      <h2 className="sr-only">Workshops and rider reviews</h2>
      <WorkshopDirectory workshops={workshops} initialSummaries={summaries} />

      <section aria-labelledby="compare-workshops-title">
        <h2 id="compare-workshops-title" className="text-2xl font-semibold">
          Questions worth asking before leaving your bike
        </h2>
        <ul className="mt-4 list-disc space-y-3 pl-5">
          <li>
            Do you service this motorcycle model and diagnose the issue I am
            describing?
          </li>
          <li>
            What work is included in the estimate, and will you ask before
            adding to it?
          </li>
          <li>
            Which parts will be used, and what does the invoice or warranty
            cover?
          </li>
        </ul>
      </section>

      <div className="flex flex-wrap gap-6 text-sm">
        <Link href="/write" className="underline underline-offset-4">
          Write a full service report on Rider posts
        </Link>
        <Link
          href="/wiki/emergency-contacts"
          className="underline underline-offset-4"
        >
          Need help during a ride? Read emergency &amp; roadside guidance
        </Link>
      </div>
    </CommunityPage>
    </>
  );
}

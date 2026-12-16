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
import { faqItemsJsonLd, jsonLdScript, workshopsJsonLd } from "@/lib/seo/jsonld";
import { siteOrigin } from "@/lib/siteMetadata";

export const revalidate = 60;

const GARAGE_FAQS = [
  {
    question: "How does Bangalore Bikes list motorcycle workshops in Bengaluru?",
    answer:
      "Every garage listed starts from attributed r/BangaloreBikes community mentions across neighbourhoods like JP Nagar, Jayanagar, HSR Layout, Koramangala, and Whitefield, paired with first-hand rider reviews rather than paid listings or fabricated star averages.",
  },
  {
    question: "What should I ask a bike mechanic before leaving my motorcycle?",
    answer:
      "Confirm experience with your exact motorcycle model, request an itemized estimate covering labour and parts before extra work starts, ask whether OEM or aftermarket spares are used, and clarify warranty terms on the invoice.",
  },
  {
    question: "When should I use an authorized service centre vs an independent garage?",
    answer:
      "Use authorized service centres for warranty-covered motorcycles, ECU updates, and recall work; use trusted independent workshops for post-warranty periodic maintenance, fork rebuilds, chain and sprocket kits, and custom touring setups.",
  },
] as const;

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
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: jsonLdScript([
            ...(workshops.length > 0 ? [workshopsJsonLd(workshops)] : []),
            faqItemsJsonLd(GARAGE_FAQS, `${siteOrigin}/maintenance/garages`),
          ]),
        }}
      />
      <CommunityPage
      title="Bike mechanics &amp; motorcycle garages in Bangalore"
      description="Start with attributed community mentions across JP Nagar, Jayanagar, HSR Layout, Koramangala, and Whitefield plus first-hand rider reviews, not fabricated ratings."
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

      <section aria-labelledby="garage-faq-title" className="border-t border-border pt-6">
        <h2 id="garage-faq-title" className="text-2xl font-semibold">
          Garage directory notes
        </h2>
        <dl className="mt-4 space-y-4">
          {GARAGE_FAQS.map((item) => (
            <div key={item.question}>
              <dt className="font-medium">{item.question}</dt>
              <dd className="mt-1 text-sm leading-relaxed text-muted-foreground">{item.answer}</dd>
            </div>
          ))}
        </dl>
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

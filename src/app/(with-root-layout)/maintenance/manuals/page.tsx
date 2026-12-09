import Link from "next/link";

import { ManufacturerDirectory } from "@/components/maintenance/manufacturer-directory";
import {
  MANUFACTURERS,
  MANUAL_SPEC_CHECKLIST,
} from "@/data/manufacturers";
import { createPageMetadata } from "@/lib/siteMetadata";

export const metadata = createPageMetadata("/maintenance/manuals");

export default function ManualsDirectoryPage() {
  return (
    <main className="mx-auto w-full max-w-6xl space-y-12 px-2 py-10 sm:px-0 sm:py-16">
      <header className="space-y-4 border-b border-border pb-8">
        <Link
          href="/maintenance"
          className="inline-flex min-h-10 items-center text-sm underline underline-offset-4"
        >
          Back to maintenance
        </Link>
        <h1 className="max-w-3xl text-4xl font-bold tracking-tight sm:text-5xl">
          Manufacturer portals &amp; owner&apos;s manuals
        </h1>
        <p className="max-w-prose text-lg leading-relaxed text-muted-foreground">
          One directory to reach official motorcycle and EV manufacturer portals in India.
          Download the latest year-specific owner&apos;s manual directly from the OEM instead
          of relying on outdated third-party copies.
        </p>
      </header>

      <section aria-labelledby="spec-checklist-title" className="space-y-4">
        <h2 id="spec-checklist-title" className="text-2xl font-semibold tracking-tight">
          Five things to verify in your bike&apos;s manual
        </h2>
        <dl className="grid gap-4 border-y border-border py-6 sm:grid-cols-2 lg:grid-cols-5">
          {MANUAL_SPEC_CHECKLIST.map((entry) => (
            <div key={entry.item} className="space-y-1.5">
              <dt className="text-sm font-semibold">{entry.item}</dt>
              <dd className="text-xs leading-relaxed text-muted-foreground">{entry.why}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section aria-labelledby="oem-directory-title" className="space-y-4">
        <div className="space-y-1">
          <h2 id="oem-directory-title" className="text-2xl font-semibold tracking-tight">
            Official manufacturer portals
          </h2>
          <p className="text-sm text-muted-foreground">
            Always match your exact VIN or model year before following torque, oil grade or
            valve-clearance numbers.
          </p>
        </div>
        <ManufacturerDirectory entries={MANUFACTURERS} />
      </section>

      <footer className="flex flex-wrap gap-6 border-t border-border pt-6 text-sm">
        <Link href="/maintenance/garages" className="underline underline-offset-4">
          Browse Bengaluru workshop experiences &amp; reviews
        </Link>
        <Link href="/wiki/emergency-contacts" className="underline underline-offset-4">
          Emergency &amp; roadside guidance
        </Link>
      </footer>
    </main>
  );
}

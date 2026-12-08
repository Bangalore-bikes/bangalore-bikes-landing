import { WhatsAppJoin } from "@/components/common/whatsapp-join";
import { communityLinks } from "@/lib/community";
import { createPageMetadata } from "@/lib/siteMetadata";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";

export const metadata = createPageMetadata("/join");

export default function JoinPage() {
  return (
    <main className="mx-auto w-full max-w-6xl px-2 py-10 sm:px-0 sm:py-16">
      <header className="border-b border-border pb-8 sm:pb-10">
        <h1 className="max-w-3xl text-balance text-5xl font-bold leading-none tracking-tight sm:text-7xl">
          Find your riding community.
        </h1>
        <p className="mt-5 max-w-prose text-lg leading-relaxed text-muted-foreground">
          All motorcycles, all experience levels. Plan rides on WhatsApp, share
          what you’ve learned here, or join the conversation on Reddit.
        </p>
      </header>
      <WhatsAppJoin />
      <section
        aria-labelledby="community-workflow"
        className="grid gap-7 border-t border-border py-9 md:grid-cols-[1fr_1.6fr] md:gap-12"
      >
        <div>
          <h2
            id="community-workflow"
            className="text-3xl font-semibold tracking-tight"
          >
            From group chat to the open road
          </h2>
          <p className="mt-3 max-w-prose text-muted-foreground">
            A simple way to keep ride plans in WhatsApp and share confirmed
            details on the site.
          </p>
        </div>
        <div>
          <dl className="divide-y divide-border border-y border-border">
            <div className="grid gap-1 py-3 sm:grid-cols-[9rem_1fr]">
              <dt className="font-semibold">Announcements</dt>
              <dd className="text-sm leading-relaxed text-muted-foreground">
                Share confirmed times, meeting points, and updates.
              </dd>
            </div>
            <div className="grid gap-1 py-3 sm:grid-cols-[9rem_1fr]">
              <dt className="font-semibold">Main group</dt>
              <dd className="text-sm leading-relaxed text-muted-foreground">
                Ask questions, meet riders, and find the right subgroup.
              </dd>
            </div>
            <div className="grid gap-1 py-3 sm:grid-cols-[9rem_1fr]">
              <dt className="font-semibold">Ride subgroups</dt>
              <dd className="text-sm leading-relaxed text-muted-foreground">
                Plan routes and coordinate with the riders going on that trip.
              </dd>
            </div>
          </dl>
          <Link
            href="/write"
            className="mt-3 inline-flex min-h-11 items-center gap-1.5 font-medium underline underline-offset-4"
          >
            Import an announcement into a draft{" "}
            <ArrowUpRight aria-hidden="true" className="size-4" />
          </Link>
        </div>
      </section>
      <section className="border-t border-border py-8">
        <h2 className="text-2xl font-semibold">Prefer to stay on Reddit?</h2>
        <p className="mt-4 max-w-prose leading-relaxed text-muted-foreground">
          Read discussions and share experiences without joining a
          phone-number-based group.
        </p>
        <a
          href={communityLinks.subreddit}
          className="mt-4 inline-flex min-h-11 items-center underline underline-offset-4"
        >
          Visit r/BangaloreBikes
        </a>
      </section>
    </main>
  );
}

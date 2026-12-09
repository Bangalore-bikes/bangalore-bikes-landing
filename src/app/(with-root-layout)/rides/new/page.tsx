import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { RideForm } from "@/components/rides/ride-form";
import { getServerUser } from "@/lib/auth/server";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Post a community ride",
  robots: { index: false, follow: false },
};

export default async function NewRidePage() {
  const viewer = await getServerUser();
  if (!viewer) redirect("/login?next=/rides/new");

  return (
    <main className="mx-auto w-full max-w-3xl space-y-8 py-12 sm:py-16">
      <header className="space-y-3">
        <Link href="/rides" className="inline-flex min-h-10 items-center text-sm underline underline-offset-4">
          Back to community rides
        </Link>
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Post a ride plan</h1>
        <p className="max-w-prose text-muted-foreground">
          Share your breakfast run or weekend ride here, copy the invite straight into the
          WhatsApp group, and let riders RSVP with what they are riding.
        </p>
      </header>
      <RideForm />
    </main>
  );
}

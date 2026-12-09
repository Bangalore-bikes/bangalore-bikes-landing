import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { ProfileForm } from "@/components/auth/profile-form";
import { findUserById } from "@/lib/auth/repository";
import { getServerUser } from "@/lib/auth/server";
import { getPostsClient, hasDatabaseConfig } from "@/lib/db";
import { formatDate } from "@/lib/posts/format";

export const metadata: Metadata = {
  title: "Your profile",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function ProfileSettingsPage() {
  const viewer = await getServerUser();
  if (!viewer) redirect("/login?next=/account/profile");
  if (!hasDatabaseConfig()) redirect("/writers/" + viewer.handle);

  const user = await findUserById(getPostsClient(), viewer.id);
  if (!user) redirect("/login");

  return (
    <main className="py-10 sm:py-14">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-2">
          <p className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">
            Account
          </p>
          <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Your profile</h1>
          <p className="max-w-2xl text-muted-foreground">
            This is what other riders see beside your posts and comments. Joined{" "}
            {formatDate(user.createdAt)}.
          </p>
        </div>
        <Link
          href={`/writers/${user.handle}`}
          className="text-sm text-muted-foreground underline-offset-4 hover:underline"
        >
          @{user.handle}
        </Link>
      </div>

      <div className="max-w-2xl">
        <ProfileForm
          user={{
            handle: user.handle,
            displayName: user.displayName,
            bio: user.bio,
            bikeFlair: user.bikeFlair,
            ridingArea: user.ridingArea,
            avatarUrl: user.avatarUrl,
            bikeImageUrl: user.bikeImageUrl,
          }}
        />
      </div>
    </main>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { AdminDashboard } from "@/components/admin/admin-dashboard";
import { AdminSignIn } from "@/components/admin/admin-sign-in";
import { getServerSession } from "next-auth";
import { authOptions, hasAuthConfig, isAdminLogin } from "@/lib/auth";
import { getServerUser } from "@/lib/auth/server";
import { hasDatabaseConfig } from "@/lib/db";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Content admin",
  robots: { index: false, follow: false },
};

function Frame({ children }: { children: React.ReactNode }) {
  return (
    <main className="mx-auto w-full max-w-6xl space-y-8 py-12 sm:py-16">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-3">
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
            Content admin
          </h1>
          <p className="max-w-prose leading-relaxed text-muted-foreground">
            Manage community stories, curated rides, and resource links. Edits are
            validated against the public content schemas and revalidate the
            affected pages.
          </p>
        </div>
        <Link href="/moderation" className="text-sm underline underline-offset-4">
          Open moderation console
        </Link>
      </header>
      {children}
      <p className="text-sm text-muted-foreground">
        <Link href="/" className="underline underline-offset-4">
          Back to the public site
        </Link>
      </p>
    </main>
  );
}

export default async function AdminPage() {
  const viewer = await getServerUser();

  if (viewer?.role === "moderator") {
    if (!hasDatabaseConfig()) {
      return (
        <Frame>
          <div className="space-y-3 rounded-md border border-border bg-secondary p-6">
            <h2 className="text-xl font-semibold">
              Signed in, but the database is not configured
            </h2>
            <p className="max-w-prose leading-relaxed">
              Set <code>TURSO_DATABASE_URL</code> and{" "}
              <code>TURSO_AUTH_TOKEN</code>, then run{" "}
              <code>npm run db:migrate</code> against the intended database before
              editing content.
            </p>
          </div>
        </Frame>
      );
    }
    return (
      <Frame>
        <AdminDashboard actor={`@${viewer.handle}`} />
      </Frame>
    );
  }

  if (hasAuthConfig()) {
    const session = await getServerSession(authOptions);
    if (!session?.user) {
      return (
        <Frame>
          <AdminSignIn />
        </Frame>
      );
    }

    if (!isAdminLogin(session.user.login)) {
      return (
        <Frame>
          <div className="space-y-3 rounded-md border border-border bg-secondary p-6">
            <h2 className="text-xl font-semibold">Access denied</h2>
            <p className="max-w-prose leading-relaxed">
              Signed in as{" "}
              <strong>{session.user.login ?? session.user.name}</strong>, which is
              not on the moderator allowlist.
            </p>
          </div>
        </Frame>
      );
    }

    if (!hasDatabaseConfig()) {
      return (
        <Frame>
          <div className="space-y-3 rounded-md border border-border bg-secondary p-6">
            <h2 className="text-xl font-semibold">
              Signed in, but the database is not configured
            </h2>
            <p className="max-w-prose leading-relaxed">
              Set <code>TURSO_DATABASE_URL</code> and{" "}
              <code>TURSO_AUTH_TOKEN</code> before editing content.
            </p>
          </div>
        </Frame>
      );
    }

    return (
      <Frame>
        <AdminDashboard actor={session.user.login as string} />
      </Frame>
    );
  }

  if (!viewer) {
    redirect("/login?next=/admin");
  }

  return (
    <Frame>
      <div className="space-y-3 rounded-md border border-border bg-secondary p-6">
        <h2 className="text-xl font-semibold">Moderators only</h2>
        <p className="max-w-prose leading-relaxed">
          Signed in as <strong>@{viewer.handle}</strong>, which is a standard rider
          account. Ask a site owner to promote your verified account to Moderator
          in Moderation, or include your email in <code>ADMIN_EMAILS</code>, to
          unlock content administration.
        </p>
      </div>
    </Frame>
  );
}

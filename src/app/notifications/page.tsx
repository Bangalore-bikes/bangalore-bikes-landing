import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { NotificationsInbox } from "@/components/common/notifications-inbox";
import { getServerUser } from "@/lib/auth/server";
import { getPostsClient, hasDatabaseConfig } from "@/lib/db";
import { listNotifications } from "@/lib/notifications";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Notifications",
  robots: { index: false, follow: false },
};

export default async function NotificationsPage() {
  const viewer = await getServerUser();
  if (!viewer) redirect("/login?next=/notifications");

  const data = hasDatabaseConfig()
    ? await listNotifications(getPostsClient(), viewer.id, 50).catch(() => ({
        notifications: [],
        unreadCount: 0,
      }))
    : { notifications: [], unreadCount: 0 };

  return (
    <main className="mx-auto w-full max-w-3xl space-y-8 py-10 sm:py-14">
      <header className="space-y-2">
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
          Notifications
        </h1>
        <p className="text-muted-foreground">
          Activity on your posts, workshops, rides and moderation decisions.
        </p>
      </header>
      <NotificationsInbox
        initialItems={data.notifications}
        initialUnread={data.unreadCount}
      />
    </main>
  );
}

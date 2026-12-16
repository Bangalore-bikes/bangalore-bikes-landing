"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

import { AdminDestinationsTab } from "@/components/admin/admin-destinations-tab";
import { AdminPostsTab } from "@/components/admin/admin-posts-tab";
import { AdminRidesTab } from "@/components/admin/admin-rides-tab";
import { AdminWorkshopsTab } from "@/components/admin/admin-workshops-tab";
import { ModerationUsers } from "@/components/posts/moderation-users";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { ModerationUserSummary } from "@/lib/auth/repository";
import type { SubmittedWorkshopRow } from "@/lib/workshops/submissions";

type TabId =
  | "overview"
  | "destinations"
  | "workshops"
  | "posts"
  | "users"
  | "rides";

type OverviewMetrics = {
  users: {
    total: number;
    verified: number;
    moderators: number;
    trusted: number;
    disabled: number;
  };
  posts: {
    total: number;
    published: number;
    pending: number;
    draft: number;
    archived: number;
  };
  comments: number;
  reactions: number;
  destinations: { total: number; published: number };
  workshops: { total: number; published: number; pendingSuggestions: number };
  rides: { total: number; scheduled: number; rsvps: number };
};

export function AdminControlSuite({
  actor,
  viewerId,
  initialUsers,
  initialPendingWorkshops,
}: {
  actor: string;
  viewerId: string;
  initialUsers: ModerationUserSummary[];
  initialPendingWorkshops: SubmittedWorkshopRow[];
}) {
  const [tab, setTab] = useState<TabId>("overview");
  const [metrics, setMetrics] = useState<OverviewMetrics | null>(null);

  const loadOverview = useCallback(async () => {
    try {
      const response = await fetch("/api/admin/overview", { cache: "no-store" });
      if (response.ok) {
        setMetrics((await response.json()) as OverviewMetrics);
      }
    } catch {
      // Non-fatal; retry on tab switch.
    }
  }, []);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  const tabs: Array<{ id: TabId; label: string; count?: number }> = [
    { id: "overview", label: "Overview" },
    {
      id: "destinations",
      label: "Destinations",
      count: metrics?.destinations.total,
    },
    {
      id: "workshops",
      label: "Workshops",
      count: metrics?.workshops.pendingSuggestions || undefined,
    },
    {
      id: "posts",
      label: "Posts & Comments",
      count: metrics?.posts.pending || undefined,
    },
    { id: "users", label: "Riders & Trust", count: initialUsers.length },
    { id: "rides", label: "Rides & Collections" },
  ];

  return (
    <div className="space-y-6">
      <nav
        aria-label="Admin sections"
        className="flex flex-wrap gap-2 border-b border-border pb-4"
      >
        {tabs.map((item) => (
          <Button
            key={item.id}
            type="button"
            variant={tab === item.id ? "default" : "outline"}
            size="sm"
            onClick={() => setTab(item.id)}
            className="h-9 gap-2"
          >
            <span>{item.label}</span>
            {item.count !== undefined && item.count > 0 && (
              <Badge
                variant={tab === item.id ? "secondary" : "outline"}
                className="px-1.5 py-0 text-xs tabular-nums"
              >
                {item.count}
              </Badge>
            )}
          </Button>
        ))}
      </nav>

      {tab === "overview" && (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div className="rounded-xl border border-border bg-card p-5">
              <p className="text-sm text-muted-foreground">Destinations in DB</p>
              <p className="mt-1 text-3xl font-bold tabular-nums">
                {metrics ? metrics.destinations.total : "—"}
              </p>
              <p className="mt-2 text-xs text-muted-foreground">
                {metrics
                  ? `${metrics.destinations.published} published as full SEO pages`
                  : "Loading from database…"}
              </p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="mt-4"
                onClick={() => setTab("destinations")}
              >
                Manage destinations
              </Button>
            </div>

            <div className="rounded-xl border border-border bg-card p-5">
              <p className="text-sm text-muted-foreground">Rider posts & discussion</p>
              <p className="mt-1 text-3xl font-bold tabular-nums">
                {metrics ? metrics.posts.published : "—"}
              </p>
              <p className="mt-2 text-xs text-muted-foreground">
                {metrics
                  ? `${metrics.posts.pending} awaiting moderation · ${metrics.comments} comments · ${metrics.reactions} useful votes`
                  : "Loading from database…"}
              </p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="mt-4"
                onClick={() => setTab("posts")}
              >
                Review posts &amp; comments
              </Button>
            </div>

            <div className="rounded-xl border border-border bg-card p-5">
              <p className="text-sm text-muted-foreground">Riders & trust levels</p>
              <p className="mt-1 text-3xl font-bold tabular-nums">
                {metrics ? metrics.users.total : initialUsers.length}
              </p>
              <p className="mt-2 text-xs text-muted-foreground">
                {metrics
                  ? `${metrics.users.verified} verified · ${metrics.users.trusted} trusted authors · ${metrics.users.moderators} moderators`
                  : `${initialUsers.length} rider accounts loaded`}
              </p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="mt-4"
                onClick={() => setTab("users")}
              >
                Manage rider accounts
              </Button>
            </div>

            <div className="rounded-xl border border-border bg-card p-5">
              <p className="text-sm text-muted-foreground">Workshops directory</p>
              <p className="mt-1 text-3xl font-bold tabular-nums">
                {metrics ? metrics.workshops.published : "—"}
              </p>
              <p className="mt-2 text-xs text-muted-foreground">
                {metrics
                  ? `${metrics.workshops.pendingSuggestions} rider suggestions waiting`
                  : `${initialPendingWorkshops.length} rider suggestions waiting`}
              </p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="mt-4"
                onClick={() => setTab("workshops")}
              >
                Manage workshops
              </Button>
            </div>

            <div className="rounded-xl border border-border bg-card p-5">
              <p className="text-sm text-muted-foreground">Community rides</p>
              <p className="mt-1 text-3xl font-bold tabular-nums">
                {metrics ? metrics.rides.scheduled : "—"}
              </p>
              <p className="mt-2 text-xs text-muted-foreground">
                {metrics
                  ? `${metrics.rides.total} total organised · ${metrics.rides.rsvps} rider RSVPs`
                  : "Loading from database…"}
              </p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="mt-4"
                onClick={() => setTab("rides")}
              >
                Manage rides &amp; stories
              </Button>
            </div>

            <div className="rounded-xl border border-border bg-card p-5">
              <p className="text-sm text-muted-foreground">Moderation queue & shortcuts</p>
              <p className="mt-2 text-xs text-muted-foreground">
                Signed in as <strong>{actor}</strong>. Pending first-time posts and
                workshop suggestions are also accessible from the dedicated queue.
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                <Button asChild variant="outline" size="sm">
                  <Link href="/moderation">Open moderation queue</Link>
                </Button>
                <Button asChild variant="ghost" size="sm">
                  <Link href="/write">Write post</Link>
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      {tab === "destinations" && (
        <AdminDestinationsTab onMutated={() => void loadOverview()} />
      )}

      {tab === "workshops" && (
        <AdminWorkshopsTab
          initialPending={initialPendingWorkshops}
          onMutated={() => void loadOverview()}
        />
      )}

      {tab === "posts" && <AdminPostsTab onMutated={() => void loadOverview()} />}

      {tab === "users" && (
        <ModerationUsers initialUsers={initialUsers} viewerId={viewerId} />
      )}

      {tab === "rides" && (
        <AdminRidesTab actor={actor} onMutated={() => void loadOverview()} />
      )}
    </div>
  );
}

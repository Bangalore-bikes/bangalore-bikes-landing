"use client";

import { CheckCheck } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { useAppDispatch, useAppSelector } from "@/hooks/use-viewer";
import type { NotificationRow } from "@/lib/notifications";
import { hydrateNotifications, markNotificationsRead } from "@/store/notifications-slice";

function when(iso: string): string {
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Kolkata",
  }).format(new Date(iso));
}

export function NotificationsInbox({
  initialItems,
  initialUnread,
}: {
  initialItems: NotificationRow[];
  initialUnread: number;
}) {
  const dispatch = useAppDispatch();
  const storeItems = useAppSelector((state) => state.notifications.items);
  const storeStatus = useAppSelector((state) => state.notifications.status);
  const storeUnread = useAppSelector((state) => state.notifications.unreadCount);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    dispatch(
      hydrateNotifications({ items: initialItems, unreadCount: initialUnread }),
    );
  }, [dispatch, initialItems, initialUnread]);

  const items = storeStatus === "ready" ? storeItems : initialItems;
  const unreadCount = storeStatus === "ready" ? storeUnread : initialUnread;

  async function markRead(payload: { id?: string; all?: boolean }) {
    setBusy(true);
    try {
      await dispatch(markNotificationsRead(payload));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      {unreadCount > 0 && (
        <div className="flex items-center justify-between border-b border-border pb-3">
          <p className="text-sm text-muted-foreground tabular-nums">
            {unreadCount} unread notification{unreadCount === 1 ? "" : "s"}
          </p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={busy}
            onClick={() => void markRead({ all: true })}
            className="gap-1.5"
          >
            <CheckCheck className="size-4" aria-hidden="true" />
            <span>Mark all read</span>
          </Button>
        </div>
      )}

      {items.length === 0 ? (
        <div className="rounded-xl border bg-card p-10 text-center">
          <p className="text-lg font-medium">All caught up</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Comments, useful votes, ride RSVPs, and moderation updates appear here.
          </p>
        </div>
      ) : (
        <ul className="divide-y divide-border rounded-xl border bg-card">
          {items.map((item) => (
            <li key={item.id}>
              <Link
                href={item.href}
                onClick={() => {
                  if (!item.readAt) void markRead({ id: item.id });
                }}
                className={`block p-4 transition-colors hover:bg-accent/50 ${
                  item.readAt ? "opacity-80" : "bg-dixie/5"
                }`}
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <p className={item.readAt ? "font-medium" : "font-semibold"}>
                    {item.title}
                  </p>
                  <time className="text-xs text-muted-foreground" dateTime={item.createdAt}>
                    {when(item.createdAt)}
                  </time>
                </div>
                {item.body && (
                  <p className="mt-1 text-sm text-muted-foreground">{item.body}</p>
                )}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

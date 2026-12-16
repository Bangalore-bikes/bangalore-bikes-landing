"use client";

import { ChevronDown } from "lucide-react";
import { Link } from "next-view-transitions";
import { useEffect, useRef, useState } from "react";

import { NotificationBell } from "@/components/common/notification-bell";
import { Avatar } from "@/components/user/avatar";
import { Button } from "@/components/ui/button";
import { useAppDispatch, useViewer, type Viewer } from "@/hooks/use-viewer";
import { notifyViewerChanged } from "@/lib/viewer-events";
import { clearViewer } from "@/store/viewer-slice";

async function logOut(dispatch: ReturnType<typeof useAppDispatch>) {
  dispatch(clearViewer());
  notifyViewerChanged({ local: false });
  try {
    await fetch("/api/account/logout", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: "{}",
    });
  } finally {
    window.location.assign("/");
  }
}

function links(viewer: NonNullable<Viewer>) {
  return [
    { href: "/write", label: "Write a post" },
    { href: "/drafts", label: "Your posts" },
    { href: "/notifications", label: "Notifications" },
    { href: "/account/profile", label: "Profile settings" },
    { href: `/writers/${viewer.handle}`, label: "Public profile" },
    { href: "/account/security", label: "Account security" },
    ...(viewer.role === "moderator"
      ? [
          { href: "/moderation", label: "Moderation" },
          { href: "/admin", label: "Content admin" },
        ]
      : []),
  ];
}

export function AccountMenu() {
  const viewer = useViewer();
  const dispatch = useAppDispatch();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const close = (event: MouseEvent) => {
      if (box.current && !box.current.contains(event.target as Node)) setOpen(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);

  if (viewer === undefined) {
    return (
      <div
        aria-hidden="true"
        className="flex h-9 w-40 items-center justify-end gap-2"
      >
        <span className="h-9 w-16 rounded-md bg-muted/40" />
        <span className="h-9 w-20 rounded-md bg-muted/40" />
      </div>
    );
  }

  if (!viewer) {
    return (
      <>
        <Button asChild variant="ghost">
          <Link href="/login">Log in</Link>
        </Button>
        <Button asChild variant="outline">
          <Link href="/signup">Sign up</Link>
        </Button>
      </>
    );
  }

  return (
    <div className="flex items-center gap-2">
      <NotificationBell />
      <div ref={box} className="relative">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className="flex items-center gap-2 rounded-full border border-border bg-background py-1 pr-2.5 pl-1 transition-colors hover:border-dixie focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
      >
        <Avatar
          name={viewer.displayName}
          handle={viewer.handle}
          src={viewer.avatarUrl}
          size="sm"
        />
        <span className="max-w-28 truncate text-sm font-medium">{viewer.displayName}</span>
        <ChevronDown
          className={`size-4 text-muted-foreground transition-transform ${open ? "rotate-180" : ""}`}
          aria-hidden="true"
        />
      </button>
      {open && (
        <div
          role="menu"
          className="absolute top-full right-0 z-50 mt-2 w-64 rounded-xl border border-border bg-popover p-1.5 text-popover-foreground shadow-lg"
        >
          <div className="mb-1 flex items-center gap-3 border-b border-border px-3 py-2.5">
            <Avatar
              name={viewer.displayName}
              handle={viewer.handle}
              src={viewer.avatarUrl}
              size="md"
              animate="always"
            />
            <div className="min-w-0">
              <p className="truncate text-sm font-medium">{viewer.displayName}</p>
              <p className="truncate text-xs text-muted-foreground">@{viewer.handle}</p>
            </div>
          </div>
          {links(viewer).map((item) => (
            <Link
              key={item.href}
              role="menuitem"
              href={item.href}
              onClick={() => setOpen(false)}
              className="block rounded-md px-3 py-2 text-sm hover:bg-accent hover:text-accent-foreground"
            >
              {item.label}
            </Link>
          ))}
          <button
            type="button"
            role="menuitem"
            onClick={() => void logOut(dispatch)}
            className="mt-1 block w-full rounded-md border-t border-border px-3 py-2 text-left text-sm hover:bg-accent hover:text-accent-foreground"
          >
            Log out
          </button>
        </div>
      )}
      </div>
    </div>
  );
}

/** Stacked version for the mobile sheet. */
export function AccountLinks() {
  const viewer = useViewer();
  const dispatch = useAppDispatch();
  if (viewer === undefined) {
    return (
      <div aria-hidden="true" className="flex flex-col gap-3">
        <span className="h-10 w-full rounded-md bg-muted/40" />
        <span className="h-10 w-full rounded-md bg-muted/40" />
      </div>
    );
  }
  if (!viewer) {
    return (
      <>
        <Button asChild variant="outline">
          <Link href="/login">Log in</Link>
        </Button>
        <Button asChild variant="outline">
          <Link href="/signup">Sign up</Link>
        </Button>
      </>
    );
  }
  return (
    <>
      <div className="flex items-center gap-3">
        <Avatar
          name={viewer.displayName}
          handle={viewer.handle}
          src={viewer.avatarUrl}
          size="lg"
          ring
          animate="always"
        />
        <div className="min-w-0">
          <p className="truncate font-medium">{viewer.displayName}</p>
          <p className="truncate text-sm text-muted-foreground">@{viewer.handle}</p>
        </div>
      </div>
      {links(viewer).map((item) => (
        <Button asChild variant="outline" key={item.href}>
          <Link href={item.href}>{item.label}</Link>
        </Button>
      ))}
      <Button variant="ghost" onClick={() => void logOut(dispatch)}>
        Log out
      </Button>
    </>
  );
}

"use client";

import { Search, Shield, ShieldCheck, ShieldOff } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { Avatar } from "@/components/user/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type {
  ModerationUserSummary,
  UserModerationAction,
} from "@/lib/auth/repository";

type FilterKind = "all" | "team" | "trusted" | "new" | "disabled";

const TRUST_LABEL: Record<number, string> = {
  0: "New",
  1: "Trusted",
  2: "Veteran",
};

export function ModerationUsers({
  initialUsers,
  viewerId,
}: {
  initialUsers: ModerationUserSummary[];
  viewerId: string;
}) {
  const [users, setUsers] = useState(initialUsers);
  const [filter, setFilter] = useState<FilterKind>("all");
  const [query, setQuery] = useState("");
  const [busyId, setBusyId] = useState("");
  const [error, setError] = useState("");

  async function act(userId: string, action: UserModerationAction) {
    setBusyId(userId);
    setError("");
    try {
      const response = await fetch("/api/moderation/users", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, action }),
      });
      const data = (await response.json().catch(() => ({}))) as {
        users?: ModerationUserSummary[];
        message?: string;
      };
      if (!response.ok || !data.users) {
        setError(data.message ?? "Could not update account status.");
        return;
      }
      setUsers(data.users);
    } catch {
      setError("Network error while updating account.");
    } finally {
      setBusyId("");
    }
  }

  const normalized = query.trim().toLowerCase();
  const visible = users.filter((user) => {
    const disabled = Boolean(user.disabledAt);
    if (filter === "team" && user.role !== "moderator") return false;
    if (filter === "trusted" && (user.role === "moderator" || user.trustLevel < 1 || disabled))
      return false;
    if (filter === "new" && (user.role === "moderator" || user.trustLevel !== 0 || disabled))
      return false;
    if (filter === "disabled" && !disabled) return false;
    if (!normalized) return true;
    return [user.displayName, user.handle, user.bikeFlair ?? ""]
      .join(" ")
      .toLowerCase()
      .includes(normalized);
  });

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        Add a team member by asking them to sign up and confirm their email at{" "}
        <Link href="/signup" className="underline underline-offset-4">
          /signup
        </Link>
        , then promote them to Moderator below. Root emails in{" "}
        <code>ADMIN_EMAILS</code> cannot be demoted or disabled here.
      </p>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {(
            [
              ["all", "All"],
              ["team", "Team (Moderators)"],
              ["trusted", "Trusted"],
              ["new", "New riders"],
              ["disabled", "Disabled"],
            ] as const
          ).map(([key, label]) => (
            <Button
              key={key}
              type="button"
              size="sm"
              variant={filter === key ? "secondary" : "outline"}
              onClick={() => setFilter(key)}
            >
              {label}
            </Button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search name, @handle, bike..."
            aria-label="Search rider accounts"
            className="h-9 pl-9"
          />
        </div>
      </div>

      {error && (
        <p role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm">
          {error}
        </p>
      )}
      {visible.length === 0 ? (
        <p className="rounded-xl border bg-card p-6 text-center text-sm text-muted-foreground">
          No matching rider accounts.
        </p>
      ) : (
        <ul className="divide-y divide-border rounded-xl border bg-card">
          {visible.map((user) => {
            const isSelf = user.id === viewerId;
            const disabled = Boolean(user.disabledAt);
            return (
              <li
                key={user.id}
                className="flex flex-wrap items-center justify-between gap-4 p-4"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <Avatar
                    name={user.displayName}
                    handle={user.handle}
                    src={user.avatarUrl}
                    size="sm"
                  />
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        href={`/writers/${user.handle}`}
                        className="font-medium hover:underline"
                      >
                        {user.displayName}
                      </Link>
                      <span className="text-xs text-muted-foreground">@{user.handle}</span>
                      {user.isOwner && (
                        <Badge variant="secondary" className="gap-1">
                          <ShieldCheck className="size-3" aria-hidden="true" />
                          Owner
                        </Badge>
                      )}
                      {user.role === "moderator" && !user.isOwner && (
                        <Badge variant="secondary" className="gap-1">
                          <Shield className="size-3" aria-hidden="true" />
                          Moderator
                        </Badge>
                      )}
                      {disabled ? (
                        <Badge variant="destructive">Disabled</Badge>
                      ) : (
                        <Badge variant="outline">
                          {TRUST_LABEL[user.trustLevel] ?? "New"}
                        </Badge>
                      )}
                      {!user.emailVerified && <Badge variant="outline">Unverified</Badge>}
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {user.bikeFlair ? `${user.bikeFlair} · ` : ""}
                      {user.approvedCount} approved · {user.rejectedCount} rejected
                    </p>
                  </div>
                </div>

                {!isSelf && !user.isOwner && (
                  <div className="flex flex-wrap items-center gap-2">
                    {user.role === "moderator" ? (
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={busyId === user.id}
                        onClick={() => void act(user.id, "remove-moderator")}
                        className="gap-1"
                      >
                        <ShieldOff className="size-3.5" aria-hidden="true" />
                        <span>Remove moderator</span>
                      </Button>
                    ) : (
                      !disabled &&
                      user.emailVerified && (
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={busyId === user.id}
                          onClick={() => void act(user.id, "make-moderator")}
                          className="gap-1"
                        >
                          <Shield className="size-3.5" aria-hidden="true" />
                          <span>Make moderator</span>
                        </Button>
                      )
                    )}
                    {user.role !== "moderator" && user.trustLevel === 0 && !disabled && (
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={busyId === user.id}
                        onClick={() => void act(user.id, "trust")}
                      >
                        Grant auto-publish
                      </Button>
                    )}
                    {user.role !== "moderator" && user.trustLevel > 0 && !disabled && (
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={busyId === user.id}
                        onClick={() => void act(user.id, "reset-trust")}
                      >
                        Require review
                      </Button>
                    )}
                    {user.role !== "moderator" &&
                      (disabled ? (
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={busyId === user.id}
                          onClick={() => void act(user.id, "enable")}
                        >
                          Restore
                        </Button>
                      ) : (
                        <Button
                          size="sm"
                          variant="ghost"
                          className="text-destructive hover:text-destructive"
                          disabled={busyId === user.id}
                          onClick={() => void act(user.id, "disable")}
                        >
                          Disable
                        </Button>
                      ))}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

"use client";

import Link from "next/link";
import { useState } from "react";

import { Avatar } from "@/components/user/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { ModerationUserSummary } from "@/lib/auth/repository";

type Action = "trust" | "reset-trust" | "disable" | "enable";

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
  const [busyId, setBusyId] = useState("");
  const [error, setError] = useState("");

  async function act(userId: string, action: Action) {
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

  return (
    <div className="space-y-4">
      {error && (
        <p role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm">
          {error}
        </p>
      )}
      {users.length === 0 ? (
        <p className="text-sm text-muted-foreground">No rider accounts registered yet.</p>
      ) : (
        <ul className="divide-y divide-border rounded-xl border bg-card">
          {users.map((user) => {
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
                      {user.role === "moderator" && <Badge variant="secondary">Moderator</Badge>}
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

                {!isSelf && (
                  <div className="flex flex-wrap items-center gap-2">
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

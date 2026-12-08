"use client";

import Link from "next/link";

import { Button } from "@/components/ui/button";
import { useViewer } from "@/hooks/use-viewer";

/** Shows profile management actions only on the signed-in rider's own public profile. */
export function ProfileOwnerLink({ handle }: { handle: string }) {
  const viewer = useViewer();
  if (!viewer || viewer.handle !== handle) return null;
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button asChild variant="outline" className="h-10">
        <Link href="/account/profile">Edit profile</Link>
      </Button>
      <Button asChild variant="outline" className="h-10">
        <Link href="/drafts">Manage posts</Link>
      </Button>
      <Button asChild className="h-10">
        <Link href="/write">Write a post</Link>
      </Button>
    </div>
  );
}

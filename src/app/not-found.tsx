import type { Metadata } from "next";

import { CommunityPage } from "@/components/common/community-page";

export const metadata: Metadata = {
  title: "Page not found",
  description:
    "This page may have moved, or the link may be incorrect. Return to the Bangalore Bikes homepage.",
  robots: { index: false, follow: false },
};

export default function NotFound() {
  return (
    <CommunityPage
      title="Page not found"
      description="This page may have moved, or the link may be incorrect. Return to the community homepage to find resources and Reddit discussions."
      actionLabel="Back to the homepage"
      actionUrl="/"
    />
  );
}

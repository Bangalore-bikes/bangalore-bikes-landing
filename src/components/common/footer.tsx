import Link from "next/link";
import { communityLinks } from "@/lib/community";

export const Footer = () => (
  <footer className="mx-auto mt-8 mb-4 flex w-full flex-col items-center gap-4 border-t border-border px-4 pt-6">
    <nav
      aria-label="Footer"
      className="flex flex-wrap justify-center gap-x-6 gap-y-3 text-sm"
    >
      <a
        href={communityLinks.subreddit}
        className="underline underline-offset-4"
      >
        r/BangaloreBikes
      </a>
      <Link href="/posts" className="underline underline-offset-4">
        Rider posts
      </Link>
      <Link href="/rides" className="underline underline-offset-4">
        Rides
      </Link>
      <Link href="/destinations" className="underline underline-offset-4">
        Destinations
      </Link>
      <Link href="/routes/under-100-km" className="underline underline-offset-4">
        Weekend routes
      </Link>
      <Link href="/destinations/archive" className="underline underline-offset-4">
        2010 route record
      </Link>
      <Link href="/maintenance/garages" className="underline underline-offset-4">
        Workshops &amp; garages
      </Link>
      <Link href="/maintenance/manuals" className="underline underline-offset-4">
        Owner manuals
      </Link>
      <Link href="/wiki" className="underline underline-offset-4">
        Community handbook
      </Link>
      <Link href="/join" className="underline underline-offset-4">
        Join the community
      </Link>
      <Link href="/contact" className="underline underline-offset-4">
        Contact moderators
      </Link>
      <a href="/rss.xml" className="underline underline-offset-4">
        RSS
      </a>
      <a href="/llms.txt" className="underline underline-offset-4">
        llms.txt
      </a>
    </nav>
    <p className="text-center text-xs text-muted-foreground">
      A community home for motorcycle riders in Bengaluru. All brands welcome.
    </p>
  </footer>
);

import Link from "next/link";
import { ArrowUpRight } from "lucide-react";

const ACTIONS: Array<{ href: string; title: string; text: string }> = [
  { href: "/rides", title: "Upcoming rides", text: "See what is planned and who is leading." },
  { href: "/write", title: "Write a post", text: "Share a ride report or a workshop find." },
  { href: "/maintenance", title: "Keep it running", text: "Garages, checklists and care notes." },
  { href: "/wiki", title: "Rider handbook", text: "Rules, safety and first-ride advice." },
  { href: "/join", title: "Join the group", text: "Scan the code and meet the riders." },
];

export function QuickActions() {
  return (
    <nav
      aria-label="Quick links"
      className="grid divide-y divide-border border-y border-border sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-5"
    >
      {ACTIONS.map(({ href, title, text }) => (
        <Link
          key={href}
          href={href}
          className="group flex flex-col justify-between gap-2 px-4 py-5 transition-colors hover:bg-muted/40 lg:border-r lg:border-border lg:last:border-r-0"
        >
          <span className="flex items-center justify-between gap-2 font-semibold">
            <span className="underline-offset-4 group-hover:underline">{title}</span>
            <ArrowUpRight
              className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-dixie"
              aria-hidden="true"
            />
          </span>
          <span className="text-sm leading-snug text-muted-foreground">{text}</span>
        </Link>
      ))}
    </nav>
  );
}

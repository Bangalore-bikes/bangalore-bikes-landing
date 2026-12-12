"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { MessageCircle, ArrowUpRight, QrCode } from "lucide-react";
import { communityLinks } from "@/lib/community";
import { Button } from "@/components/ui/button";

export function WhatsAppJoin() {
  const [revealed, setRevealed] = useState(false);

  return (
    <section
      aria-labelledby="whatsapp-join-title"
      className="my-8 grid items-center gap-8 rounded-xl border border-border bg-secondary p-6 text-secondary-foreground sm:p-10 md:grid-cols-[1fr_15rem] lg:gap-16"
    >
      <div>
        <MessageCircle
          className="size-7 text-emerald-700 dark:text-emerald-400"
          aria-hidden="true"
        />
        <h2
          id="whatsapp-join-title"
          className="mt-5 text-3xl font-bold leading-tight tracking-tight sm:text-4xl"
        >
          Join us on WhatsApp
        </h2>
        <p className="mt-5 max-w-prose leading-relaxed text-muted-foreground">
          Join the Bangalore Bikes WhatsApp group for community conversations
          and ride planning. Reveal the invite when you are ready to join on
          your phone or scan the code.
        </p>

        {revealed ? (
          <Button
            asChild
            className="mt-6 min-h-12 bg-emerald-500 px-5 text-black hover:bg-emerald-400"
          >
            <a
              href={communityLinks.whatsapp}
              rel="noopener noreferrer nofollow"
            >
              Join the WhatsApp group{" "}
              <ArrowUpRight className="ml-2 size-4" aria-hidden="true" />
            </a>
          </Button>
        ) : (
          <Button
            type="button"
            onClick={() => setRevealed(true)}
            className="mt-6 min-h-12 bg-emerald-500 px-5 text-black hover:bg-emerald-400"
          >
            <QrCode className="mr-2 size-4" aria-hidden="true" />
            Reveal WhatsApp invite &amp; QR code
          </Button>
        )}

        <p className="mt-4 max-w-prose text-sm leading-relaxed text-muted-foreground">
          Joining is optional and may expose your phone number to other members.
          The invite is revealed on click to reduce automated scraping, and
          group invite links can rotate.
        </p>
        <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm">
          <Link
            href="/wiki/whatsapp"
            className="inline-flex min-h-11 items-center underline underline-offset-4"
          >
            Read the privacy &amp; group guide
          </Link>
        </div>
      </div>

      <figure className="mx-auto w-full max-w-[15rem] text-center">
        {revealed ? (
          <>
            <a
              href={communityLinks.whatsapp}
              rel="noopener noreferrer nofollow"
              className="block rounded-xl bg-white p-3 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
            >
              <Image
                src="/whatsapp-invite.png"
                width={320}
                height={320}
                alt="Scan this QR code to open the Bangalore Bikes WhatsApp group invitation"
                className="h-auto w-full"
              />
            </a>
            <figcaption className="mt-4 text-sm text-muted-foreground">
              Scan to open the WhatsApp invitation.
            </figcaption>
            <div className="mt-2 flex flex-wrap justify-center gap-x-5 text-sm">
              <a
                href="/whatsapp-invite.png"
                download
                className="inline-flex min-h-11 items-center underline underline-offset-4"
              >
                Download PNG
              </a>
              <a
                href="/whatsapp-invite.svg"
                download
                className="inline-flex min-h-11 items-center underline underline-offset-4"
              >
                Download SVG
              </a>
            </div>
          </>
        ) : (
          <div className="flex aspect-square flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-border bg-background/60 p-6">
            <QrCode className="size-10 text-muted-foreground" aria-hidden="true" />
            <p className="text-sm text-muted-foreground">
              Click to reveal the direct invite link and scannable QR code.
            </p>
          </div>
        )}
      </figure>
    </section>
  );
}

"use client";

import { Check, Copy, ExternalLink, MessageCircle, Share2 } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";

export function ShareStrip({
  url,
  title,
  label = "Share with riders",
}: {
  url: string;
  title: string;
  label?: string;
}) {
  const [copied, setCopied] = useState(false);

  const whatsappHref = `https://wa.me/?text=${encodeURIComponent(`${title}\n${url}`)}`;
  const redditHref = `https://www.reddit.com/submit?url=${encodeURIComponent(url)}&title=${encodeURIComponent(title)}`;

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div
      aria-label="Share this page"
      className="flex flex-wrap items-center gap-2 border-y border-border py-3.5"
    >
      <span className="mr-1 inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground">
        <Share2 className="size-4" aria-hidden="true" />
        <span>{label}</span>
      </span>
      <Button asChild variant="outline" size="sm" className="min-h-9 gap-1.5">
        <a href={whatsappHref} target="_blank" rel="noopener noreferrer">
          <MessageCircle className="size-3.5" aria-hidden="true" />
          <span>WhatsApp</span>
        </a>
      </Button>
      <Button asChild variant="outline" size="sm" className="min-h-9 gap-1.5">
        <a href={redditHref} target="_blank" rel="noopener noreferrer">
          <ExternalLink className="size-3.5" aria-hidden="true" />
          <span>Reddit</span>
        </a>
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="min-h-9 gap-1.5"
        onClick={handleCopy}
      >
        {copied ? (
          <>
            <Check className="size-3.5 text-emerald-500" aria-hidden="true" />
            <span>Link copied</span>
          </>
        ) : (
          <>
            <Copy className="size-3.5" aria-hidden="true" />
            <span>Copy link</span>
          </>
        )}
      </Button>
    </div>
  );
}

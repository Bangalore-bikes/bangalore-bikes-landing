"use client";

import { useRef, useState } from "react";
import { ChevronDown, Import } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  parseWhatsAppExport,
  WHATSAPP_EXPORT_LIMIT,
} from "@/lib/whatsapp-export";

const PAGE_SIZE = 20;

export function WhatsAppImport({
  remaining,
  onImport,
}: {
  remaining: number;
  onImport: (text: string) => void;
}) {
  const [messages, setMessages] = useState<string[]>([]);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [page, setPage] = useState(0);
  const [review, setReview] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const fileRequest = useRef(0);

  async function load(file?: File) {
    const request = ++fileRequest.current;
    setMessages([]);
    setSelected(new Set());
    setPage(0);
    setReview(null);
    setError("");
    setLoading(Boolean(file));
    if (!file) return;
    try {
      if (!file.name.toLowerCase().endsWith(".txt"))
        throw new Error(
          "Choose the .txt export. If WhatsApp gave you a ZIP, extract the text file first.",
        );
      if (file.size > WHATSAPP_EXPORT_LIMIT)
        throw new Error(
          "This export is too large. Use a text export under 2 MB.",
        );
      const parsed = parseWhatsAppExport(await file.text());
      if (request !== fileRequest.current) return;
      setMessages(parsed);
      setPage(Math.max(0, Math.ceil(parsed.length / PAGE_SIZE) - 1));
      if (!parsed.length)
        setError(
          "No messages found. Use WhatsApp’s Export chat option and choose Without media.",
        );
    } catch (cause) {
      if (request === fileRequest.current)
        setError(
          cause instanceof Error
            ? cause.message
            : "The file could not be read.",
        );
    } finally {
      if (request === fileRequest.current) setLoading(false);
    }
  }

  function toggle(index: number) {
    setSelected((previous) => {
      const updated = new Set(previous);
      if (updated.has(index)) updated.delete(index);
      else updated.add(index);
      return updated;
    });
  }

  function reviewSelection() {
    const parts = [...selected]
      .sort((a, b) => a - b)
      .map((index) => messages[index]);
    if (
      parts.reduce((length, part) => length + part.length, 0) +
        2 * Math.max(0, parts.length - 1) >
      remaining
    ) {
      setError(
        "This selection exceeds the space left in your draft. Select fewer messages.",
      );
      return;
    }
    setError("");
    setReview(parts.join("\n\n"));
  }

  const pageCount = Math.ceil(messages.length / PAGE_SIZE);
  return (
    <details className="group/import rounded-xl border border-border bg-secondary/40">
      <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2 rounded-xl px-4 py-3 font-medium focus-visible:outline-2 focus-visible:outline-ring">
        <Import aria-hidden="true" className="size-4" /> Import from WhatsApp
        <ChevronDown
          aria-hidden="true"
          className="ml-auto size-4 text-muted-foreground group-open/import:rotate-180"
        />
      </summary>
      <div className="space-y-4 border-t border-border p-4">
        <p className="text-sm leading-relaxed text-muted-foreground">
          Export an announcement or subgroup chat as text without media. Choose
          the messages you have permission to share. The file stays in this
          browser.
        </p>
        <div className="space-y-2">
          <Label htmlFor="whatsapp-export">WhatsApp text export</Label>
          <Input
            id="whatsapp-export"
            type="file"
            accept=".txt,text/plain"
            className="min-h-11"
            onChange={(event) => void load(event.target.files?.[0])}
          />
        </div>
        {loading && <p role="status">Reading export…</p>}
        {review === null && messages.length > 0 && (
          <>
            <p className="text-sm" role="status">
              {messages.length} messages found · {selected.size} selected
            </p>
            <div
              className="max-h-72 overflow-auto rounded-lg border border-border bg-background"
              role="group"
              aria-label="Messages from the export"
            >
              {messages
                .slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE)
                .map((message, offset) => {
                  const index = page * PAGE_SIZE + offset;
                  return (
                    <label
                      key={index}
                      className="flex min-h-11 cursor-pointer items-start gap-3 border-b border-border px-3 py-3 last:border-b-0"
                    >
                      <input
                        type="checkbox"
                        className="mt-1 size-4 shrink-0 rounded-sm accent-dixie focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dixie/40"
                        checked={selected.has(index)}
                        onChange={() => toggle(index)}
                      />
                      <span className="min-w-0 whitespace-pre-wrap break-words text-sm">
                        {message}
                      </span>
                    </label>
                  );
                })}
            </div>
            {pageCount > 1 && (
              <div className="flex flex-wrap items-center gap-2 text-sm">
                <Button
                  type="button"
                  variant="outline"
                  className="min-h-11"
                  disabled={page === 0}
                  onClick={() => setPage(page - 1)}
                >
                  Earlier
                </Button>
                <span>
                  Page {page + 1} of {pageCount}
                </span>
                <Button
                  type="button"
                  variant="outline"
                  className="min-h-11"
                  disabled={page === pageCount - 1}
                  onClick={() => setPage(page + 1)}
                >
                  Later
                </Button>
              </div>
            )}
            <Button
              type="button"
              className="min-h-11"
              disabled={!selected.size}
              onClick={reviewSelection}
            >
              Review selection
            </Button>
          </>
        )}
        {review !== null && (
          <div className="space-y-3">
            <Label htmlFor="whatsapp-review">Review imported text</Label>
            <p className="text-sm text-muted-foreground">
              Sender headers are removed. Remove any phone numbers, names, or
              private links that appear inside the messages. Adding text sends
              only the edited excerpt to the site’s Markdown preview.
            </p>
            <Textarea
              id="whatsapp-review"
              value={review}
              onChange={(event) => setReview(event.target.value)}
              rows={6}
            />
            {review.length > remaining && (
              <p className="text-sm text-destructive">
                Shorten this excerpt to fit your draft.
              </p>
            )}
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="outline"
                className="min-h-11"
                onClick={() => setReview(null)}
              >
                Back to selection
              </Button>
              <Button
                type="button"
                className="min-h-11"
                disabled={!review.trim() || review.length > remaining}
                onClick={() => {
                  onImport(review.trim());
                  setReview(null);
                  setSelected(new Set());
                }}
              >
                Add reviewed text to draft
              </Button>
            </div>
          </div>
        )}
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
      </div>
    </details>
  );
}

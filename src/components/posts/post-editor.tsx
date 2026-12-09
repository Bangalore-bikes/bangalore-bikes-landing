"use client";

import { Eye, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";

import { ImagePicker, type PickedImage } from "@/components/media/image-picker";
import { POST_TOPICS, tagLabel } from "@/lib/posts/format";
import { RichEditor } from "@/components/posts/rich-editor";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { WhatsAppImport } from "./whatsapp-import";

export type EditablePost = {
  id: string;
  slug: string;
  title: string;
  summary: string;
  bodyMd: string;
  tags: string[];
  coverImageUrl: string | null;
  version: number;
  status: string;
};

type ApiBody = {
  message?: string;
  issues?: string[];
  post?: EditablePost;
  coverWarning?: string | null;
};

type Mode = "rich" | "markdown";

const BODY_LIMIT = 60_000;

/**
 * Directives and tables do not survive a round-trip through the rich editor, so
 * a post that uses them opens in Markdown mode instead of being silently
 * rewritten. Everything else gets the WYSIWYG editor.
 */
const ADVANCED_MARKDOWN = /(^|\n):::|(^|\n)\|[^\n]*\|[^\n]*(\n|$)/;

function messageOf(data: ApiBody, fallback: string): string {
  if (data.issues?.length) return data.issues.join(". ");
  return data.message ?? fallback;
}

function safeHttpsImageUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" ? parsed.href : null;
  } catch {
    return null;
  }
}

function parseTags(raw: string): string[] {
  return raw
    .split(",")
    .map((tag) => tag.trim().toLowerCase())
    .filter(Boolean)
    .slice(0, 5);
}

export function PostEditor({ post }: { post?: EditablePost }) {
  const router = useRouter();
  const [postId, setPostId] = useState(post?.id ?? "");
  const [version, setVersion] = useState(post?.version ?? 0);
  const [slug, setSlug] = useState(post?.slug ?? "");
  const [title, setTitle] = useState(post?.title ?? "");
  const [summary, setSummary] = useState(post?.summary ?? "");
  const [bodyMd, setBodyMd] = useState(post?.bodyMd ?? "");
  const [tagText, setTagText] = useState((post?.tags ?? []).join(", "));
  const [coverImageUrl, setCoverImageUrl] = useState(post?.coverImageUrl ?? "");
  const [coverPreviewError, setCoverPreviewError] = useState("");
  const [coverPickerOpen, setCoverPickerOpen] = useState(false);
  const [mode, setMode] = useState<Mode>(() =>
    ADVANCED_MARKDOWN.test(post?.bodyMd ?? "") ? "markdown" : "rich",
  );

  const [html, setHtml] = useState("");
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [coverWarning, setCoverWarning] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [awaitingImportSave, setAwaitingImportSave] = useState(false);
  const importRevision = useRef(0);

  const saveRef = useRef<(autosave?: boolean) => Promise<EditablePost | null>>(
    async () => null,
  );

  const payload = useCallback(() => {
    const tags = parseTags(tagText);
    return {
      title: title.trim(),
      summary: summary.trim(),
      bodyMd,
      tags,
      ...(coverImageUrl.trim() ? { coverImageUrl: coverImageUrl.trim() } : {}),
    };
  }, [title, summary, bodyMd, tagText, coverImageUrl]);

  const save = useCallback(
    async (autosave = false): Promise<EditablePost | null> => {
      if (autosave && (!postId || !dirty || awaitingImportSave)) return null;
      const savedImportRevision = importRevision.current;
      setBusy(!autosave);
      if (!autosave) setError("");
      setStatus(autosave ? "Saving…" : "Saving…");
      try {
        const response = await fetch(
          postId ? `/api/posts/${postId}` : "/api/posts",
          {
            method: postId ? "PUT" : "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(
              postId ? { ...payload(), expectedVersion: version } : payload(),
            ),
          },
        );
        const data = (await response.json().catch(() => ({}))) as ApiBody;
        if (!response.ok || !data.post) {
          setStatus("");
          setError(messageOf(data, "The draft could not be saved"));
          return null;
        }
        setPostId(data.post.id);
        setVersion(data.post.version);
        setSlug(data.post.slug);
        // The server may have replaced a share link with the direct image URL.
        setCoverImageUrl(data.post.coverImageUrl ?? "");
        setCoverWarning(data.coverWarning ?? "");
        if (importRevision.current === savedImportRevision) {
          setDirty(false);
          setAwaitingImportSave(false);
          setStatus(
            `Saved ${new Intl.DateTimeFormat("en-IN", {
              hour: "2-digit",
              minute: "2-digit",
              timeZone: "Asia/Kolkata",
            }).format(new Date())}`,
          );
        }
        return data.post;
      } catch {
        setStatus("");
        setError("The network dropped the save. Your text is still here.");
        return null;
      } finally {
        setBusy(false);
      }
    },
    [awaitingImportSave, dirty, payload, postId, version],
  );

  saveRef.current = save;

  useEffect(() => {
    const timer = setInterval(() => {
      void saveRef.current(true);
    }, 20_000);
    return () => clearInterval(timer);
  }, []);

  const openPreview = useCallback(async () => {
    setPreviewOpen(true);
    if (!bodyMd.trim()) {
      setHtml("");
      return;
    }
    setPreviewLoading(true);
    try {
      const response = await fetch("/api/posts/preview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bodyMd }),
      });
      const data = (response.ok ? await response.json().catch(() => null) : null) as
        | { html?: string }
        | null;
      if (data?.html) setHtml(data.html);
    } catch {
      // Keep last rendered preview if offline
    } finally {
      setPreviewLoading(false);
    }
  }, [bodyMd]);

  async function submit() {
    setError("");
    const saved = await save();
    if (!saved) return;
    setBusy(true);
    try {
      const response = await fetch(`/api/posts/${saved.id}/submit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ expectedVersion: saved.version, publish: true }),
      });
      const data = (await response.json().catch(() => ({}))) as ApiBody;
      if (!response.ok || !data.post) {
        setError(messageOf(data, "The post could not be submitted"));
        return;
      }
      router.push(
        data.post.status === "published"
          ? `/posts/${data.post.slug}`
          : "/drafts",
      );
      router.refresh();
    } catch {
      setError("The network dropped the submission. Try again.");
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!postId) return;
    setDeleting(true);
    setError("");
    try {
      const response = await fetch(`/api/posts/${postId}`, { method: "DELETE" });
      if (!response.ok) {
        const data = (await response.json().catch(() => ({}))) as ApiBody;
        setError(messageOf(data, "The post could not be deleted"));
        return;
      }
      setConfirmDelete(false);
      router.push("/drafts");
      router.refresh();
    } catch {
      setError("The network dropped the delete request. Try again.");
    } finally {
      setDeleting(false);
    }
  }

  function updateBody(next: string) {
    setBodyMd(next);
    setDirty(true);
  }

  function useCover(image: PickedImage) {
    setCoverImageUrl(image.url);
    setCoverPreviewError("");
    setDirty(true);
  }

  const words = bodyMd.trim() ? bodyMd.trim().split(/\s+/).length : 0;
  const overLimit = bodyMd.length > BODY_LIMIT;
  const coverPreviewUrl = safeHttpsImageUrl(coverImageUrl);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3 border-b pb-5">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">
            {postId ? "Edit post" : "New post"}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground" aria-live="polite">
            {status ||
              (dirty
                ? "Unsaved changes"
                : mode === "rich"
                  ? "Rich text — formatting, photos and links are saved as Markdown"
                  : "Markdown mode — callouts, tables and raw syntax")}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="ghost" className="h-11">
            <Link href="/drafts">Your posts</Link>
          </Button>
          {postId && (
            <Button
              type="button"
              variant="ghost"
              className="h-11 text-destructive hover:text-destructive"
              disabled={busy || deleting}
              onClick={() => setConfirmDelete(true)}
            >
              <Trash2 className="size-4" aria-hidden="true" />
              Delete
            </Button>
          )}
          <Button
            type="button"
            variant="outline"
            className="h-11 gap-2"
            onClick={() => void openPreview()}
          >
            <Eye className="size-4" aria-hidden="true" />
            Preview
          </Button>
          <Button
            type="button"
            variant="outline"
            className="h-11"
            disabled={busy}
            onClick={() => void save()}
          >
            Save draft
          </Button>
          <Button
            type="button"
            className="h-11"
            disabled={busy || overLimit}
            onClick={() => void submit()}
          >
            {post?.status === "published" ? "Save & publish" : "Submit for review"}
          </Button>
        </div>
      </div>

      {error && (
        <p
          role="alert"
          className="rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm"
        >
          {error}
        </p>
      )}

      {coverWarning && (
        <p
          role="status"
          className="rounded-md border border-amber-500/40 bg-amber-500/10 p-3 text-sm"
        >
          Cover image: {coverWarning} We kept your link, but it may not show as
          a cover. Paste a direct image link (ending in .jpg, .png or .webp) to
          fix it.
        </p>
      )}

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_19rem]">
        <div className="space-y-5">
          <div className="space-y-2">
            <div className="flex items-baseline justify-between">
              <Label htmlFor="title">Title</Label>
              <span className="text-xs text-muted-foreground">
                {title.trim().length}/120
              </span>
            </div>
            <Input
              id="title"
              className="h-12 text-lg"
              value={title}
              maxLength={120}
              required
              onChange={(event) => {
                setTitle(event.target.value);
                setDirty(true);
              }}
              placeholder="Nandi Hills before sunrise"
            />
          </div>

          <div className="space-y-2">
            <div className="flex items-baseline justify-between">
              <Label htmlFor="summary">Summary</Label>
              <span className="text-xs text-muted-foreground">
                {summary.trim().length} characters, 40 minimum
              </span>
            </div>
            <Textarea
              id="summary"
              value={summary}
              rows={3}
              maxLength={2000}
              onChange={(event) => {
                setSummary(event.target.value);
                setDirty(true);
              }}
              placeholder="Two sentences that answer what this is and who it is for. This becomes the TL;DR and the search description."
            />
          </div>

          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Label htmlFor="body">Body</Label>
              <div className="flex items-center gap-2">
                <span
                  className={`text-xs ${overLimit ? "font-medium text-destructive" : "text-muted-foreground"}`}
                >
                  {bodyMd.length.toLocaleString("en-IN")}/
                  {BODY_LIMIT.toLocaleString("en-IN")} · {words} words
                </span>
                <div
                  role="group"
                  aria-label="Editor mode"
                  className="flex items-center rounded-lg border p-0.5"
                >
                  {(["rich", "markdown"] as const).map((option) => (
                    <button
                      key={option}
                      type="button"
                      aria-pressed={mode === option}
                      onClick={() => setMode(option)}
                      className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                        mode === option
                          ? "bg-primary text-primary-foreground dark:bg-dixie dark:text-black"
                          : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      {option === "rich" ? "Rich text" : "Markdown"}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {mode === "rich" ? (
              <RichEditor
                value={bodyMd}
                onChange={updateBody}
                placeholder={
                  "## The start\n\nWe rolled out of Hebbal at five…"
                }
                defaultQuery="Karnataka motorcycle road"
              />
            ) : (
              <>
                <Textarea
                  id="body"
                  value={bodyMd}
                  rows={22}
                  className="font-mono text-sm leading-6"
                  onChange={(event) => updateBody(event.target.value)}
                  placeholder={
                    "## The start\n\nWe rolled out of Hebbal at five.\n\n:::callout{type=tip}\nCarry a light.\n:::"
                  }
                />
                <p className="text-xs text-muted-foreground">
                  Raw Markdown. Use this for <code>:::callout</code>, <code>:::gallery</code>,{" "}
                  <code>:::faq</code> and tables.
                </p>
              </>
            )}
          </div>
        </div>

        <aside className="space-y-5 xl:sticky xl:top-24 xl:self-start">
          <div className="space-y-3 rounded-xl border bg-card p-4">
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium">Cover image</p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-8"
                onClick={() => setCoverPickerOpen(true)}
              >
                Search photos
              </Button>
            </div>
            <div className="aspect-[16/9] w-full overflow-hidden rounded-lg border bg-muted">
              {coverImageUrl.trim() ? (
                !coverPreviewUrl || coverPreviewError === coverPreviewUrl ? (
                  <p className="flex h-full items-center justify-center px-4 text-center text-xs text-muted-foreground">
                    Preview unavailable. Save the draft and we will try to resolve
                    this link to a direct image.
                  </p>
                ) : (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    key={coverPreviewUrl}
                    src={coverPreviewUrl}
                    alt=""
                    width={640}
                    height={360}
                    className="size-full object-cover"
                    onError={() => setCoverPreviewError(coverPreviewUrl)}
                  />
                )
              ) : (
                <p className="flex h-full items-center justify-center px-4 text-center text-xs text-muted-foreground">
                  No cover yet. A photo of the road does more than a stock gradient.
                </p>
              )}
            </div>
            <Input
              id="cover"
              aria-label="Cover image URL"
              className="h-10 text-xs"
              value={coverImageUrl}
              onChange={(event) => {
                setCoverImageUrl(event.target.value);
                setCoverPreviewError("");
                setDirty(true);
              }}
              placeholder="https://…"
            />
            <p className="text-[11px] text-muted-foreground">
              Paste any public image or share link — Pinterest pages are converted to
              the direct image on save.
            </p>
          </div>

          <div className="space-y-3 rounded-xl border bg-card p-4">
            <Label htmlFor="tags">Topics &amp; tags</Label>
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Quick topic tags">
              {POST_TOPICS.map((topic) => {
                const current = parseTags(tagText);
                const selected = current.includes(topic);
                return (
                  <button
                    key={topic}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => {
                      const next = selected
                        ? current.filter((item) => item !== topic)
                        : current.length < 5
                          ? [...current, topic]
                          : current;
                      setTagText(next.join(", "));
                      setDirty(true);
                    }}
                    className={`rounded-full border px-2.5 py-0.5 text-xs transition-colors ${
                      selected
                        ? "border-dixie bg-dixie/15 font-medium text-foreground"
                        : "border-border text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {tagLabel(topic)}
                  </button>
                );
              })}
            </div>
            <Input
              id="tags"
              className="h-10"
              value={tagText}
              onChange={(event) => {
                setTagText(event.target.value);
                setDirty(true);
              }}
              placeholder="ride-report, nandi-hills"
            />
            <p className="text-[11px] text-muted-foreground">
              Pick topics above or type comma-separated tags (up to five).
            </p>
          </div>

          {(!post || post.status === "draft") && (
            <WhatsAppImport
              remaining={Math.max(
                0,
                BODY_LIMIT -
                  bodyMd.trimEnd().length -
                  (bodyMd.trimEnd() ? 2 : 0),
              )}
              onImport={(text) => {
                importRevision.current += 1;
                setBodyMd((body) =>
                  [body.trimEnd(), text].filter(Boolean).join("\n\n"),
                );
                setStatus("");
                setAwaitingImportSave(true);
                setDirty(true);
              }}
            />
          )}

          {slug && (
            <p className="text-xs text-muted-foreground">URL: /posts/{slug}</p>
          )}
        </aside>
      </div>

      <ImagePicker
        open={coverPickerOpen}
        onOpenChange={setCoverPickerOpen}
        onSelect={useCover}
        title="Choose a cover photo"
        description="Public-domain photographs, used by link. Nothing is uploaded — we store the image address."
        defaultQuery="Karnataka motorcycle road"
      />

      <Dialog open={previewOpen} onOpenChange={setPreviewOpen}>
        <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle>Post preview</DialogTitle>
            <DialogDescription>
              Rendered with the exact publishing formatter.
            </DialogDescription>
          </DialogHeader>
          <article className="space-y-5 border-t border-border pt-4">
            {title.trim() && (
              <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">
                {title.trim()}
              </h2>
            )}
            {summary.trim() && (
              <p className="leading-relaxed text-muted-foreground">{summary.trim()}</p>
            )}
            {coverPreviewUrl && coverPreviewError !== coverPreviewUrl && (
              <div className="aspect-[16/9] w-full overflow-hidden rounded-lg border bg-muted">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={coverPreviewUrl}
                  alt=""
                  className="size-full object-cover"
                />
              </div>
            )}
            {previewLoading ? (
              <p className="text-sm text-muted-foreground">Rendering preview…</p>
            ) : html ? (
              <div
                className="post-body"
                dangerouslySetInnerHTML={{ __html: html }}
              />
            ) : (
              <p className="text-sm text-muted-foreground">
                Start writing in the editor to preview your post here.
              </p>
            )}
          </article>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setPreviewOpen(false)}>
              Back to editor
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Delete this post?</DialogTitle>
            <DialogDescription>
              This removes the post and its comments permanently. There is no undo from the
              website.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmDelete(false)} disabled={deleting}>
              Keep post
            </Button>
            <Button variant="destructive" onClick={() => void remove()} disabled={deleting}>
              {deleting ? "Deleting…" : "Delete post"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

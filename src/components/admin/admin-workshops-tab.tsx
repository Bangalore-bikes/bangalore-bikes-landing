"use client";

import { Pencil, Plus, Trash2 } from "lucide-react";
import { useCallback, useEffect, useState, type FormEvent } from "react";

import { ImageUrlField } from "@/components/media/image-url-field";
import { ModerationWorkshops } from "@/components/posts/moderation-workshops";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type { BengaluruArea } from "@/data/workshops";
import type { ManagedWorkshopRecord } from "@/lib/workshops/directory";
import type { SubmittedWorkshopRow } from "@/lib/workshops/submissions";

type WorkshopForm = {
  slug: string;
  name: string;
  area: BengaluruArea;
  specialitiesText: string;
  attribution: string;
  summary: string;
  disclaimer: string;
  mapUrl: string;
  imageUrl: string;
  sourceUrl: string;
  sourceLabel: string;
  published: boolean;
  sortOrder: string;
};

const AREAS: BengaluruArea[] = [
  "South / JP Nagar & Jayanagar",
  "South-East / HSR & Koramangala",
  "East / Whitefield",
];

const EMPTY_FORM: WorkshopForm = {
  slug: "",
  name: "",
  area: AREAS[0],
  specialitiesText: "Periodic Maintenance, Diagnostics",
  attribution: "Curated community workshop",
  summary: "",
  disclaimer:
    "Confirm current hours, supported motorcycle models, and estimates directly before visiting.",
  mapUrl: "",
  imageUrl: "",
  sourceUrl: "https://www.reddit.com/r/bangalorebikes/",
  sourceLabel: "r/BangaloreBikes community",
  published: true,
  sortOrder: "50",
};

function toForm(w: ManagedWorkshopRecord): WorkshopForm {
  return {
    slug: w.slug,
    name: w.name,
    area: w.area,
    specialitiesText: w.specialities.join(", "),
    attribution: w.attribution,
    summary: w.summary,
    disclaimer: w.disclaimer,
    mapUrl: w.mapUrl ?? "",
    imageUrl: w.imageUrl ?? "",
    sourceUrl: w.sourceUrl ?? "",
    sourceLabel: w.sourceLabel ?? "",
    published: w.published,
    sortOrder: String(w.sortOrder),
  };
}

export function AdminWorkshopsTab({
  initialPending,
  onMutated,
}: {
  initialPending: SubmittedWorkshopRow[];
  onMutated?: () => void;
}) {
  const [workshops, setWorkshops] = useState<ManagedWorkshopRecord[]>([]);
  const [pending, setPending] = useState<SubmittedWorkshopRow[]>(initialPending);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<WorkshopForm | null>(null);
  const [isNew, setIsNew] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ kind: "error" | "ok"; text: string } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch("/api/admin/workshops", { cache: "no-store" });
      const data = await response.json().catch(() => ({}));
      if (response.ok) {
        setWorkshops(data.workshops ?? []);
        if (Array.isArray(data.pending)) setPending(data.pending);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!editing) return;
    setBusy(true);
    setNote(null);
    try {
      const specialities = editing.specialitiesText
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      const response = await fetch("/api/admin/workshops", {
        method: isNew ? "POST" : "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          slug: editing.slug.trim() || undefined,
          name: editing.name,
          area: editing.area,
          specialities,
          attribution: editing.attribution,
          summary: editing.summary,
          disclaimer: editing.disclaimer,
          mapUrl: editing.mapUrl.trim(),
          imageUrl: editing.imageUrl.trim(),
          sourceUrl: editing.sourceUrl.trim(),
          sourceLabel: editing.sourceLabel.trim(),
          published: editing.published,
          sortOrder: Number(editing.sortOrder) || 50,
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setNote({ kind: "error", text: data.message ?? "Could not save workshop." });
        return;
      }
      setNote({ kind: "ok", text: `Saved ${data.workshop?.name ?? editing.name}.` });
      setEditing(null);
      await load();
      onMutated?.();
    } finally {
      setBusy(false);
    }
  }

  async function remove(slug: string, name: string) {
    setBusy(true);
    setNote(null);
    try {
      const response = await fetch(
        `/api/admin/workshops?slug=${encodeURIComponent(slug)}`,
        { method: "DELETE" },
      );
      if (response.ok) {
        setNote({ kind: "ok", text: `Removed ${name}.` });
        await load();
        onMutated?.();
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-8">
      {pending.length > 0 && (
        <section className="space-y-3">
          <h3 className="text-lg font-semibold">
            Pending rider suggestions ({pending.length})
          </h3>
          <ModerationWorkshops items={pending} />
        </section>
      )}

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h3 className="text-lg font-semibold">Managed workshop directory</h3>
          <p className="text-sm text-muted-foreground">
            Stored in Turso and merged with rider-approved workshop suggestions on{" "}
            <code>/maintenance/garages</code>.
          </p>
        </div>
        <Button
          type="button"
          className="h-9 gap-1.5"
          onClick={() => {
            setIsNew(true);
            setEditing({ ...EMPTY_FORM });
            setNote(null);
          }}
        >
          <Plus className="size-4" aria-hidden="true" />
          Add workshop
        </Button>
      </div>

      {note && (
        <p
          role={note.kind === "error" ? "alert" : "status"}
          className={
            note.kind === "error"
              ? "rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm"
              : "rounded-md border border-border bg-secondary p-3 text-sm"
          }
        >
          {note.text}
        </p>
      )}

      {editing && (
        <form
          onSubmit={save}
          className="space-y-4 rounded-xl border border-border bg-card p-5"
        >
          <div className="flex items-center justify-between">
            <h4 className="font-semibold">
              {isNew ? "New workshop" : `Editing ${editing.name}`}
            </h4>
            <Button type="button" variant="ghost" size="sm" onClick={() => setEditing(null)}>
              Cancel
            </Button>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="ws-name">Workshop name</Label>
              <Input
                id="ws-name"
                required
                value={editing.name}
                onChange={(e) =>
                  setEditing((p) => (p ? { ...p, name: e.target.value } : null))
                }
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="ws-slug">Slug</Label>
              <Input
                id="ws-slug"
                disabled={!isNew}
                value={editing.slug}
                onChange={(e) =>
                  setEditing((p) => (p ? { ...p, slug: e.target.value } : null))
                }
                placeholder="auto-generated-from-name"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="ws-area">Bengaluru area</Label>
              <Select
                value={editing.area}
                onValueChange={(value) =>
                  setEditing((p) => (p ? { ...p, area: value as BengaluruArea } : null))
                }
              >
                <SelectTrigger id="ws-area">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {AREAS.map((area) => (
                    <SelectItem key={area} value={area}>
                      {area}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="ws-specs">Specialities (comma separated)</Label>
              <Input
                id="ws-specs"
                required
                value={editing.specialitiesText}
                onChange={(e) =>
                  setEditing((p) => (p ? { ...p, specialitiesText: e.target.value } : null))
                }
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="ws-order">Sort order</Label>
              <Input
                id="ws-order"
                type="number"
                value={editing.sortOrder}
                onChange={(e) =>
                  setEditing((p) => (p ? { ...p, sortOrder: e.target.value } : null))
                }
              />
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="ws-map">Google Maps URL (optional)</Label>
              <Input
                id="ws-map"
                type="url"
                value={editing.mapUrl}
                onChange={(e) =>
                  setEditing((p) => (p ? { ...p, mapUrl: e.target.value } : null))
                }
                placeholder="https://maps.app.goo.gl/..."
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="ws-attr">Attribution</Label>
              <Input
                id="ws-attr"
                required
                value={editing.attribution}
                onChange={(e) =>
                  setEditing((p) => (p ? { ...p, attribution: e.target.value } : null))
                }
              />
            </div>
          </div>

          <ImageUrlField
            id="ws-image"
            label="Workshop photo URL (optional)"
            value={editing.imageUrl}
            onChange={(url) =>
              setEditing((p) => (p ? { ...p, imageUrl: url } : null))
            }
            placeholder="https://..."
            pickerTitle="Choose a workshop photo"
            defaultQuery="motorcycle repair workshop"
            previewAspect="16/9"
          />

          <div className="space-y-1.5">
            <Label htmlFor="ws-summary">Summary</Label>
            <Textarea
              id="ws-summary"
              required
              rows={3}
              value={editing.summary}
              onChange={(e) =>
                setEditing((p) => (p ? { ...p, summary: e.target.value } : null))
              }
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="ws-disclaimer">Verification note</Label>
            <Input
              id="ws-disclaimer"
              required
              value={editing.disclaimer}
              onChange={(e) =>
                setEditing((p) => (p ? { ...p, disclaimer: e.target.value } : null))
              }
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4">
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={editing.published}
                onChange={(e) =>
                  setEditing((p) => (p ? { ...p, published: e.target.checked } : null))
                }
                className="size-4 accent-dixie"
              />
              Visible on public garages directory
            </label>

            <Button type="submit" disabled={busy}>
              {busy ? "Saving…" : "Save workshop"}
            </Button>
          </div>
        </form>
      )}

      {loading ? (
        <p className="text-sm text-muted-foreground">Loading workshops…</p>
      ) : (
        <ul className="divide-y divide-border rounded-xl border border-border bg-card">
          {workshops.map((w) => (
            <li
              key={w.slug}
              className="flex flex-wrap items-center justify-between gap-4 p-4"
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-medium">{w.name}</span>
                  <Badge variant={w.published ? "default" : "secondary"}>
                    {w.published ? "Public" : "Hidden"}
                  </Badge>
                  <span className="text-xs text-muted-foreground">{w.area}</span>
                </div>
                <p className="text-xs text-muted-foreground">
                  {w.specialities.join(" · ")}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setIsNew(false);
                    setEditing(toForm(w));
                    setNote(null);
                  }}
                >
                  <Pencil className="mr-1 size-3.5" aria-hidden="true" />
                  Edit
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className="text-destructive hover:text-destructive"
                  disabled={busy}
                  onClick={() => void remove(w.slug, w.name)}
                  aria-label={`Delete ${w.name}`}
                >
                  <Trash2 className="size-4" aria-hidden="true" />
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

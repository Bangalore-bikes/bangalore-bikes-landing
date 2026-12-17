"use client";

import { ExternalLink, MapPin, Pencil, Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent } from "react";

import { ImageUrlField } from "@/components/media/image-url-field";
import { Badge } from "@/components/ui/badge";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type { DestinationRecord } from "@/lib/destinations/repository";

type FilterKind = "all" | "published" | "pin";

type DraftForm = {
  id: string;
  name: string;
  kind: string;
  address: string;
  latitude: string;
  longitude: string;
  distanceKm: string;
  category: string;
  tagsText: string;
  archivePath: string;
  imageUrl: string;
  description: string;
  published: boolean;
};

const EMPTY_FORM: DraftForm = {
  id: "",
  name: "",
  kind: "Hill",
  address: "",
  latitude: "13.3702",
  longitude: "77.6835",
  distanceKm: "60",
  category: "",
  tagsText: "",
  archivePath: "",
  imageUrl: "",
  description: "",
  published: true,
};

function toSlugId(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

function toDraftForm(place: DestinationRecord): DraftForm {
  return {
    id: place.id,
    name: place.name,
    kind: place.kind,
    address: place.address,
    latitude: String(place.latitude),
    longitude: String(place.longitude),
    distanceKm: String(place.distanceKm),
    category: place.category ?? "",
    tagsText: place.tags.join(", "),
    archivePath: place.archivePath ?? "",
    imageUrl: place.imageUrl ?? "",
    description: place.description ?? "",
    published: place.published,
  };
}

export function AdminDestinationsTab({ onMutated }: { onMutated?: () => void }) {
  const [places, setPlaces] = useState<DestinationRecord[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [query, setQuery] = useState("");
  const [submittedQuery, setSubmittedQuery] = useState("");
  const [filter, setFilter] = useState<FilterKind>("all");
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<DraftForm | null>(null);
  const [isNew, setIsNew] = useState(false);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<DestinationRecord | null>(null);
  const [note, setNote] = useState<{ kind: "error" | "ok"; text: string } | null>(null);

  const load = useCallback(async (q: string, f: FilterKind, p: number) => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        q,
        filter: f,
        page: String(p),
      });
      const response = await fetch(`/api/admin/destinations?${params.toString()}`, {
        cache: "no-store",
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setNote({ kind: "error", text: data.message ?? "Could not load destinations." });
        return;
      }
      setPlaces(data.places ?? []);
      setTotal(Number(data.total ?? 0));
      setPageSize(Number(data.pageSize ?? 25));
    } catch {
      setNote({ kind: "error", text: "Could not reach destinations API." });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load(submittedQuery, filter, page);
  }, [submittedQuery, filter, page, load]);

  function onSearchSubmit(event: FormEvent) {
    event.preventDefault();
    setPage(1);
    setSubmittedQuery(query.trim());
  }

  async function saveForm(event: FormEvent) {
    event.preventDefault();
    if (!editing) return;
    setSaving(true);
    setNote(null);
    try {
      const tags = editing.tagsText
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean);
      const response = await fetch("/api/admin/destinations", {
        method: isNew ? "POST" : "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: editing.id.trim() || toSlugId(editing.name),
          name: editing.name,
          kind: editing.kind,
          address: editing.address,
          latitude: Number(editing.latitude),
          longitude: Number(editing.longitude),
          distanceKm: Number(editing.distanceKm),
          category: editing.category.trim() || null,
          tags,
          archivePath: editing.archivePath.trim() || null,
          imageUrl: editing.imageUrl.trim() || null,
          description: editing.description.trim() || null,
          published: editing.published,
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setNote({ kind: "error", text: data.message ?? "Could not save destination." });
        return;
      }
      setNote({
        kind: "ok",
        text: `Saved ${data.place?.name ?? editing.name}${editing.published ? " (published at /destinations/" + (data.place?.id ?? editing.id) + ")" : ""}.`,
      });
      setEditing(null);
      await load(submittedQuery, filter, page);
      onMutated?.();
    } catch {
      setNote({ kind: "error", text: "Network error while saving destination." });
    } finally {
      setSaving(false);
    }
  }

  async function removePlace(place: DestinationRecord) {
    setSaving(true);
    setNote(null);
    try {
      const response = await fetch(
        `/api/admin/destinations?id=${encodeURIComponent(place.id)}`,
        { method: "DELETE" },
      );
      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        setNote({ kind: "error", text: data.message ?? "Could not delete destination." });
        return;
      }
      setConfirmDelete(null);
      setNote({ kind: "ok", text: `Deleted ${place.name}.` });
      await load(submittedQuery, filter, page);
      onMutated?.();
    } finally {
      setSaving(false);
    }
  }

  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <form onSubmit={onSearchSubmit} className="flex flex-wrap items-end gap-3">
          <div className="space-y-1.5">
            <Label htmlFor="admin-dest-q">Search destinations</Label>
            <Input
              id="admin-dest-q"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Name, address, terrain…"
              className="w-64"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="admin-dest-filter">Status</Label>
            <Select
              value={filter}
              onValueChange={(value) => {
                setFilter(value as FilterKind);
                setPage(1);
              }}
            >
              <SelectTrigger id="admin-dest-filter" className="w-48">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All places</SelectItem>
                <SelectItem value="published">Published SEO pages</SelectItem>
                <SelectItem value="pin">Map pins only</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <Button type="submit" variant="outline" className="h-9">
            Filter
          </Button>
        </form>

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
          Add destination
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
          onSubmit={saveForm}
          className="space-y-4 rounded-xl border border-border bg-card p-5"
        >
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-lg font-semibold">
              {isNew ? "New destination" : `Editing ${editing.name}`}
            </h3>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setEditing(null)}
            >
              Cancel
            </Button>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="dest-name">Name</Label>
              <Input
                id="dest-name"
                required
                value={editing.name}
                onChange={(e) => {
                  const name = e.target.value;
                  setEditing((prev) =>
                    prev
                      ? {
                          ...prev,
                          name,
                          ...(isNew && !prev.id ? { id: toSlugId(name) } : {}),
                        }
                      : null,
                  );
                }}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="dest-id">Slug ID (/destinations/[id])</Label>
              <Input
                id="dest-id"
                required
                disabled={!isNew}
                value={editing.id}
                onChange={(e) =>
                  setEditing((prev) => (prev ? { ...prev, id: e.target.value } : null))
                }
                placeholder="nandi-hills"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="dest-kind">Terrain / Kind</Label>
              <Input
                id="dest-kind"
                required
                value={editing.kind}
                onChange={(e) =>
                  setEditing((prev) => (prev ? { ...prev, kind: e.target.value } : null))
                }
                placeholder="Hill, Waterfall, Reservoir, Cafe..."
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="dest-km">Distance from Bengaluru (km)</Label>
              <Input
                id="dest-km"
                type="number"
                required
                min={1}
                max={3000}
                value={editing.distanceKm}
                onChange={(e) =>
                  setEditing((prev) =>
                    prev ? { ...prev, distanceKm: e.target.value } : null,
                  )
                }
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="dest-lat">Latitude</Label>
              <Input
                id="dest-lat"
                type="number"
                step="any"
                required
                value={editing.latitude}
                onChange={(e) =>
                  setEditing((prev) =>
                    prev ? { ...prev, latitude: e.target.value } : null,
                  )
                }
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="dest-lng">Longitude</Label>
              <Input
                id="dest-lng"
                type="number"
                step="any"
                required
                value={editing.longitude}
                onChange={(e) =>
                  setEditing((prev) =>
                    prev ? { ...prev, longitude: e.target.value } : null,
                  )
                }
              />
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="dest-address">Area / Address</Label>
              <Input
                id="dest-address"
                value={editing.address}
                onChange={(e) =>
                  setEditing((prev) => (prev ? { ...prev, address: e.target.value } : null))
                }
                placeholder="Chikkaballapur, Karnataka"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="dest-tags">Tags (comma separated)</Label>
              <Input
                id="dest-tags"
                value={editing.tagsText}
                onChange={(e) =>
                  setEditing((prev) =>
                    prev ? { ...prev, tagsText: e.target.value } : null,
                  )
                }
                placeholder="breakfast, twisties, sunrise"
              />
            </div>

            <div className="sm:col-span-2">
              <ImageUrlField
                id="dest-image"
                label="Destination photo URL (optional)"
                value={editing.imageUrl}
                onChange={(next) =>
                  setEditing((prev) => (prev ? { ...prev, imageUrl: next } : null))
                }
                placeholder="https://… (or pick a CC0 public photo)"
                pickerTitle="Choose a destination photo"
                defaultQuery={editing.name || "karnataka hills motorcycle"}
                previewAspect="16/9"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="dest-desc">
              Route description (needed to make a rich public SEO page at /destinations/{editing.id || "..."})
            </Label>
            <Textarea
              id="dest-desc"
              rows={5}
              value={editing.description}
              onChange={(e) =>
                setEditing((prev) =>
                  prev ? { ...prev, description: e.target.value } : null,
                )
              }
              placeholder="Road surface, early morning traffic, best fuel stops, food halts, and parking tips..."
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4">
            <label className="flex items-center gap-2.5 text-sm">
              <input
                type="checkbox"
                checked={editing.published}
                onChange={(e) =>
                  setEditing((prev) =>
                    prev ? { ...prev, published: e.target.checked } : null,
                  )
                }
                className="size-4 accent-dixie"
              />
              Publish as indexable SEO page (/destinations/{editing.id || "..."})
            </label>

            <Button type="submit" disabled={saving}>
              {saving ? "Saving…" : isNew ? "Create destination" : "Save destination"}
            </Button>
          </div>
        </form>
      )}

      {loading ? (
        <p className="text-sm text-muted-foreground">Loading destinations…</p>
      ) : places.length === 0 ? (
        <p className="rounded-lg border border-dashed border-border p-6 text-sm text-muted-foreground">
          No destinations match that filter.
        </p>
      ) : (
        <div className="space-y-3">
          <p className="text-sm text-muted-foreground">
            Showing page {page} of {totalPages} ({total} total matches).
          </p>
          <ul className="divide-y divide-border rounded-xl border border-border bg-card">
            {places.map((place) => (
              <li
                key={place.id}
                className="flex flex-wrap items-center justify-between gap-4 p-4"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium">{place.name}</span>
                    <Badge variant={place.published ? "default" : "secondary"}>
                      {place.published ? "SEO Page" : "Map Pin"}
                    </Badge>
                    <span className="text-xs text-muted-foreground tabular-nums">
                      {place.distanceKm} km · {place.kind}
                    </span>
                  </div>
                  {place.address && (
                    <p className="truncate text-xs text-muted-foreground">
                      <MapPin className="mr-1 inline size-3" aria-hidden="true" />
                      {place.address}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {place.published && (
                    <Button asChild size="sm" variant="ghost">
                      <Link href={`/destinations/${place.id}`}>
                        View <ExternalLink className="ml-1 size-3.5" aria-hidden="true" />
                      </Link>
                    </Button>
                  )}
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setIsNew(false);
                      setEditing(toDraftForm(place));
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
                    onClick={() => setConfirmDelete(place)}
                    aria-label={`Delete ${place.name}`}
                  >
                    <Trash2 className="size-4" aria-hidden="true" />
                  </Button>
                </div>
              </li>
            ))}
          </ul>

          {totalPages > 1 && (
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                Previous
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              >
                Next
              </Button>
            </div>
          )}
        </div>
      )}

      <Dialog
        open={Boolean(confirmDelete)}
        onOpenChange={(open) => !open && setConfirmDelete(null)}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Delete “{confirmDelete?.name}”?</DialogTitle>
            <DialogDescription>
              This permanently removes the record from the destinations database.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmDelete(null)} disabled={saving}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              disabled={saving}
              onClick={() => confirmDelete && void removePlace(confirmDelete)}
            >
              {saving ? "Deleting…" : "Delete"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

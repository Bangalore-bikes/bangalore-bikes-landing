"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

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

export type PlaceListOption = {
  id: string;
  title: string;
  placeCount: number;
};

function buildUrl(query: string, list: string, kind: string): string {
  const params = new URLSearchParams();
  const q = query.trim();
  if (q) params.set("q", q);
  if (list !== "all") params.set("list", list);
  if (kind !== "all") params.set("kind", kind);
  const qs = params.toString();
  return qs ? `/destinations?${qs}` : "/destinations";
}

export function PlacesFilters({
  initialQuery,
  initialList,
  initialKind,
  lists,
  kinds,
}: {
  initialQuery: string;
  initialList: string;
  initialKind: string;
  lists: readonly PlaceListOption[];
  kinds: readonly string[];
}) {
  const router = useRouter();
  const [query, setQuery] = useState(initialQuery);
  const [list, setList] = useState(initialList);
  const [kind, setKind] = useState(initialKind);

  function apply(nextQuery: string, nextList: string, nextKind: string) {
    router.push(buildUrl(nextQuery, nextList, nextKind));
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    apply(query, list, kind);
  }

  return (
    <form
      action="/destinations"
      method="get"
      onSubmit={handleSubmit}
      className="grid gap-4 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_auto] lg:items-end"
    >
      <div className="space-y-2">
        <Label htmlFor="place-q">Search by name, address or type</Label>
        <Input
          id="place-q"
          name="q"
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          maxLength={120}
          placeholder="Try Chunchi, dam or breakfast"
          className="min-h-11"
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="place-list">List</Label>
        <input type="hidden" name="list" value={list} />
        <Select
          value={list}
          onValueChange={(next) => {
            setList(next);
            apply(query, next, kind);
          }}
        >
          <SelectTrigger id="place-list" className="min-h-11 w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All three lists</SelectItem>
            {lists.map((entry) => (
              <SelectItem key={entry.id} value={entry.id}>
                {entry.title} ({entry.placeCount})
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-2">
        <Label htmlFor="place-kind">Type</Label>
        <input type="hidden" name="kind" value={kind} />
        <Select
          value={kind}
          onValueChange={(next) => {
            setKind(next);
            apply(query, list, next);
          }}
        >
          <SelectTrigger id="place-kind" className="min-h-11 w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Every type</SelectItem>
            {kinds.map((entry) => (
              <SelectItem key={entry} value={entry}>
                {entry}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <Button
        type="submit"
        className="min-h-11 bg-dixie px-5 font-semibold text-black hover:bg-dixie/90"
      >
        Apply
      </Button>
    </form>
  );
}

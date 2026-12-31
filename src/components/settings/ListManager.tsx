"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Card, Section } from "@/components/ui/Card";
import { createListItem, updateListItem, type ListKind } from "@/lib/actions/settings";
import type { ListItemWithUse } from "@/lib/data/lists";
import { CATEGORY_COLORS, LIMITS } from "@/lib/day";

const COPY: Record<ListKind, { one: string; placeholder: string; used: (n: number) => string; hiddenHint: string }> = {
  people: {
    one: "person",
    placeholder: "Add a person",
    used: (n) => (n ? `Seen on ${n} ${n === 1 ? "day" : "days"}` : "Not picked yet"),
    hiddenHint: "Hidden people don't show on Today, but stay in past days and stats.",
  },
  categories: {
    one: "category",
    placeholder: "Add a category",
    used: (n) => (n ? `${n} ${n === 1 ? "item" : "items"}` : "Not used yet"),
    hiddenHint: "Hidden categories can't be picked for new items; past items keep them.",
  },
  exercises: {
    one: "exercise",
    placeholder: "Add an exercise",
    used: (n) => (n ? `In ${n} ${n === 1 ? "workout" : "workouts"}` : "Not used yet"),
    hiddenHint: "Hidden exercises aren't suggested any more; past workouts keep them.",
  },
};

const LIMIT: Record<ListKind, number> = {
  people: LIMITS.personName,
  categories: LIMITS.categoryName,
  exercises: LIMITS.exerciseName,
};

/** Add, rename, recolor (categories) and hide/restore the items of a reusable list. */
export function ListManager({ kind, initialItems }: { kind: ListKind; initialItems: ListItemWithUse[] }) {
  const [items, setItems] = useState(initialItems);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const copy = COPY[kind];

  const change = async (id: number, patch: { name?: string; archived?: boolean; color?: string }) => {
    const before = items;
    setError(null);
    setItems((list) => list.map((i) => (i.id === id ? { ...i, ...patch } : i)));
    const result = await updateListItem(kind, id, patch).catch(() => ({
      ok: false as const,
      error: "Couldn't save that. Check your connection and try again.",
    }));
    if (!result.ok) {
      setItems(before);
      setError(result.error);
    }
    return result.ok;
  };

  const add = async () => {
    if (!name.trim() || busy) return;
    setBusy(true);
    setError(null);
    try {
      const result = await createListItem(kind, name);
      if (!result.ok) return setError(result.error);
      const item = { ...result.item, uses: items.find((i) => i.id === result.item.id)?.uses ?? 0 };
      setItems((list) =>
        list.some((i) => i.id === item.id) ? list.map((i) => (i.id === item.id ? item : i)) : [...list, item],
      );
      setName("");
    } catch {
      setError("Couldn't add that. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  };

  const active = items.filter((i) => !i.archived);
  const hidden = items.filter((i) => i.archived);

  const row = (item: ListItemWithUse) => (
    <div key={`${item.id}-${item.name}`} className="flex min-h-13 items-center gap-3 px-4 py-2">
      {kind === "categories" && (
        <button
          type="button"
          aria-label={`Change color of ${item.name}`}
          onClick={() => {
            const at = CATEGORY_COLORS.indexOf((item.color ?? "") as (typeof CATEGORY_COLORS)[number]);
            void change(item.id, { color: CATEGORY_COLORS[(at + 1) % CATEGORY_COLORS.length] });
          }}
          className="flex size-9 shrink-0 items-center justify-center rounded-full active:bg-fill"
        >
          <span className="size-4 rounded-full" style={{ background: item.color }} />
        </button>
      )}
      <div className="min-w-0 flex-1">
        <input
          type="text"
          aria-label={`Name of ${item.name}`}
          defaultValue={item.name}
          maxLength={LIMIT[kind]}
          enterKeyHint="done"
          autoComplete="off"
          onKeyDown={(e) => {
            if (e.key === "Enter") e.currentTarget.blur();
            if (e.key === "Escape") {
              e.currentTarget.value = item.name;
              e.currentTarget.blur();
            }
          }}
          onBlur={async (e) => {
            const input = e.currentTarget;
            const next = input.value.trim();
            if (!next || next === item.name) {
              input.value = item.name;
              return;
            }
            if (!(await change(item.id, { name: next }))) input.value = item.name;
          }}
          className="w-full bg-transparent text-body text-label outline-none"
        />
        <p className="text-footnote text-label-2">{copy.used(item.uses)}</p>
      </div>
      <Button
        variant="plain"
        size="sm"
        onClick={() => void change(item.id, { archived: !item.archived })}
        className="shrink-0"
      >
        {item.archived ? "Restore" : "Hide"}
      </Button>
    </div>
  );

  return (
    <>
      <Section footer={kind === "categories" ? "Tap a color dot to change it. Tap a name to rename." : "Tap a name to rename."}>
        <Card divided>
          <form
            className="flex min-h-13 items-center gap-2 px-4 py-2"
            onSubmit={(e) => {
              e.preventDefault();
              void add();
            }}
          >
            <input
              type="text"
              aria-label={copy.placeholder}
              value={name}
              maxLength={LIMIT[kind]}
              placeholder={copy.placeholder}
              enterKeyHint="done"
              autoCapitalize="words"
              autoComplete="off"
              disabled={busy}
              onChange={(e) => setName(e.target.value)}
              className="min-w-0 flex-1 bg-transparent text-body text-label outline-none placeholder:text-label-3"
            />
            <Button type="submit" variant="secondary" size="sm" disabled={busy || !name.trim()}>
              Add
            </Button>
          </form>
          {active.map(row)}
        </Card>
        {error && (
          <p role="alert" className="px-4 pt-2 text-footnote text-danger">
            {error}
          </p>
        )}
      </Section>

      {hidden.length > 0 && (
        <Section title="Hidden" footer={copy.hiddenHint}>
          <Card divided>{hidden.map(row)}</Card>
        </Section>
      )}
    </>
  );
}

"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { ArrowDownIcon, ArrowUpIcon, ChevronRightIcon, PlusIcon } from "@/components/ui/icons";
import { moveTracker } from "@/lib/actions/settings";
import { TRACKER_TYPES, type TrackerDef } from "@/lib/day";
import { hueVar, isHueName } from "@/lib/metrics";

const typeLabel = (t: TrackerDef) => {
  const label = TRACKER_TYPES.find((x) => x.value === t.type)?.label ?? t.type;
  if (t.type === "number" && t.unit) return `${label} · ${t.unit}`;
  if (t.type === "multi_select") return `${label} · ${t.options.filter((o) => !o.archived).length} options`;
  return label;
};

const arrow =
  "flex size-9 items-center justify-center rounded-full text-label-2 active:bg-fill disabled:opacity-25";

/** Custom trackers with links to edit them and arrows to reorder (order = order on Today). */
export function TrackerList({ trackers }: { trackers: TrackerDef[] }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const move = (id: number, direction: -1 | 1) =>
    startTransition(async () => {
      setError(null);
      const result = await moveTracker(id, direction).catch(() => null);
      if (!result?.ok) setError(result?.error ?? "Couldn't reorder. Check your connection.");
      router.refresh();
    });

  const active = trackers.filter((t) => !t.archived);
  const hidden = trackers.filter((t) => t.archived);

  const row = (t: TrackerDef, i: number, list: TrackerDef[]) => (
    <div key={t.id} className="flex min-h-13 items-center gap-1 pr-2">
      <Link href={`/settings/trackers/${t.id}`} className="flex min-w-0 flex-1 items-center gap-3 py-2 pl-4 active:bg-fill">
        <span
          aria-hidden
          className="size-2.5 shrink-0 rounded-full"
          style={{ background: hueVar(isHueName(t.color) ? t.color : "blue") }}
        />
        <span className="min-w-0 flex-1">
          <span className={`block text-body break-words ${t.archived ? "text-label-2" : ""}`}>{t.name}</span>
          <span className="block text-footnote text-label-2">{typeLabel(t)}</span>
        </span>
        <ChevronRightIcon size={18} className="shrink-0 text-label-3" />
      </Link>
      {!t.archived && list.length > 1 && (
        <>
          <button type="button" aria-label={`Move ${t.name} up`} disabled={pending || i === 0} onClick={() => move(t.id, -1)} className={arrow}>
            <ArrowUpIcon size={16} />
          </button>
          <button
            type="button"
            aria-label={`Move ${t.name} down`}
            disabled={pending || i === list.length - 1}
            onClick={() => move(t.id, 1)}
            className={arrow}
          >
            <ArrowDownIcon size={16} />
          </button>
        </>
      )}
    </div>
  );

  return (
    <>
      <div className="divide-y divide-separator">
        {active.map(row)}
        <Link href="/settings/trackers/new" className="flex min-h-13 items-center gap-2 px-4 text-body text-accent active:bg-fill">
          <PlusIcon size={20} /> New tracker
        </Link>
        {hidden.map(row)}
      </div>
      {error && (
        <p role="alert" className="px-4 py-2 text-footnote text-danger">
          {error}
        </p>
      )}
    </>
  );
}

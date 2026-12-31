"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckIcon, ChevronLeftIcon, ChevronRightIcon } from "@/components/ui/icons";
import { cx } from "@/lib/cx";
import { addDays, formatDayTitle, formatLongDate, isIsoDate } from "@/lib/dates";
import type { DayState } from "./day-store";

export function dayHref(date: string, today: string): string {
  return date === today ? "/" : `/day/${date}`;
}

const navButton =
  "flex size-10 items-center justify-center rounded-full bg-fill text-accent transition active:scale-90 active:bg-fill-strong";

export function DayHeader({
  date,
  today,
  save,
}: {
  date: string;
  today: string;
  save: Pick<DayState, "status" | "savedAt">;
}) {
  const router = useRouter();
  const isToday = date >= today;

  return (
    <header className="mb-6 animate-fade pt-3">
      <div className="flex h-5 items-center justify-between gap-3">
        <p className="truncate text-footnote font-semibold tracking-wide text-label-2 uppercase">
          {formatLongDate(date, today)}
        </p>
        <SaveIndicator {...save} />
      </div>

      <div className="flex items-center justify-between gap-3">
        {/* Tapping the title opens the native date picker. */}
        <div className="relative min-w-0">
          <h1 className="truncate text-large-title font-bold">{formatDayTitle(date, today)}</h1>
          <input
            type="date"
            aria-label="Pick a date"
            value={date}
            max={today}
            onClick={(e) => {
              try {
                e.currentTarget.showPicker();
              } catch {
                // Not supported: the input still opens on tap.
              }
            }}
            onChange={(e) => {
              const picked = e.target.value;
              if (isIsoDate(picked) && picked <= today && picked !== date) {
                router.push(dayHref(picked, today));
              }
            }}
            className="absolute inset-0 cursor-pointer opacity-0"
          />
        </div>

        <nav aria-label="Change day" className="flex shrink-0 gap-2">
          <Link href={dayHref(addDays(date, -1), today)} aria-label="Previous day" className={navButton}>
            <ChevronLeftIcon size={20} />
          </Link>
          {isToday ? (
            <span aria-hidden className={cx(navButton, "opacity-30")}>
              <ChevronRightIcon size={20} />
            </span>
          ) : (
            <Link href={dayHref(addDays(date, 1), today)} aria-label="Next day" className={navButton}>
              <ChevronRightIcon size={20} />
            </Link>
          )}
        </nav>
      </div>
    </header>
  );
}

function SaveIndicator({ status, savedAt }: Pick<DayState, "status" | "savedAt">) {
  if (status === "saving") {
    return <span className="shrink-0 text-footnote text-label-2">Saving…</span>;
  }
  if (status === "error") {
    return <span className="shrink-0 text-footnote font-semibold text-danger">Not saved</span>;
  }
  if (status === "saved") {
    return (
      <span
        key={savedAt}
        className="flex shrink-0 animate-flash items-center gap-1 text-footnote text-label-2"
      >
        <CheckIcon size={14} /> Saved
      </span>
    );
  }
  return null;
}

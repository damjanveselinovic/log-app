"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckIcon, ChevronLeftIcon, ChevronRightIcon, PlaneIcon } from "@/components/ui/icons";
import { cx } from "@/lib/cx";
import { addDays, formatDayTitle, formatLongDate, isIsoDate } from "@/lib/dates";
import { dayHref } from "@/lib/routes";
import { tripDayNumber, tripLength, type Trip } from "@/lib/trips";
import type { DayState } from "./day-store";

const navButton =
  "flex size-10 items-center justify-center rounded-full bg-fill text-accent transition active:scale-90 active:bg-fill-strong";

/** The avatar as rendered on the server: an SVG data URI and its backdrop gradient. */
export type AvatarBadge = { src: string; background?: { from: string; to: string } };

export function DayHeader({
  date,
  today,
  save,
  avatar,
  trip,
}: {
  date: string;
  today: string;
  save: Pick<DayState, "status" | "savedAt">;
  avatar: AvatarBadge;
  /** The trip this day belongs to. */
  trip: Trip | null;
}) {
  const router = useRouter();
  const isToday = date >= today;

  return (
    <header className="mb-6 animate-fade pt-3">
      <div className="flex min-h-11 items-center gap-3">
        <p className="min-w-0 flex-1 text-footnote font-semibold tracking-wide break-words text-label-2 uppercase">
          {formatLongDate(date, today)}
        </p>
        <SaveIndicator {...save} />
        <Link
          href="/settings/avatar"
          aria-label="Edit your avatar"
          className="size-11 shrink-0 overflow-hidden rounded-full shadow-[inset_0_0_0_0.5px_rgb(0_0_0/0.12)] transition active:scale-90"
          style={{
            backgroundImage: avatar.background
              ? `linear-gradient(160deg, ${avatar.background.from}, ${avatar.background.to})`
              : undefined,
          }}
        >
          {/* A data: URI SVG drawn on the server; next/image adds nothing here. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={avatar.src} alt="" width={44} height={44} className="size-full" />
        </Link>
      </div>

      <div className="flex items-center justify-between gap-3">
        {/* Tapping the title opens the native date picker. */}
        <div className="relative min-w-0">
          <h1 className="text-large-title font-bold break-words">{formatDayTitle(date, today)}</h1>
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

      {trip && (
        <Link
          href={`/trips/${trip.id}`}
          className="mt-2 inline-flex min-h-8 max-w-full items-center gap-1.5 rounded-full bg-fill px-3 py-1 text-subhead font-medium text-accent active:opacity-60"
        >
          <PlaneIcon size={15} className="shrink-0" />
          <span className="min-w-0 break-words">
            {trip.name} · Day {tripDayNumber(trip, date)} of {tripLength(trip)}
          </span>
        </Link>
      )}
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

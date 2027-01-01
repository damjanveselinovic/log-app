"use client";

import { useState } from "react";
import { LazyPhotoViewer as PhotoViewer } from "@/components/photos/LazyPhotoViewer";
import { HeatCell } from "@/components/viz/HeatCell";
import { calendarDayHref } from "@/components/viz/MonthGrid";
import { cx } from "@/lib/cx";
import type { CellState, HueName } from "@/lib/metrics";
import { photoUrl, type DayPhoto } from "@/lib/photos";

const WEEKDAYS = ["M", "T", "W", "T", "F", "S", "S"];

export type MemoryDay = {
  date: string;
  /** "3 Jan": for labels and the viewer. */
  label: string;
  state: CellState;
  photos: DayPhoto[];
  future: boolean;
  isToday: boolean;
  /** The trip this day belongs to: drawn as a bar under the days, like a multi-day event. */
  trip?: { name: string; start: boolean; end: boolean } | null;
};

/**
 * The Memory calendar for a month: days with photos show their first photo
 * filling the square (tap → full-screen viewer with all of that day's photos);
 * days with only text keep the colored square, which opens the day.
 */
export function MemoryMonthGrid({ days, offset, hue }: { days: MemoryDay[]; offset: number; hue: HueName }) {
  const [open, setOpen] = useState<MemoryDay | null>(null);

  return (
    <>
      <div className="grid grid-cols-7 gap-[3px]">
        {WEEKDAYS.map((d, i) => (
          <span key={i} aria-hidden className="pb-0.5 text-center text-[0.5625rem] leading-3 font-medium text-label-3">
            {d}
          </span>
        ))}
        {Array.from({ length: offset }, (_, i) => (
          <span key={`blank-${i}`} aria-hidden />
        ))}
        {days.map((day, i) => (
          <div key={day.date} className="relative">
            {day.photos.length > 0 && !day.future ? (
              <button
                type="button"
                onClick={() => setOpen(day)}
                aria-label={`Memory, ${day.label}: ${day.photos.length} ${day.photos.length === 1 ? "photo" : "photos"}. Open photos${day.trip ? ` (${day.trip.name} trip)` : ""}`}
                className={cx(
                  "relative block aspect-square overflow-hidden rounded-[22%] bg-fill transition active:scale-95",
                  day.isToday && "outline-[1.5px] outline-offset-[1.5px] outline-label outline-solid",
                )}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={photoUrl(day.photos[0], "thumb")} alt="" decoding="async" className="size-full object-cover" />
                {day.photos.length > 1 && (
                  <span aria-hidden className="absolute right-[2px] bottom-[2px] size-[5px] rounded-full bg-white shadow-[0_0_2px_rgba(0,0,0,0.6)]" />
                )}
              </button>
            ) : (
              <HeatCell
                state={day.state}
                hue={hue}
                isToday={day.isToday}
                future={day.future}
                href={calendarDayHref(day.date)}
                label={`Memory, ${day.label}: ${day.state === "empty" ? "–" : "Written"}${day.trip ? ` (${day.trip.name} trip)` : ""}`}
              />
            )}
            {day.trip && <TripBar trip={day.trip} weekStart={(offset + i) % 7 === 0} weekEnd={(offset + i) % 7 === 6} />}
          </div>
        ))}
      </div>
      {open && (
        <PhotoViewer
          photos={open.photos}
          start={0}
          label={`Photos from ${open.label}`}
          openHref={calendarDayHref(open.date)}
          onClose={() => setOpen(null)}
        />
      )}
    </>
  );
}

/**
 * A trip under its days: a bar in the gap below each row, joined across the
 * column gaps, rounded where the trip (or the week) starts and ends.
 */
function TripBar({ trip, weekStart, weekEnd }: { trip: NonNullable<MemoryDay["trip"]>; weekStart: boolean; weekEnd: boolean }) {
  const joinRight = !trip.end && !weekEnd;
  return (
    <span
      aria-hidden
      title={trip.name}
      className={cx(
        "absolute -bottom-[2.5px] left-0 h-[2px] bg-accent",
        joinRight ? "-right-[3px]" : "right-0",
        (trip.start || weekStart) && "rounded-l-full",
        (trip.end || weekEnd) && "rounded-r-full",
      )}
    />
  );
}

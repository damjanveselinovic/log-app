import { Fragment, type ReactNode } from "react";
import { cx } from "@/lib/cx";

/*
 * Durations styled like Apple's Screen Time: "5h 49m" with the numbers at full
 * size, the units smaller on the same baseline, and tight spacing. Screen readers
 * hear "5 hours 49 minutes".
 */

const UNIT = "ml-[0.04em] text-[0.62em] font-semibold";
const GAP = "ml-[0.24em]";

function split(minutes: number) {
  const total = Math.max(0, Math.round(minutes));
  return { h: Math.floor(total / 60), m: total % 60 };
}

function spoken(h: number, m: number) {
  const parts = [h && `${h} ${h === 1 ? "hour" : "hours"}`, (m || !h) && `${m} ${m === 1 ? "minute" : "minutes"}`];
  return parts.filter(Boolean).join(" ");
}

function Parts({ h, m }: { h: number; m: number }) {
  return (
    <span aria-hidden className="whitespace-nowrap tabular-nums">
      {h > 0 && (
        <>
          {h}
          <span className={UNIT}>h</span>
        </>
      )}
      {(m > 0 || h === 0) && (
        <span className={h > 0 ? GAP : undefined}>
          {m}
          <span className={UNIT}>m</span>
        </span>
      )}
    </span>
  );
}

/** A number of minutes as "5h 49m" / "5h" / "49m". */
export function Duration({ minutes, className }: { minutes: number; className?: string }) {
  const { h, m } = split(minutes);
  // relative: keeps the screen-reader text (absolutely positioned) inside, so a
  // swipeable card can clip it when this slide is off to the side.
  return (
    <span className={cx("relative", className)}>
      <Parts h={h} m={m} />
      <span className="sr-only">{spoken(h, m)}</span>
    </span>
  );
}

const TOKEN = /\b(?:(\d+)h(?: (\d+)m)?|(\d+)m)\b/g;

/** Text with "5h 49m"-style durations inside ("Average 5h 49m", "Over 4h"), durations styled. */
export function DurationText({ text, className }: { text: string; className?: string }) {
  const out: ReactNode[] = [];
  let last = 0;
  for (const match of text.matchAll(TOKEN)) {
    const [whole, hours, minutes, onlyMinutes] = match;
    const index = match.index ?? 0;
    out.push(text.slice(last, index));
    const h = hours ? Number(hours) : 0;
    const m = Number(minutes ?? onlyMinutes ?? 0);
    out.push(
      <Fragment key={index}>
        <Parts h={h} m={m} />
        <span className="sr-only">{spoken(h, m)}</span>
      </Fragment>,
    );
    last = index + whole.length;
  }
  out.push(text.slice(last));
  return <span className={cx("relative", className)}>{out}</span>;
}

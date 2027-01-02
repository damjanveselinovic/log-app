/*
 * Building blocks for story slides (trip recaps, Log Wrapped): a padded body
 * that clears the progress bars, big numbers, captions, comparison pills and
 * photo backdrops. White text throughout: backgrounds are kept dark enough.
 */

import type { CSSProperties, ReactNode } from "react";
import { ArrowDownIcon, ArrowUpIcon } from "@/components/ui/icons";
import { cx } from "@/lib/cx";
import type { HueName } from "@/lib/metrics";
import { photoUrl, type DayPhoto } from "@/lib/photos";

/** A slide background: two chart hues, darkened so white text stays readable in both themes. */
export function gradient(from: HueName, to: HueName): string {
  return `linear-gradient(165deg, color-mix(in oklab, var(--hue-${from}) 72%, #000) 0%, color-mix(in oklab, var(--hue-${to}) 50%, #000) 100%)`;
}

/** The slide's content area, below the progress bars and above the home indicator. */
export function SlideBody({
  children,
  align = "center",
  className,
}: {
  children: ReactNode;
  align?: "center" | "end" | "start";
  className?: string;
}) {
  return (
    <div
      className={cx(
        "relative flex h-full flex-col px-7 pt-[calc(max(env(safe-area-inset-top),0.75rem)+4.5rem)] pb-[calc(env(safe-area-inset-bottom)+2.5rem)]",
        { center: "justify-center", end: "justify-end", start: "justify-start" }[align],
        className,
      )}
    >
      {children}
    </div>
  );
}

/** Rises in after the ones before it (i = 0, 1, 2…). */
export function Rise({ i = 0, className, children }: { i?: number; className?: string; children: ReactNode }) {
  return (
    <div className={cx("story-rise", className)} style={{ "--i": i } as CSSProperties}>
      {children}
    </div>
  );
}

export function Kicker({ children }: { children: ReactNode }) {
  return <p className="text-subhead font-semibold tracking-wide break-words uppercase opacity-80">{children}</p>;
}

/** The slide's headline number. */
export function Big({ children, unit }: { children: ReactNode; unit?: ReactNode }) {
  return (
    <p className="mt-2 font-bold break-words tabular-nums">
      <span className="text-[clamp(3.25rem,17vw,5.5rem)] leading-[1.02] tracking-tight">{children}</span>
      {unit && <span className="ml-2 text-title font-semibold opacity-85">{unit}</span>}
    </p>
  );
}

export function Headline({ children }: { children: ReactNode }) {
  return <h2 className="mt-2 text-[clamp(2rem,9vw,2.75rem)] leading-tight font-bold break-words">{children}</h2>;
}

export function Caption({ children, className }: { children: ReactNode; className?: string }) {
  return <p className={cx("mt-3 text-headline font-medium break-words opacity-90", className)}>{children}</p>;
}

/** "▲ 34% more than usual": up / down / level, with what it's compared with. */
export function ComparePill({ direction, children }: { direction: "up" | "down" | "same"; children: ReactNode }) {
  return (
    <p className="mt-5 inline-flex max-w-full items-center gap-1.5 rounded-full bg-white/20 px-3.5 py-2 text-subhead font-semibold backdrop-blur">
      {direction === "up" && <ArrowUpIcon size={16} className="shrink-0" />}
      {direction === "down" && <ArrowDownIcon size={16} className="shrink-0" />}
      <span className="min-w-0 break-words">{children}</span>
    </p>
  );
}

/** A photo filling the slide, slowly pushing in, darkened towards the text. */
export function PhotoBackdrop({ photo, shade = "bottom" }: { photo: DayPhoto; shade?: "bottom" | "full" }) {
  return (
    <div aria-hidden className="absolute inset-0 overflow-hidden bg-black">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={photoUrl(photo)} alt="" decoding="async" className="story-zoom size-full object-cover" />
      <div
        className={cx(
          "absolute inset-0",
          shade === "bottom"
            ? "bg-[linear-gradient(to_bottom,rgb(0_0_0/0.35)_0%,transparent_30%,transparent_45%,rgb(0_0_0/0.75)_100%)]"
            : "bg-black/45",
        )}
      />
    </div>
  );
}

/** Label and value rows (people, categories): the first one larger. */
export function RankList({ rows, stacked = false }: { rows: { label: string; value: string }[]; stacked?: boolean }) {
  if (stacked) {
    return (
      <ul className="mt-6 space-y-4">
        {rows.map((row, i) => (
          <li key={`${row.label}-${i}`}>
            <Rise i={i + 2}>
              <span className="block text-title font-bold break-words">{row.label}</span>
              <span className="block text-headline font-semibold tabular-nums opacity-85">{row.value}</span>
            </Rise>
          </li>
        ))}
      </ul>
    );
  }
  return (
    <ol className="mt-6 space-y-3">
      {rows.map((row, i) => (
        <li key={`${row.label}-${i}`}>
          <Rise i={i + 2} className="flex items-baseline gap-3">
            <span className="w-6 shrink-0 text-headline font-bold tabular-nums opacity-60">{i + 1}</span>
            <span className={cx("min-w-0 flex-1 font-bold break-words", i === 0 ? "text-[1.75rem] leading-tight" : "text-title")}>
              {row.label}
            </span>
            <span className="shrink-0 text-headline font-semibold tabular-nums opacity-85">{row.value}</span>
          </Rise>
        </li>
      ))}
    </ol>
  );
}

/** A small stat for summary slides. */
export function StatTile({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="min-w-0 rounded-2xl bg-white/14 px-4 py-3 backdrop-blur">
      <p className="text-footnote font-semibold break-words uppercase opacity-75">{label}</p>
      <p className="mt-0.5 text-title font-bold break-words tabular-nums">{value}</p>
    </div>
  );
}

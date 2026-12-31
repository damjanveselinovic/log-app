"use client";

import { cx } from "@/lib/cx";

/** − value + counter. From empty, − sets 0 ("none") and + sets 1. */
export function Stepper({
  value,
  onChange,
  label,
  min = 0,
  max = 99,
}: {
  value: number | null;
  onChange: (value: number | null) => void;
  label: string;
  min?: number;
  max?: number;
}) {
  const button =
    "flex h-9 w-11 items-center justify-center text-[1.375rem] leading-none font-medium text-label transition active:bg-fill-strong disabled:opacity-30";
  return (
    <div className="flex items-center gap-3">
      {/* Empty shows "Not set" in words: a lone dash next to − read like a second minus. */}
      <span aria-live="polite" className="min-w-6 text-right tabular-nums">
        <span
          key={value ?? "empty"}
          className={cx(
            "inline-block",
            value === null ? "text-footnote text-label-3" : "text-headline motion-safe:animate-pop",
          )}
        >
          {value ?? "Not set"}
        </span>
      </span>
      <div className="flex overflow-hidden rounded-[0.5rem] bg-fill">
        <button
          type="button"
          aria-label={`Decrease ${label}`}
          disabled={value !== null && value <= min}
          onClick={() => onChange(value === null ? min : Math.max(min, value - 1))}
          className={button}
        >
          −
        </button>
        <span aria-hidden className="my-2 w-px bg-separator" />
        <button
          type="button"
          aria-label={`Increase ${label}`}
          disabled={value !== null && value >= max}
          onClick={() => onChange(value === null ? Math.min(max, min + 1) : Math.min(max, value + 1))}
          className={button}
        >
          +
        </button>
      </div>
    </div>
  );
}

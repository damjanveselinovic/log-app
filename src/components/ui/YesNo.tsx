"use client";

import type { CSSProperties } from "react";
import { cx } from "@/lib/cx";

/**
 * Yes / no as two round icon buttons (✕ and ✓). A radio group with "No" and
 * "Yes" labels for screen readers. Tapping the selected answer again clears it
 * back to "not filled in".
 */
export function YesNo({
  value,
  onChange,
  label,
}: {
  value: boolean | null;
  onChange: (value: boolean | null) => void;
  label: string;
}) {
  const option = (answer: boolean) => {
    const selected = value === answer;
    return (
      <button
        // The animation classes are only present while selected, so each selection replays them.
        key={String(answer)}
        type="button"
        role="radio"
        aria-checked={selected}
        aria-label={answer ? "Yes" : "No"}
        onClick={() => onChange(selected ? null : answer)}
        className={cx(
          "flex size-11 items-center justify-center rounded-full transition-colors duration-200 ease-apple active:scale-90",
          selected
            ? answer
              ? "bg-success text-white shadow-[0_2px_10px_-2px] shadow-success/60 motion-safe:animate-pop"
              : "bg-label text-bg motion-safe:animate-pop"
            : "bg-fill text-label-2 active:bg-fill-strong",
        )}
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          {answer ? (
            <path
              d="M5 12.5l4.5 4.5L19 7.5"
              strokeWidth={selected ? 3 : 2.4}
              strokeDasharray={selected ? 22 : undefined}
              className={selected ? "motion-safe:animate-draw" : undefined}
              style={{ "--path-length": 22 } as CSSProperties}
            />
          ) : (
            <path d="M7 7l10 10M17 7L7 17" strokeWidth={selected ? 3 : 2.4} />
          )}
        </svg>
      </button>
    );
  };

  return (
    <div role="radiogroup" aria-label={label} className="flex gap-2.5">
      {option(false)}
      {option(true)}
    </div>
  );
}

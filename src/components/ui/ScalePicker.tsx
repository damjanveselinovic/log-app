"use client";

import { cx } from "@/lib/cx";

/** 1–10 picker. Tapping the selected value again clears it. */
export function ScalePicker({
  value,
  onChange,
  label,
  min = 1,
  max = 10,
}: {
  value: number | null;
  onChange: (value: number | null) => void;
  label: string;
  min?: number;
  max?: number;
}) {
  const values = Array.from({ length: max - min + 1 }, (_, i) => min + i);
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className="grid gap-1"
      style={{ gridTemplateColumns: `repeat(${values.length}, minmax(0, 1fr))` }}
    >
      {values.map((n) => {
        const selected = n === value;
        const filled = value !== null && n <= value;
        return (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={selected}
            aria-label={`${n}`}
            onClick={() => onChange(selected ? null : n)}
            className={cx(
              "h-11 rounded-[0.625rem] text-subhead font-semibold tabular-nums transition duration-200 ease-apple active:scale-90",
              selected
                ? "bg-accent text-accent-contrast"
                : filled
                  ? "bg-accent/25 text-label"
                  : "bg-fill text-label-2",
            )}
          >
            {n}
          </button>
        );
      })}
    </div>
  );
}

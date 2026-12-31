"use client";

import { cx } from "@/lib/cx";

export type Segment<T extends string> = { value: T; label: string };

/** iOS-style segmented control with a sliding selection pill. */
export function SegmentedControl<T extends string>({
  segments,
  value,
  onChange,
  label,
  className,
}: {
  segments: Segment<T>[];
  value: T;
  onChange: (value: T) => void;
  label: string;
  className?: string;
}) {
  const index = Math.max(
    0,
    segments.findIndex((s) => s.value === value),
  );

  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={cx("relative grid h-9 rounded-segment bg-fill p-0.5", className)}
      style={{ gridTemplateColumns: `repeat(${segments.length}, minmax(0, 1fr))` }}
    >
      <span
        aria-hidden
        className="absolute top-0.5 bottom-0.5 left-0.5 rounded-[7px] bg-segment-selected shadow-[0_3px_8px_rgb(0_0_0/0.12),0_3px_1px_rgb(0_0_0/0.04)] transition-transform duration-300 ease-apple"
        style={{
          width: `calc((100% - 4px) / ${segments.length})`,
          transform: `translateX(${index * 100}%)`,
        }}
      />
      {segments.map((segment) => {
        const selected = segment.value === value;
        return (
          <button
            key={segment.value}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => onChange(segment.value)}
            className={cx("relative z-10 text-subhead text-label", selected && "font-semibold")}
          >
            {segment.label}
          </button>
        );
      })}
    </div>
  );
}

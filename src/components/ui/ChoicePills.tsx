"use client";

import { cx } from "@/lib/cx";

export type Choice<T> = { value: T; label: string };

/**
 * A small set of mutually exclusive answers (e.g. No / Yes).
 * Tapping the selected answer again clears it back to "not filled in".
 */
export function ChoicePills<T extends string | number | boolean>({
  choices,
  value,
  onChange,
  label,
}: {
  choices: Choice<T>[];
  value: T | null;
  onChange: (value: T | null) => void;
  label: string;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="flex gap-2">
      {choices.map((choice) => {
        const selected = choice.value === value;
        return (
          <button
            key={String(choice.value)}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => onChange(selected ? null : choice.value)}
            className={cx(
              "h-9 min-w-16 rounded-full px-4 text-subhead font-semibold transition duration-200 ease-apple active:scale-95",
              selected ? "bg-accent text-accent-contrast" : "bg-fill text-label",
            )}
          >
            {choice.label}
          </button>
        );
      })}
    </div>
  );
}

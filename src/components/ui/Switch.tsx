"use client";

import { cx } from "@/lib/cx";

/** iOS-style switch. `null` (not answered yet) looks like "off". */
export function Switch({
  checked,
  onChange,
  label,
}: {
  checked: boolean | null;
  onChange: (checked: boolean) => void;
  label: string;
}) {
  const on = checked === true;
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      onClick={() => onChange(!on)}
      className={cx(
        "relative h-[31px] w-[51px] shrink-0 rounded-full transition-colors duration-300 ease-apple",
        on ? "bg-success" : "bg-fill-strong",
      )}
    >
      <span
        aria-hidden
        className={cx(
          "absolute top-[2px] left-[2px] size-[27px] rounded-full bg-white shadow-[0_3px_8px_rgb(0_0_0/0.15),0_3px_1px_rgb(0_0_0/0.06)]",
          "transition-transform duration-300 ease-apple",
          on && "translate-x-5",
        )}
      />
    </button>
  );
}

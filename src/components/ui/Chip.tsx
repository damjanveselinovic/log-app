"use client";

import type { ComponentProps } from "react";
import { cx } from "@/lib/cx";

/** Toggleable pill, e.g. a person you saw today. */
export function Chip({
  selected = false,
  className,
  ...props
}: ComponentProps<"button"> & { selected?: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      className={cx(
        "min-h-9 max-w-full rounded-full px-4 py-1.5 text-subhead break-words font-medium transition duration-200 ease-apple active:scale-95",
        selected ? "bg-accent text-accent-contrast" : "bg-fill text-label",
        className,
      )}
      {...props}
    />
  );
}

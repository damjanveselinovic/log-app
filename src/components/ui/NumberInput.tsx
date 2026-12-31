"use client";

import type { ComponentProps } from "react";
import { cx } from "@/lib/cx";

/**
 * Whole-number input that opens the numeric keypad. Empty = null.
 * Non-digits are ignored and values above `max` are capped.
 */
export function NumberInput({
  value,
  onValueChange,
  max,
  className,
  align = "right",
  ...props
}: Omit<ComponentProps<"input">, "value" | "onChange" | "type" | "max"> & {
  value: number | null;
  onValueChange: (value: number | null) => void;
  max: number;
  align?: "left" | "center" | "right";
}) {
  return (
    <input
      type="text"
      inputMode="numeric"
      pattern="[0-9]*"
      autoComplete="off"
      enterKeyHint="done"
      value={value ?? ""}
      onChange={(e) => {
        const digits = e.target.value.replace(/\D/g, "");
        onValueChange(digits === "" ? null : Math.min(max, Number(digits)));
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter") e.currentTarget.blur();
      }}
      onFocus={(e) => e.currentTarget.select()}
      className={cx(
        "min-w-0 bg-transparent text-body tabular-nums text-label outline-none placeholder:text-label-3",
        { left: "text-left", center: "text-center", right: "text-right" }[align],
        className,
      )}
      {...props}
    />
  );
}

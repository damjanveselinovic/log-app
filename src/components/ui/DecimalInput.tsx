"use client";

import { useState, type ComponentProps } from "react";
import { cx } from "@/lib/cx";

/**
 * Number input that accepts decimals ("62.5", "62,5") and opens the decimal
 * keypad. Empty = null. While focused it keeps exactly what you typed (so "62."
 * survives); values above `max` are capped.
 */
export function DecimalInput({
  value,
  onValueChange,
  max,
  decimals = 2,
  allowNegative = false,
  className,
  align = "right",
  ...props
}: Omit<ComponentProps<"input">, "value" | "onChange" | "type" | "max"> & {
  value: number | null;
  onValueChange: (value: number | null) => void;
  max: number;
  decimals?: number;
  allowNegative?: boolean;
  align?: "left" | "center" | "right";
}) {
  // Non-null only while editing.
  const [text, setText] = useState<string | null>(null);
  const shown = text ?? (value === null ? "" : String(value));

  return (
    <input
      type="text"
      inputMode="decimal"
      autoComplete="off"
      enterKeyHint="done"
      value={shown}
      onChange={(e) => {
        let raw = e.target.value.replace(",", ".");
        const negative = allowNegative && raw.trimStart().startsWith("-");
        raw = raw.replace(/[^\d.]/g, "");
        const [whole, ...rest] = raw.split(".");
        raw = rest.length ? `${whole}.${rest.join("").slice(0, decimals)}` : whole;
        const next = (negative ? "-" : "") + raw;
        setText(next);
        const n = Number(next);
        onValueChange(raw === "" || raw === "." || !Number.isFinite(n) ? null : Math.max(-max, Math.min(max, n)));
      }}
      onFocus={(e) => {
        setText(shown);
        e.currentTarget.select();
      }}
      onBlur={() => setText(null)}
      onKeyDown={(e) => {
        if (e.key === "Enter") e.currentTarget.blur();
      }}
      className={cx(
        "min-w-0 bg-transparent text-body tabular-nums text-label outline-none placeholder:text-label-3",
        { left: "text-left", center: "text-center", right: "text-right" }[align],
        className,
      )}
      {...props}
    />
  );
}

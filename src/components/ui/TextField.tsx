import type { ComponentProps } from "react";
import { cx } from "@/lib/cx";

/** 17px text so iOS doesn't zoom on focus. */
export function TextField({ className, ...props }: ComponentProps<"input">) {
  return (
    <input
      className={cx(
        "h-13 w-full rounded-control bg-fill px-4 text-body text-label outline-none",
        "placeholder:text-label-3 transition-shadow focus:ring-2 focus:ring-accent/60",
        className,
      )}
      {...props}
    />
  );
}

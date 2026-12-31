import Link from "next/link";
import type { CSSProperties } from "react";
import { cx } from "@/lib/cx";
import { hueVar, type CellState, type HueName } from "@/lib/metrics";

/**
 * One calendar square. Styles live in tokens.css (.heat-cell):
 * hollow = not filled in, gray = "no" / zero, hue faint → full = value.
 */
export function HeatCell({
  state,
  hue,
  isToday = false,
  future = false,
  href,
  label,
  className,
}: {
  state: CellState;
  hue: HueName;
  isToday?: boolean;
  future?: boolean;
  href?: string;
  label?: string;
  className?: string;
}) {
  const props = {
    "data-cell": String(state),
    "data-today": isToday ? "true" : undefined,
    style: { "--h": hueVar(hue) } as CSSProperties,
    title: label,
    className: cx("heat-cell block", future && "opacity-35", className),
  };

  if (href && !future) {
    return <Link href={href} prefetch={false} aria-label={label} {...props} />;
  }
  return <span aria-label={label} role={label ? "img" : undefined} {...props} />;
}

/** Key for the squares: hollow / gray / faint → full. */
export function HeatLegend({ hue = "blue" }: { hue?: HueName }) {
  const item = "flex items-center gap-1.5";
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-footnote text-label-2">
      <span className={item}>
        <HeatCell state="empty" hue={hue} className="size-3" /> Not filled in
      </span>
      <span className={item}>
        <HeatCell state="no" hue={hue} className="size-3" /> No / zero
      </span>
      <span className={item}>
        Less
        {([1, 2, 3, 4] as const).map((level) => (
          <HeatCell key={level} state={level} hue={hue} className="size-3" />
        ))}
        More
      </span>
    </div>
  );
}

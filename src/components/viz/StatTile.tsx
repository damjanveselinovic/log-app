import type { ReactNode } from "react";

/**
 * Label · big number · caption (unit or context). Nothing truncates: text wraps.
 * Tiles in a StatRow share its three rows (subgrid), so when one label wraps
 * the numbers beside it stay on the same line.
 */
export function StatTile({ label, value, note }: { label: string; value: ReactNode; note?: ReactNode }) {
  return (
    <div className="row-span-3 grid min-w-0 grid-rows-subgrid content-start">
      <p className="self-end text-footnote break-words text-label-2">{label}</p>
      <p className="text-title leading-tight font-semibold break-words">{value}</p>
      <p className="text-caption break-words text-label-2">{note}</p>
    </div>
  );
}

export function StatRow({ children }: { children: ReactNode }) {
  return <div className="grid grid-cols-3 gap-x-3 gap-y-0.5">{children}</div>;
}

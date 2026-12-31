import type { ReactNode } from "react";

/** Label · value · optional note. Values use proportional figures (no tabular-nums). */
export function StatTile({ label, value, note }: { label: string; value: ReactNode; note?: ReactNode }) {
  return (
    <div className="min-w-0">
      <p className="truncate text-footnote text-label-2">{label}</p>
      <p className="truncate text-title font-semibold">{value}</p>
      {note && <p className="truncate text-caption text-label-2">{note}</p>}
    </div>
  );
}

export function StatRow({ children }: { children: ReactNode }) {
  return <div className="grid grid-cols-3 gap-3">{children}</div>;
}

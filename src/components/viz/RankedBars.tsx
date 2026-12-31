import { hueVar, type HueName } from "@/lib/metrics";

/** Ranked list with thin bars in one hue (one series → one color). */
export function RankedBars({
  title,
  rows,
  hue,
  format,
}: {
  title: string;
  rows: { label: string; value: number }[];
  hue: HueName;
  format: (value: number) => string;
}) {
  if (!rows.length) return null;
  const max = Math.max(...rows.map((r) => r.value), 1);

  return (
    <div>
      <p className="mb-2 text-footnote text-label-2">{title}</p>
      <ul className="space-y-2.5">
        {rows.map((row) => (
          <li key={row.label}>
            <div className="mb-1 flex items-baseline justify-between gap-3 text-subhead">
              <span className="min-w-0 break-words">{row.label}</span>
              <span className="shrink-0 text-label-2 tabular-nums">{format(row.value)}</span>
            </div>
            <div className="h-1.5 rounded-full bg-fill">
              <div
                className="h-full rounded-full"
                style={{ width: `${(row.value / max) * 100}%`, background: hueVar(hue) }}
              />
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

import type { ReactNode } from "react";

/** "Show data": the accessible table twin of a chart. */
export function DataTable({ caption, rows }: { caption: string; rows: { label: string; value: ReactNode }[] }) {
  if (!rows.length) return null;
  return (
    <details className="group mt-3">
      <summary className="cursor-pointer list-none text-footnote font-medium text-accent select-none [&::-webkit-details-marker]:hidden">
        <span className="group-open:hidden">Show data</span>
        <span className="hidden group-open:inline">Hide data</span>
      </summary>
      <table className="mt-2 w-full text-subhead">
        <caption className="sr-only">{caption}</caption>
        <tbody className="divide-y divide-separator">
          {rows.map((row) => (
            <tr key={row.label}>
              <th scope="row" className="py-1.5 text-left font-normal text-label-2">
                {row.label}
              </th>
              <td className="py-1.5 text-right tabular-nums">{row.value}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </details>
  );
}

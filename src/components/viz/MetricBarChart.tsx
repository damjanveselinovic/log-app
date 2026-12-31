"use client";

import { Bar, BarChart, CartesianGrid, ReferenceLine, Tooltip, XAxis, YAxis } from "recharts";
import { formatDayMonth, formatWeekdayShort } from "@/lib/dates";
import { formatValue, hueVar, type HueName, type ValueFormat } from "@/lib/metrics";
import type { SeriesPoint } from "@/lib/stats";

type Props = {
  points: SeriesPoint[];
  period: "week" | "month" | "year";
  hue: HueName;
  format: ValueFormat;
  /** Draws a dashed reference line with its value. */
  average?: number | null;
  /** Fixed y-axis maximum (e.g. 10 for a 1–10 scale). */
  yMax?: number;
  /** For yes/no metrics in the year view: "12 days". */
  countUnit?: string;
  label: string;
};

const AXIS_TICK = { fill: "var(--label-2)", fontSize: 11 };
const compact = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });

function axisValue(format: ValueFormat, value: number, countUnit?: string): string {
  if (countUnit) return compact.format(value);
  if (format.style === "duration") return `${Math.round(value / 60)}h`;
  return compact.format(value);
}

function pointLabel(point: SeriesPoint, period: Props["period"]): string {
  if (period === "year") return `${point.label} ${point.key.slice(0, 4)}`;
  return `${formatWeekdayShort(point.key)}, ${formatDayMonth(point.key)}`;
}

/** Single-series bars: ≤24px, 4px rounded tops, hairline grid, tap/hover tooltip. */
export function MetricBarChart({ points, period, hue, format, average, yMax, countUnit, label }: Props) {
  const display = (v: number) =>
    countUnit ? `${Math.round(v)} ${countUnit}` : formatValue(format, v);

  const monthTicks =
    period === "month"
      ? points.filter((p) => [1, 8, 15, 22, 29].includes(Number(p.key.slice(8)))).map((p) => p.key)
      : undefined;

  return (
    <div role="img" aria-label={label} className="-mx-1">
      <BarChart
        responsive
        data={points}
        style={{ width: "100%", height: 168 }}
        margin={{ top: 16, right: 4, bottom: 0, left: 4 }}
        barCategoryGap={period === "month" ? "18%" : "28%"}
        accessibilityLayer
      >
        <CartesianGrid vertical={false} stroke="var(--separator)" strokeWidth={1} />
        <XAxis
          dataKey="key"
          ticks={monthTicks}
          interval={period === "month" ? undefined : 0}
          tickLine={false}
          axisLine={{ stroke: "var(--separator)" }}
          tick={AXIS_TICK}
          tickFormatter={(key: string) =>
            period === "week"
              ? formatWeekdayShort(key).slice(0, 1)
              : period === "month"
                ? String(Number(key.slice(8)))
                : (points.find((p) => p.key === key)?.label.slice(0, 1) ?? "")
          }
        />
        <YAxis
          width={36}
          orientation="right"
          tickLine={false}
          axisLine={false}
          tick={AXIS_TICK}
          tickCount={3}
          allowDecimals={false}
          domain={[0, yMax ?? "auto"]}
          tickFormatter={(v: number) => axisValue(format, v, countUnit)}
        />
        <Tooltip
          cursor={{ fill: "var(--fill)" }}
          isAnimationActive={false}
          content={({ active, payload }) => {
            const point = payload?.[0]?.payload as SeriesPoint | undefined;
            if (!active || !point || point.value === null) return null;
            return (
              <div className="rounded-xl bg-surface-3 px-3 py-2 shadow-lg">
                <p className="text-subhead font-semibold">{display(point.value)}</p>
                <p className="text-caption text-label-2">{pointLabel(point, period)}</p>
              </div>
            );
          }}
        />
        {average != null && (
          <ReferenceLine
            y={average}
            stroke="var(--label-2)"
            strokeDasharray="6 4"
            strokeWidth={1.5}
            ifOverflow="extendDomain"
            label={{
              value: `avg ${display(average)}`,
              position: "insideTopLeft",
              fill: "var(--label-2)",
              fontSize: 11,
              dy: -14,
            }}
          />
        )}
        <Bar
          dataKey="value"
          fill={hueVar(hue)}
          radius={[4, 4, 0, 0]}
          maxBarSize={24}
          activeBar={{ fillOpacity: 0.8 }}
          animationDuration={450}
        />
      </BarChart>
    </div>
  );
}

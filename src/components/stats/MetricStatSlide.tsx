import type { ReactNode } from "react";
import { Duration, DurationText } from "@/components/ui/Duration";
import { DataTable } from "@/components/viz/DataTable";
import { LazyBarChart } from "@/components/viz/LazyBarChart";
import { MonthGrid } from "@/components/viz/MonthGrid";
import { StatRow, StatTile } from "@/components/viz/StatTile";
import { formatDayMonth, formatWeekdayShort } from "@/lib/dates";
import { formatMetricValue, formatParts, formatValue, intensityReference, type Metric } from "@/lib/metrics";
import {
  chartSeries,
  metricStreaks,
  summarize,
  valueOn,
  type MetricSummary,
  type RecordMap,
  type Streaks,
} from "@/lib/stats";

export type StatsPeriod = "week" | "month" | "year";

const plural = (n: number, word: string) => `${n} ${n === 1 ? word : `${word}s`}`;

const days = (n: number) => (n === 1 ? "day" : "days");

/**
 * Big numbers carry no unit; it goes in the caption ("kcal", "RSD · 12 Dec").
 * Durations keep their small h/m inline, Screen Time style.
 */
function Tiles({ metric, s }: { metric: Metric; s: MetricSummary }) {
  const formatted = (v: number) => formatParts(metric.format, v, { compact: v >= 100_000 });
  const parts = (v: number): { value: ReactNode; unit?: string } =>
    metric.format.style === "duration" ? { value: <Duration minutes={v} /> } : formatted(v);
  const unit = metric.kind === "scale" ? "out of 10" : formatted(0).unit;

  if (metric.kind === "boolean" || metric.kind === "text") {
    return (
      <StatRow>
        <StatTile label={metric.kind === "text" ? "Written" : "Yes"} value={s.yes} note={days(s.yes)} />
        <StatTile label="Rate" value={s.logged ? `${Math.round((s.yes / s.logged) * 100)}%` : "–"} note="of logged days" />
        <StatTile label="Logged" value={`${s.logged}/${s.elapsed}`} note="days" />
      </StatRow>
    );
  }

  const average = s.average === null ? null : parts(s.average);
  const max = s.max && parts(s.max.value);
  const highest = (
    <StatTile
      label="Highest"
      value={max ? max.value : "–"}
      note={s.max && [max?.unit, formatDayMonth(s.max.date)].filter(Boolean).join(" · ")}
    />
  );

  if (metric.aggregate === "sum") {
    const total = parts(s.total);
    return (
      <StatRow>
        <StatTile label="Total" value={total.value} note={total.unit} />
        <StatTile label="Daily average" value={average?.value ?? "–"} note={average && unit} />
        {highest}
      </StatRow>
    );
  }
  return (
    <StatRow>
      <StatTile label="Average" value={average?.value ?? "–"} note={average && unit} />
      {highest}
      <StatTile label="Logged" value={`${s.logged}/${s.elapsed}`} note="days" />
    </StatRow>
  );
}

function StreakLine({ label, streaks }: { label: string; streaks: Streaks }) {
  return (
    <div className="mt-4 flex items-center justify-between gap-3 rounded-control bg-fill px-3 py-2.5">
      <span className="min-w-0 flex-1 text-footnote break-words text-label-2">{label}</span>
      <span className="shrink-0 text-subhead">
        <span className="font-semibold">{plural(streaks.current, "day")}</span>
        <span className="text-label-2"> · best {streaks.best}</span>
      </span>
    </div>
  );
}

/** One metric's stats, shown as a slide inside its group's swipeable card. */
export function MetricStatSlide({
  metric,
  records,
  period,
  dates,
  start,
  end,
  today,
  firstDate,
  extra,
}: {
  metric: Metric;
  records: RecordMap;
  period: StatsPeriod;
  dates: string[];
  start: string;
  end: string;
  today: string;
  firstDate: string | null;
  extra?: ReactNode;
}) {
  const s = summarize(metric, records, dates, today);
  const streaks = metricStreaks(metric, records, firstDate, today);
  const countable = metric.kind === "boolean" || metric.kind === "text";
  const points = chartSeries(metric, records, period, dates, today);

  const tableRows = points
    .filter((p) => p.value !== null)
    .map((p) => {
      const text =
        period === "year"
          ? countable
            ? plural(p.value as number, "day")
            : formatValue(metric.format, p.value as number)
          : formatMetricValue(metric, valueOn(metric, records, p.key));
      return {
        label: period === "year" ? p.label : `${formatWeekdayShort(p.key)} ${formatDayMonth(p.key)}`,
        value: metric.format.style === "duration" ? <DurationText text={text} /> : text,
      };
    });

  return (
    <>
      <Tiles metric={metric} s={s} />

      <div className="mt-4">
        {countable && period !== "year" ? (
          // Yes/no per day reads best as squares, not bars.
          <div className="mx-auto max-w-72">
            <MonthGrid
              metric={metric}
              records={records}
              start={start}
              end={end}
              today={today}
              reference={intensityReference(metric, [])}
              showWeekdays
            />
          </div>
        ) : (
          <LazyBarChart
            points={points}
            period={period}
            hue={metric.hue}
            format={metric.format}
            average={period !== "year" && !countable ? s.average : null}
            yMax={metric.kind === "scale" && period !== "year" ? 10 : undefined}
            countUnit={countable ? "days" : undefined}
            label={`${metric.label} ${period === "year" ? "per month" : "per day"}`}
          />
        )}
      </div>

      {metric.streak && streaks && <StreakLine label={metric.streak.label} streaks={streaks} />}
      {extra && <div className="mt-5">{extra}</div>}
      <DataTable caption={`${metric.label} values`} rows={tableRows} />
    </>
  );
}

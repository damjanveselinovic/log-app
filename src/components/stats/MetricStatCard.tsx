import type { ReactNode } from "react";
import { Card } from "@/components/ui/Card";
import { DataTable } from "@/components/viz/DataTable";
import { MetricBarChart } from "@/components/viz/MetricBarChart";
import { MonthGrid } from "@/components/viz/MonthGrid";
import { StatRow, StatTile } from "@/components/viz/StatTile";
import { formatDayMonth, formatWeekdayShort } from "@/lib/dates";
import { formatMetricValue, formatValue, hueVar, intensityReference, type Metric } from "@/lib/metrics";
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

function Tiles({ metric, s }: { metric: Metric; s: MetricSummary }) {
  const fmt = (v: number) => formatValue(metric.format, v, { compact: v >= 100_000 });

  if (metric.kind === "boolean" || metric.kind === "text") {
    const yesLabel = metric.kind === "text" ? "Days written" : "Yes";
    return (
      <StatRow>
        <StatTile label={yesLabel} value={plural(s.yes, "day")} />
        <StatTile label="Rate" value={s.logged ? `${Math.round((s.yes / s.logged) * 100)}%` : "–"} note="of logged days" />
        <StatTile label="Logged" value={`${s.logged}/${s.elapsed}`} note="days" />
      </StatRow>
    );
  }
  if (metric.aggregate === "sum") {
    return (
      <StatRow>
        <StatTile label="Total" value={fmt(s.total)} />
        <StatTile label="Daily average" value={s.average === null ? "–" : fmt(s.average)} />
        <StatTile label="Highest" value={s.max ? fmt(s.max.value) : "–"} note={s.max && formatDayMonth(s.max.date)} />
      </StatRow>
    );
  }
  return (
    <StatRow>
      <StatTile label="Average" value={s.average === null ? "–" : fmt(s.average)} />
      <StatTile label="Highest" value={s.max ? fmt(s.max.value) : "–"} note={s.max && formatDayMonth(s.max.date)} />
      <StatTile label="Logged" value={`${s.logged}/${s.elapsed}`} note="days" />
    </StatRow>
  );
}

function StreakLine({ label, streaks }: { label: string; streaks: Streaks }) {
  return (
    <div className="mt-4 flex items-center justify-between gap-3 rounded-control bg-fill px-3 py-2.5">
      <span className="min-w-0 truncate text-footnote text-label-2">{label}</span>
      <span className="shrink-0 text-subhead">
        <span className="font-semibold">{plural(streaks.current, "day")}</span>
        <span className="text-label-2"> · best {streaks.best}</span>
      </span>
    </div>
  );
}

export function MetricStatCard({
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
    .map((p) => ({
      label: period === "year" ? p.label : `${formatWeekdayShort(p.key)} ${formatDayMonth(p.key)}`,
      value:
        period === "year"
          ? countable
            ? plural(p.value as number, "day")
            : formatValue(metric.format, p.value as number)
          : formatMetricValue(metric, valueOn(metric, records, p.key)),
    }));

  return (
    <Card className="p-4">
      <div className="mb-3 flex items-center gap-2">
        <span aria-hidden className="size-2.5 rounded-full" style={{ background: hueVar(metric.hue) }} />
        <h3 className="text-headline">{metric.label}</h3>
      </div>

      <Tiles metric={metric} s={s} />

      <div className="mt-4">
        {countable && period !== "year" ? (
          // Yes/no per day reads best as squares, not bars.
          <MonthGrid
            metric={metric}
            records={records}
            start={start}
            end={end}
            today={today}
            reference={intensityReference(metric, [])}
            showWeekdays
          />
        ) : (
          <MetricBarChart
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
    </Card>
  );
}

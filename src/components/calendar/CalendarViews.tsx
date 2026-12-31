import Link from "next/link";
import { buttonClasses } from "@/components/ui/Button";
import { Card, Section } from "@/components/ui/Card";
import { HeatCell } from "@/components/viz/HeatCell";
import { MonthGrid } from "@/components/viz/MonthGrid";
import { eachDay, formatDayMonth, formatMonthShort, periodRange } from "@/lib/dates";
import {
  cellState,
  formatMetricValue,
  formatValue,
  GROUPS,
  hueVar,
  intensityReference,
  type Metric,
} from "@/lib/metrics";
import { periodHref } from "@/lib/period-params";
import { dayHref } from "@/lib/routes";
import { summarize, valueOn, type RecordMap } from "@/lib/stats";

type ViewProps = { metrics: Metric[]; records: RecordMap; start: string; end: string; today: string };

function referenceFor(metric: Metric, records: RecordMap, dates: string[]) {
  return intensityReference(
    metric,
    dates.map((d) => valueOn(metric, records, d)),
  );
}

/** One-line summary under a calendar: "12 days", "avg 7.2", "total 12.4K RSD". */
function summaryText(metric: Metric, records: RecordMap, dates: string[], today: string): string {
  const s = summarize(metric, records, dates, today);
  if (!s.logged) return "Nothing yet";
  if (metric.kind === "boolean" || metric.kind === "text") return `${s.yes} ${s.yes === 1 ? "day" : "days"}`;
  if (metric.aggregate === "sum") return `total ${formatValue(metric.format, s.total, { compact: true })}`;
  return `avg ${formatValue(metric.format, s.average ?? 0)}`;
}

function MetricTitle({ metric }: { metric: Metric }) {
  return (
    <div className="flex min-w-0 items-center gap-1.5">
      <span aria-hidden className="size-2 shrink-0 rounded-full" style={{ background: hueVar(metric.hue) }} />
      <span className="truncate text-subhead font-semibold">{metric.label}</span>
    </div>
  );
}

// ─── Month: a mini calendar per metric ───────────────────────────────────────

export function MonthView({ metrics, records, start, end, today }: ViewProps) {
  const dates = eachDay(start, end);
  return (
    <div className="grid animate-enter grid-cols-2 gap-3 sm:grid-cols-3">
      {metrics.map((metric) => (
        <Card key={metric.id} className="p-3">
          <div className="mb-2">
            <MetricTitle metric={metric} />
          </div>
          <MonthGrid
            metric={metric}
            records={records}
            start={start}
            end={end}
            today={today}
            reference={referenceFor(metric, records, dates)}
          />
          <p className="mt-2 truncate text-caption text-label-2">
            {summaryText(metric, records, dates, today)}
          </p>
        </Card>
      ))}
    </div>
  );
}

// ─── Year: 12 rows (months) × 31 columns (days) per metric ───────────────────

export function YearView({ metrics, records, start, end, today }: ViewProps) {
  const dates = eachDay(start, end);
  const year = Number(start.slice(0, 4));
  const months = Array.from({ length: 12 }, (_, i) => `${year}-${String(i + 1).padStart(2, "0")}-01`);

  return (
    <div className="animate-enter space-y-3">
      {metrics.map((metric) => {
        const reference = referenceFor(metric, records, dates);
        return (
          <Card key={metric.id} className="p-4">
            <div className="mb-3 flex items-baseline justify-between gap-3">
              <MetricTitle metric={metric} />
              <span className="shrink-0 text-caption text-label-2">
                {summaryText(metric, records, dates, today)}
              </span>
            </div>
            <div className="space-y-[3px]">
              {months.map((monthStart) => {
                const monthDays = eachDay(monthStart, periodRange("month", monthStart).end);
                const isFutureMonth = monthStart > today;
                const row = (
                  <>
                    <span className="text-[0.5625rem] leading-none font-medium text-label-3">
                      {formatMonthShort(monthStart).slice(0, 1)}
                    </span>
                    {monthDays.map((date) => {
                      const future = date > today;
                      const value = future ? null : valueOn(metric, records, date);
                      return (
                        <HeatCell
                          key={date}
                          state={cellState(metric, value, reference)}
                          hue={metric.hue}
                          isToday={date === today}
                          future={future}
                          className="rounded-[2px]"
                        />
                      );
                    })}
                  </>
                );
                const className =
                  "grid items-center gap-[2px] [grid-template-columns:0.875rem_repeat(31,minmax(0,1fr))]";
                return isFutureMonth ? (
                  <div key={monthStart} className={className}>
                    {row}
                  </div>
                ) : (
                  <Link
                    key={monthStart}
                    href={periodHref("/calendar", "month", monthStart, today)}
                    prefetch={false}
                    aria-label={`${metric.label}, ${formatMonthShort(monthStart)} ${year}: open month`}
                    className={`${className} rounded-[3px] active:bg-fill`}
                  >
                    {row}
                  </Link>
                );
              })}
            </div>
          </Card>
        );
      })}
    </div>
  );
}

// ─── Day: every metric's value for one date ──────────────────────────────────

export function DayValues({
  metrics,
  records,
  date,
  today,
  monthRecordsDates,
}: {
  metrics: Metric[];
  records: RecordMap;
  date: string;
  today: string;
  /** Dates of the surrounding month, so intensities match the month view. */
  monthRecordsDates: string[];
}) {
  const record = records.get(date);

  return (
    <div className="animate-enter">
      {!record && (
        <p className="mb-6 px-4 text-subhead text-label-2">Nothing was logged on {formatDayMonth(date)}.</p>
      )}
      {GROUPS.map((group) => {
        const groupMetrics = metrics.filter((m) => m.group === group);
        if (!groupMetrics.length) return null;
        return (
          <Section key={group} title={group}>
            <Card divided>
              {groupMetrics.map((metric) => {
                const value = valueOn(metric, records, date);
                return (
                  <div key={metric.id} className="flex min-h-12 items-center gap-3 px-4 py-2.5">
                    <HeatCell
                      state={cellState(metric, value, referenceFor(metric, records, monthRecordsDates))}
                      hue={metric.hue}
                      className="size-5 shrink-0"
                    />
                    <span className="min-w-0 flex-1 truncate text-body">{metric.label}</span>
                    <span className="shrink-0 text-body text-label-2">{formatMetricValue(metric, value)}</span>
                  </div>
                );
              })}
            </Card>
          </Section>
        );
      })}
      <Link href={dayHref(date, today)} className={buttonClasses({ size: "lg", className: "w-full" })}>
        Edit this day
      </Link>
    </div>
  );
}

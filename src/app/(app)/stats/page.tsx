import { connection } from "next/server";
import { Suspense } from "react";
import { MetricStatCard } from "@/components/stats/MetricStatCard";
import { Card, Section } from "@/components/ui/Card";
import { Page, PageHeader } from "@/components/ui/Page";
import { PeriodControls } from "@/components/viz/PeriodControls";
import { RankedBars } from "@/components/viz/RankedBars";
import { StatRow, StatTile } from "@/components/viz/StatTile";
import { getDayRecords, getSpendingByCategory, getTopPeople } from "@/lib/data/records";
import { eachDay, logicalDate, periodLabel, periodRange, shiftPeriod } from "@/lib/dates";
import { formatValue, getMetrics, GROUPS } from "@/lib/metrics";
import { parseAnchor, parsePeriod, periodHref } from "@/lib/period-params";
import { computeStreaks, isLogged, summarize, toRecordMap } from "@/lib/stats";

const VIEWS = [
  { value: "week", label: "Week" },
  { value: "month", label: "Month" },
  { value: "year", label: "Year" },
] as const;
type View = (typeof VIEWS)[number]["value"];

export default function StatsPage({ searchParams }: PageProps<"/stats">) {
  return (
    <Page>
      <PageHeader title="Stats" />
      <Suspense fallback={<StatsSkeleton />}>
        <StatsContent searchParams={searchParams} />
      </Suspense>
    </Page>
  );
}

async function StatsContent({ searchParams }: { searchParams: PageProps<"/stats">["searchParams"] }) {
  const params = await searchParams;
  await connection();
  const today = logicalDate();
  const view = parsePeriod<View>(params.view, ["week", "month", "year"], "month");
  const anchor = parseAnchor(params.date, view, today);
  const { start, end } = periodRange(view, anchor);
  const dates = eachDay(start, end);
  const isCurrent = periodRange(view, today).start === start;
  const next = shiftPeriod(view, anchor, 1);

  // All-time records for streaks (a few hundred rows a year), plus the period's breakdowns.
  const [allRecords, spending, topPeople] = await Promise.all([
    getDayRecords(),
    getSpendingByCategory(start, end),
    getTopPeople(start, end),
  ]);
  const records = toRecordMap(allRecords);
  const firstDate = allRecords[0]?.date ?? null;
  const metrics = getMetrics();

  const elapsed = dates.filter((d) => d <= today);
  const loggedDays = elapsed.filter((d) => isLogged(metrics, records.get(d))).length;
  const logging = computeStreaks(
    (v) => v === true,
    (d) => (isLogged(metrics, records.get(d)) ? true : null),
    firstDate,
    today,
  );

  const tracked = metrics.filter((m) => summarize(m, records, dates, today).logged > 0);
  const untracked = metrics.filter((m) => !tracked.includes(m));

  const money = metrics.find((m) => m.id === "money");
  const moneyTotal = money ? summarize(money, records, dates, today).total : 0;
  const itemized = spending.reduce((sum, r) => sum + r.value, 0);
  const spendingRows =
    moneyTotal > itemized ? [...spending, { label: "Not split into items", value: moneyTotal - itemized }] : spending;

  const switchAnchor = isCurrent ? today : anchor;

  return (
    <>
      <PeriodControls
        views={[...VIEWS]}
        view={view}
        viewHrefs={{
          week: periodHref("/stats", "week", switchAnchor, today),
          month: periodHref("/stats", "month", switchAnchor, today),
          year: periodHref("/stats", "year", switchAnchor, today),
        }}
        label={periodLabel(view, anchor, today)}
        prevHref={periodHref("/stats", view, shiftPeriod(view, anchor, -1), today)}
        nextHref={next <= today ? periodHref("/stats", view, next, today) : null}
        currentHref={isCurrent ? null : periodHref("/stats", view, today, today)}
      />

      <Section title="Overview">
        <Card className="p-4">
          <StatRow>
            <StatTile label="Days logged" value={`${loggedDays}/${elapsed.length}`} />
            <StatTile label="Logging streak" value={`${logging.current} ${logging.current === 1 ? "day" : "days"}`} />
            <StatTile label="Longest streak" value={`${logging.best} ${logging.best === 1 ? "day" : "days"}`} />
          </StatRow>
        </Card>
      </Section>

      {!tracked.length && (
        <p className="mb-8 px-4 text-subhead text-label-2">
          Nothing logged in this period yet. Fill in a day on the Today tab and it shows up here.
        </p>
      )}

      {GROUPS.map((group) => {
        const groupMetrics = tracked.filter((m) => m.group === group);
        if (!groupMetrics.length) return null;
        return (
          <Section key={group} title={group}>
            <div className="space-y-3">
              {groupMetrics.map((metric) => (
                <MetricStatCard
                  key={metric.id}
                  metric={metric}
                  records={records}
                  period={view}
                  dates={dates}
                  start={start}
                  end={end}
                  today={today}
                  firstDate={firstDate}
                  extra={
                    metric.id === "money" ? (
                      <RankedBars
                        title="By category"
                        rows={spendingRows}
                        hue={metric.hue}
                        format={(v) => formatValue({ style: "rsd" }, v)}
                      />
                    ) : metric.id === "people" ? (
                      <RankedBars
                        title="Seen most"
                        rows={topPeople}
                        hue={metric.hue}
                        format={(v) => `${v} ${v === 1 ? "day" : "days"}`}
                      />
                    ) : undefined
                  }
                />
              ))}
            </div>
          </Section>
        );
      })}

      {untracked.length > 0 && tracked.length > 0 && (
        <p className="px-4 text-footnote text-label-2">
          Not logged in this period: {untracked.map((m) => m.label).join(", ")}.
        </p>
      )}
    </>
  );
}

function StatsSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading" className="animate-fade">
      <div className="mb-3 h-9 rounded-segment bg-fill" />
      <div className="mb-6 h-10 rounded-full bg-fill/60" />
      {[96, 280, 280].map((h, i) => (
        <div key={i} className="mb-6 rounded-card bg-surface" style={{ height: h }} />
      ))}
    </div>
  );
}

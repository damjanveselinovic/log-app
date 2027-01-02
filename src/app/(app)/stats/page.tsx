import { connection } from "next/server";
import { Suspense } from "react";
import { InsightsCard } from "@/components/stats/InsightsCard";
import { MetricStatSlide } from "@/components/stats/MetricStatSlide";
import { WeeklyRecap } from "@/components/stats/WeeklyRecap";
import { WrappedButton } from "@/components/wrapped/WrappedButton";
import { Card, Section } from "@/components/ui/Card";
import { SwipeCards } from "@/components/ui/SwipeCards";
import { Page, PageHeader } from "@/components/ui/Page";
import { PeriodControls } from "@/components/viz/PeriodControls";
import { RankedBars } from "@/components/viz/RankedBars";
import { StatRow, StatTile } from "@/components/viz/StatTile";
import { getAppSettings } from "@/lib/data/app-settings";
import { getAllOptionCounts, getDayRecords, getSpendingByCategory, getTopPeople } from "@/lib/data/records";
import { getTrackers } from "@/lib/data/trackers";
import { addDays, eachDay, logicalDate, periodLabel, periodRange, shiftPeriod } from "@/lib/dates";
import { computeInsights, weekStats } from "@/lib/insights";
import { formatValue, getMetrics, groupMetrics } from "@/lib/metrics";
import { parseAnchor, parsePeriod, periodHref } from "@/lib/period-params";
import { computeStreaks, isLogged, summarize, toRecordMap } from "@/lib/stats";
import { WRAPPED_MIN_DAYS, wrappedPeriod } from "@/lib/wrapped";

const VIEWS = [
  { value: "week", label: "Week" },
  { value: "month", label: "Month" },
  { value: "year", label: "Year" },
] as const;
type View = (typeof VIEWS)[number]["value"];

export default function StatsPage({ searchParams }: PageProps<"/stats">) {
  return (
    <Page wide>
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
  // The recap covers the last full week (Monday–Sunday) and the week before it.
  const lastWeek = addDays(periodRange("week", today).start, -7);
  const weekBefore = addDays(lastWeek, -7);

  // All in parallel: one round trip's wait, whatever the number of queries.
  // Multiple-choice trackers: which options were picked most this period (optionCounts).
  const [allRecords, spending, topPeople, trackers, settings, [lastTop], [beforeTop], optionCounts] =
    await Promise.all([
      getDayRecords(),
      getSpendingByCategory(start, end),
      getTopPeople(start, end),
      getTrackers(),
      getAppSettings(),
      getTopPeople(lastWeek, addDays(lastWeek, 6), 1),
      getTopPeople(weekBefore, addDays(weekBefore, 6), 1),
      getAllOptionCounts(start, end),
    ]);
  const records = toRecordMap(allRecords);
  const firstDate = allRecords[0]?.date ?? null;
  const metrics = getMetrics(trackers, settings.goals);

  const elapsed = dates.filter((d) => d <= today);
  const loggedDays = elapsed.filter((d) => isLogged(metrics, records.get(d))).length;
  const logging = computeStreaks(
    (v) => v === true,
    (d) => (isLogged(metrics, records.get(d)) ? true : null),
    firstDate,
    today,
  );

  const tracked = metrics.filter((m) => summarize(m, records, dates, today).logged > 0);
  // A group shows all its slides (e.g. Nutrition's four) once any of them has data.
  const allGroups = groupMetrics(metrics);
  const groups = allGroups.filter((g) => g.metrics.some((m) => tracked.includes(m)));
  const untracked = allGroups.filter((g) => !groups.includes(g)).flatMap((g) => g.metrics);

  const money = metrics.find((m) => m.id === "money");
  const moneyTotal = money ? summarize(money, records, dates, today).total : 0;
  const itemized = spending.reduce((sum, r) => sum + r.value, 0);
  const spendingRows =
    moneyTotal > itemized ? [...spending, { label: "Not split into items", value: moneyTotal - itemized }] : spending;

  const switchAnchor = isCurrent ? today : anchor;
  const yearAgo = addDays(today, -365);
  const insights = computeInsights(
    allRecords.filter((r) => r.date > yearAgo),
    settings.goals,
  );

  return (
    <>
      <div className="grid gap-x-4 md:grid-cols-2">
        <WeeklyRecap
          week={weekStats(allRecords, lastWeek, lastTop)}
          previous={weekStats(allRecords, weekBefore, beforeTop)}
          today={today}
        />
        <InsightsCard insights={insights} />
      </div>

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

      {view !== "week" && loggedDays >= WRAPPED_MIN_DAYS && (
        <WrappedButton period={wrappedPeriod(view, anchor, today)} soFar={isCurrent} />
      )}

      <Section title="Overview">
        <Card className="p-4">
          <StatRow>
            <StatTile label="Days logged" value={`${loggedDays}/${elapsed.length}`} note="days" />
            <StatTile label="Logging streak" value={logging.current} note={logging.current === 1 ? "day" : "days"} />
            <StatTile label="Longest streak" value={logging.best} note={logging.best === 1 ? "day" : "days"} />
          </StatRow>
        </Card>
      </Section>

      {!tracked.length && (
        <p className="mb-8 px-4 text-subhead text-label-2">
          Nothing logged in this period yet. Fill in a day on the Today tab and it shows up here.
        </p>
      )}

      {/*
        One swipeable card per group with data in this period; a slide per metric.
        Every card has its group heading, and cards stretch to their row (flex-col +
        SwipeCards flex-1), so two cards side by side start and end level.
      */}
      <div className="grid gap-x-4 md:grid-cols-2">
        {groups.map((g) => (
          <Section key={g.group} title={g.group} className="flex flex-col">
            <SwipeCards
              label={g.group}
              slides={g.metrics.map((m) => ({ id: m.id, label: m.label, hue: m.hue }))}
            >
              {g.metrics.map((metric) =>
                !tracked.includes(metric) ? (
                  <p key={metric.id} className="py-10 text-center text-subhead text-label-2">
                    No {metric.label.toLowerCase()} logged in this period.
                  </p>
                ) : (
                  <MetricStatSlide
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
                      ) : metric.tracker?.type === "multi_select" ? (
                        <RankedBars
                          title="Picked most"
                          rows={optionCounts.get(metric.tracker.id) ?? []}
                          hue={metric.hue}
                          format={(v) => `${v} ${v === 1 ? "day" : "days"}`}
                        />
                      ) : undefined
                    }
                  />
                ),
              )}
            </SwipeCards>
          </Section>
        ))}
      </div>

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

import { Card, Section } from "@/components/ui/Card";
import { DurationText } from "@/components/ui/Duration";
import { MIN_DAYS_PER_SIDE, type Insight } from "@/lib/insights";
import { hueVar, type HueName } from "@/lib/metrics";

const hueFor = (measure: string): HueName => (measure.startsWith("Money") ? "green" : "violet");

/**
 * Patterns in your own logs, each comparing two kinds of days. Shown only when
 * both sides have enough days; the footer says plainly that these aren't causes.
 */
export function InsightsCard({ insights }: { insights: Insight[] }) {
  return (
    <Section title="Insights" className="flex flex-col">
      {/* The note sits inside the card, so this card and the recap beside it line up. */}
      <Card divided className="flex flex-1 flex-col">
        {insights.length === 0 ? (
          <p className="p-4 text-subhead text-label-2">
            Not enough data to compare yet. Insights appear here as your logs grow, for example mood on gym days
            versus other days.
          </p>
        ) : (
          insights.map((insight) => <InsightRow key={insight.id} insight={insight} />)
        )}
        <p className="mt-auto px-4 py-3 text-footnote text-label-2">
          Patterns from the last 12 months of your logs. They show what tends to happen together, not that one thing
          causes another. Each needs at least {MIN_DAYS_PER_SIDE} days on both sides.
        </p>
      </Card>
    </Section>
  );
}

function InsightRow({ insight }: { insight: Insight }) {
  const hue = hueVar(hueFor(insight.measure));
  // 1–10 scales are drawn on their full scale; amounts from zero to the larger side.
  const max = insight.measure.includes("1–10") ? 10 : Math.max(...insight.sides.map((s) => s.value)) || 1;

  return (
    <div className="p-4">
      <p className="text-headline break-words">{insight.title}</p>
      <p className="mb-3 text-footnote text-label-2">{insight.measure}, average</p>
      <ul className="space-y-2.5">
        {insight.sides.map((side, i) => (
          <li key={side.label}>
            <div className="mb-1 flex flex-wrap items-baseline justify-between gap-x-3">
              <span className="text-subhead break-words">
                <DurationText text={side.label} />
                <span className="text-label-2">
                  {" "}
                  · {side.days} {side.days === 1 ? "day" : "days"}
                </span>
              </span>
              <span className="text-subhead font-semibold tabular-nums">{side.display}</span>
            </div>
            <div className="h-2 rounded-full bg-fill" aria-hidden>
              <div
                className="h-full rounded-full"
                style={{
                  width: `${Math.max(2, (side.value / max) * 100)}%`,
                  background: hue,
                  opacity: i === 0 ? 1 : 0.45,
                }}
              />
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

import { Card, Section } from "@/components/ui/Card";
import { ArrowDownIcon, ArrowUpIcon } from "@/components/ui/icons";
import { periodLabel } from "@/lib/dates";
import type { WeekStats } from "@/lib/insights";

const int = (v: number) => Math.round(v).toLocaleString("en-US");
const decimal = (v: number) => v.toFixed(1);

/** Last full week (Monday–Sunday) next to the week before it. */
export function WeeklyRecap({ week, previous, today }: { week: WeekStats; previous: WeekStats; today: string }) {
  if (week.daysLogged === 0 && previous.daysLogged === 0) return null;

  return (
    <Section title="Weekly recap" className="flex flex-col">
      <Card className="flex-1 p-4">
        <p className="text-headline break-words">{periodLabel("week", week.start, today)}</p>
        <p className="text-footnote break-words text-label-2">
          Compared with {periodLabel("week", previous.start, today)}
        </p>

        {week.daysLogged === 0 ? (
          <p className="mt-3 text-subhead text-label-2">Nothing was logged that week.</p>
        ) : (
          <>
            <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-4">
              <RecapTile
                label="Gym days"
                value={week.gymDays}
                before={previous.daysLogged ? previous.gymDays : null}
                format={String}
              />
              <RecapTile label="Average steps" value={week.avgSteps} before={previous.avgSteps} format={int} />
              <RecapTile label="Average mood" value={week.avgMood} before={previous.avgMood} format={decimal} />
              <RecapTile label="Spent (RSD)" value={week.spent} before={previous.spent} format={int} />
            </dl>

            <div className="mt-4 border-t border-separator pt-3">
              <p className="text-footnote text-label-2">Saw most</p>
              <p className="text-body break-words">
                {week.topPerson
                  ? `${week.topPerson.name} · ${week.topPerson.days} ${week.topPerson.days === 1 ? "day" : "days"}`
                  : "No one logged"}
              </p>
              {previous.topPerson && (
                <p className="text-footnote break-words text-label-2">
                  {previous.topPerson.name === week.topPerson?.name
                    ? "Also your most-seen the week before"
                    : `Week before: ${previous.topPerson.name} · ${previous.topPerson.days} ${previous.topPerson.days === 1 ? "day" : "days"}`}
                </p>
              )}
            </div>
          </>
        )}
      </Card>
    </Section>
  );
}

function RecapTile({
  label,
  value,
  before,
  format,
}: {
  label: string;
  value: number | null;
  before: number | null;
  format: (v: number) => string;
}) {
  const shown = value === null ? null : format(value);
  const was = before === null ? null : format(before);
  // Compare what is shown, so "7.2 vs 7.2" never reads as a change.
  const change = shown === null || was === null ? null : shown === was ? 0 : (value as number) > (before as number) ? 1 : -1;

  return (
    <div className="min-w-0">
      <dt className="text-footnote break-words text-label-2">{label}</dt>
      <dd className="text-title font-semibold tabular-nums">{shown ?? "–"}</dd>
      <dd className="flex items-center gap-1 text-footnote break-words text-label-2">
        {change === 1 && <ArrowUpIcon size={13} strokeWidth={2.4} className="shrink-0" />}
        {change === -1 && <ArrowDownIcon size={13} strokeWidth={2.4} className="shrink-0" />}
        <span className="min-w-0">
          {was === null
            ? "No data the week before"
            : change === 0
              ? "Same as the week before"
              : `${change === 1 ? "Up" : "Down"} from ${was}`}
        </span>
      </dd>
    </div>
  );
}

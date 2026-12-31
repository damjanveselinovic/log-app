import Link from "next/link";
import type { CSSProperties } from "react";
import { Card, Section } from "@/components/ui/Card";
import type { DayFields } from "@/lib/day";
import { hueVar, type HueName } from "@/lib/metrics";
import type { Goals } from "@/lib/settings";

/*
 * Three concentric rings (inspired by activity rings): steps, gym, nutrition.
 * They fill live from the day's draft. The legend beside them is the text
 * version of the same numbers, so the drawing itself is decorative.
 */

type Ring = { id: string; label: string; hue: HueName; progress: number; detail: string[]; done: boolean };

const n = (value: number) => value.toLocaleString("en-US");
const ratio = (value: number | null, goal: number) => (value === null || goal <= 0 ? 0 : Math.min(1, value / goal));

export function computeRings(fields: DayFields, goals: Goals): Ring[] {
  const { steps, gym, calories, proteinG } = fields;

  // Nutrition: calories and protein each count for half, capped at their goal.
  const nutrition = (ratio(calories, goals.calories) + ratio(proteinG, goals.proteinG)) / 2;
  const nutritionDetail =
    calories === null && proteinG === null
      ? ["Not logged yet"]
      : [
          `${calories === null ? "–" : n(calories)} / ${n(goals.calories)} kcal`,
          `${proteinG === null ? "–" : n(proteinG)} / ${n(goals.proteinG)} g protein`,
        ];

  return [
    {
      id: "steps",
      label: "Steps",
      hue: "blue",
      progress: ratio(steps, goals.steps),
      detail: [steps === null ? `Goal ${n(goals.steps)}` : `${n(steps)} / ${n(goals.steps)}`],
      done: steps !== null && steps >= goals.steps,
    },
    {
      id: "gym",
      label: "Gym",
      hue: "orange",
      progress: gym === true ? 1 : 0,
      detail: [gym === true ? "Done" : gym === false ? "Rest day" : "Not yet"],
      done: gym === true,
    },
    {
      id: "nutrition",
      label: "Nutrition",
      hue: "aqua",
      progress: nutrition,
      detail: nutritionDetail,
      done: nutrition >= 1,
    },
  ];
}

const SIZE = 112;
const STROKE = 13;
const GAP = 2.5;

export function ActivityRings({ fields, goals }: { fields: DayFields; goals: Goals }) {
  const rings = computeRings(fields, goals);
  const allDone = rings.every((r) => r.done);

  return (
    <Section
      title="Rings"
      action={
        <Link href="/settings/goals" className="text-footnote text-accent active:opacity-60">
          Edit goals
        </Link>
      }
    >
      <Card className="flex items-center gap-4 p-4">
        <svg
          width={SIZE}
          height={SIZE}
          viewBox={`0 0 ${SIZE} ${SIZE}`}
          aria-hidden
          className="size-24 shrink-0 -rotate-90 min-[360px]:size-28"
        >
          {rings.map((ring, i) => {
            const r = SIZE / 2 - STROKE / 2 - i * (STROKE + GAP);
            const color = hueVar(ring.hue);
            return (
              <g key={ring.id} style={{ "--ring": color } as CSSProperties}>
                <circle
                  cx={SIZE / 2}
                  cy={SIZE / 2}
                  r={r}
                  fill="none"
                  strokeWidth={STROKE}
                  className="stroke-[color-mix(in_srgb,var(--ring)_22%,transparent)]"
                />
                <circle
                  cx={SIZE / 2}
                  cy={SIZE / 2}
                  r={r}
                  fill="none"
                  strokeWidth={STROKE}
                  // Closed rings are seamless; round caps would overlap into a notch.
                  strokeLinecap={ring.progress >= 1 ? "butt" : "round"}
                  pathLength={100}
                  strokeDasharray="100 100"
                  // A zero-length round cap would still draw a dot: hide empty rings.
                  strokeOpacity={ring.progress > 0 ? 1 : 0}
                  className="stroke-(--ring) transition-[stroke-dashoffset] duration-1000 ease-apple motion-reduce:transition-none starting:[stroke-dashoffset:100]"
                  style={{ strokeDashoffset: 100 - ring.progress * 100 }}
                />
              </g>
            );
          })}
        </svg>

        <ul className="flex min-w-0 flex-1 flex-col gap-2">
          {rings.map((ring) => (
            <li key={ring.id} className="flex items-start gap-2.5">
              <span
                aria-hidden
                className="mt-1 size-3 shrink-0 rounded-full border-[3px]"
                style={{ borderColor: hueVar(ring.hue) }}
              />
              <span className="min-w-0">
                <span className="block text-subhead font-semibold">
                  {ring.label}
                  <span className="ml-1.5 font-normal text-label-2 tabular-nums">{Math.round(ring.progress * 100)}%</span>
                </span>
                {ring.detail.map((line) => (
                  <span key={line} className="block text-footnote break-words text-label-2 tabular-nums">
                    {line}
                  </span>
                ))}
              </span>
            </li>
          ))}
          {allDone && (
            <li className="text-footnote font-semibold text-label motion-safe:animate-pop">All rings closed. Nice!</li>
          )}
        </ul>
      </Card>
    </Section>
  );
}

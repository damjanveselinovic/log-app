/*
 * Achievements: milestones computed from your day records (nothing is stored).
 * Each family is a total ("50 gym days") or a streak ("7 gym days in a row");
 * a badge is earned on the first date its milestone was reached.
 * Client-safe.
 */

import { addDays } from "./dates";
import type { DayRecord } from "./metrics";
import type { Goals } from "./settings";

export type BadgeCategory = "gym" | "steps" | "logging" | "money" | "memories" | "photos";

export const CATEGORIES: { id: BadgeCategory; title: string }[] = [
  { id: "logging", title: "Logging" },
  { id: "gym", title: "Gym" },
  { id: "steps", title: "Steps" },
  { id: "money", title: "No-spend days" },
  { id: "memories", title: "Memories" },
  { id: "photos", title: "Photos" },
];

type Family = {
  id: string;
  category: BadgeCategory;
  kind: "total" | "streak" | "max";
  milestones: number[];
  /** Whether a day counts (null = the day wasn't answered: breaks streaks the same as false). */
  test: (day: DayRecord | undefined) => boolean;
  /** For "max": the day's amount. */
  amount?: (day: DayRecord) => number;
  title: (n: number) => string;
  describe: (n: number) => string;
  unit: (n: number) => string;
};

export type Achievement = {
  id: string;
  category: BadgeCategory;
  kind: Family["kind"];
  milestone: number;
  title: string;
  description: string;
  /** Your best so far toward the milestone (total, longest streak or largest day). */
  progress: number;
  unitLabel: string;
  earnedOn: string | null;
};

const days = (n: number) => (n === 1 ? "day" : "days");

function families(goals: Goals, isLogged: (d: DayRecord) => boolean): Family[] {
  const steps = goals.steps.toLocaleString("en-US");
  return [
    {
      id: "logging-streak",
      category: "logging",
      kind: "streak",
      milestones: [3, 7, 30, 100, 365],
      test: (d) => !!d && isLogged(d),
      title: (n) => `${n}-day logging streak`,
      describe: (n) => `Log something ${n} days in a row.`,
      unit: days,
    },
    {
      id: "logging-total",
      category: "logging",
      kind: "total",
      milestones: [1, 50, 200, 500],
      test: (d) => !!d && isLogged(d),
      title: (n) => (n === 1 ? "First day" : `${n} days logged`),
      describe: (n) => (n === 1 ? "Log your first day." : `Log ${n} days in total.`),
      unit: days,
    },
    {
      id: "gym-streak",
      category: "gym",
      kind: "streak",
      milestones: [2, 3, 5, 7],
      test: (d) => d?.gym === true,
      title: (n) => `${n} gym days in a row`,
      describe: (n) => `Go to the gym ${n} days in a row.`,
      unit: days,
    },
    {
      id: "gym-total",
      category: "gym",
      kind: "total",
      milestones: [1, 10, 25, 50, 100, 200],
      test: (d) => d?.gym === true,
      title: (n) => (n === 1 ? "First workout" : `${n} gym days`),
      describe: (n) => (n === 1 ? "Log your first gym day." : `Go to the gym on ${n} days in total.`),
      unit: days,
    },
    {
      id: "steps-total",
      category: "steps",
      kind: "total",
      milestones: [1, 10, 50, 100, 365],
      test: (d) => typeof d?.steps === "number" && d.steps >= goals.steps,
      title: (n) => (n === 1 ? "Goal reached" : `${n} step-goal days`),
      describe: (n) =>
        n === 1 ? `Walk ${steps} steps in a day.` : `Reach your ${steps}-step goal on ${n} days.`,
      unit: days,
    },
    {
      id: "steps-streak",
      category: "steps",
      kind: "streak",
      milestones: [3, 7, 14, 30],
      test: (d) => typeof d?.steps === "number" && d.steps >= goals.steps,
      title: (n) => `${n}-day step streak`,
      describe: (n) => `Reach your ${steps}-step goal ${n} days in a row.`,
      unit: days,
    },
    {
      id: "nospend-total",
      category: "money",
      kind: "total",
      milestones: [1, 10, 30, 100],
      test: (d) => d?.moneySpentRsd === 0,
      title: (n) => (n === 1 ? "First no-spend day" : `${n} no-spend days`),
      describe: (n) => (n === 1 ? "Spend nothing for a day." : `Spend nothing on ${n} days in total.`),
      unit: days,
    },
    {
      id: "nospend-streak",
      category: "money",
      kind: "streak",
      milestones: [2, 3, 5, 7],
      test: (d) => d?.moneySpentRsd === 0,
      title: (n) => `${n} no-spend days in a row`,
      describe: (n) => `Spend nothing ${n} days in a row.`,
      unit: days,
    },
    {
      id: "memories-total",
      category: "memories",
      kind: "total",
      milestones: [1, 10, 50, 100, 365],
      test: (d) => !!d?.memoryWritten,
      title: (n) => (n === 1 ? "First memory" : `${n} memories`),
      describe: (n) => (n === 1 ? "Write your first memory." : `Write a memory on ${n} days.`),
      unit: days,
    },
    {
      id: "memories-streak",
      category: "memories",
      kind: "streak",
      milestones: [7, 30],
      test: (d) => !!d?.memoryWritten,
      title: (n) => `${n}-day journal streak`,
      describe: (n) => `Write a memory ${n} days in a row.`,
      unit: days,
    },
    {
      id: "photos-total",
      category: "photos",
      kind: "total",
      milestones: [1, 10, 50, 100, 365],
      test: (d) => (d?.photoCount ?? 0) > 0,
      title: (n) => (n === 1 ? "First photo" : `${n} photo days`),
      describe: (n) => (n === 1 ? "Add your first photo." : `Add photos on ${n} days.`),
      unit: days,
    },
    {
      id: "photos-max",
      category: "photos",
      kind: "max",
      milestones: [5],
      test: () => false,
      amount: (d) => d.photoCount,
      title: () => "Photo dump",
      describe: (n) => `Add ${n} photos to a single day.`,
      unit: (n) => (n === 1 ? "photo" : "photos"),
    },
  ];
}

/**
 * Every badge, earned or not, in display order. Days are walked one by one
 * from the first record to today, so a day with nothing logged breaks a streak.
 */
export function computeAchievements(
  records: DayRecord[],
  goals: Goals,
  today: string,
  isLogged: (d: DayRecord) => boolean,
): Achievement[] {
  const byDate = new Map(records.map((r) => [r.date, r]));
  const list = families(goals, isLogged);
  const state = list.map(() => ({ total: 0, streak: 0, best: 0, earned: new Map<number, string>() }));

  const first = records[0]?.date;
  if (first) {
    for (let date = first; date <= today; date = addDays(date, 1)) {
      const day = byDate.get(date);
      list.forEach((family, i) => {
        const s = state[i];
        if (family.kind === "max") {
          const amount = day && family.amount ? family.amount(day) : 0;
          s.best = Math.max(s.best, amount);
        } else if (family.test(day)) {
          s.total++;
          s.streak++;
          s.best = Math.max(s.best, family.kind === "total" ? s.total : s.streak);
        } else {
          // Today not logged yet doesn't break a streak that is still running.
          s.streak = date === today ? s.streak : 0;
        }
        for (const m of family.milestones) if (s.best >= m && !s.earned.has(m)) s.earned.set(m, date);
      });
    }
  }

  return list.flatMap((family, i) =>
    family.milestones.map((milestone) => ({
      id: `${family.id}-${milestone}`,
      category: family.category,
      kind: family.kind,
      milestone,
      title: family.title(milestone),
      description: family.describe(milestone),
      progress: Math.min(state[i].best, milestone),
      unitLabel: family.unit(milestone),
      earnedOn: state[i].earned.get(milestone) ?? null,
    })),
  );
}

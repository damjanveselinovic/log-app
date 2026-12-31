"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Card, Section } from "@/components/ui/Card";
import { NumberInput } from "@/components/ui/NumberInput";
import { saveGoals } from "@/lib/actions/app-settings";
import { DEFAULT_GOALS, GOAL_LIMITS, type Goals } from "@/lib/settings";

const ROWS: { key: keyof Goals; label: string; ring: string }[] = [
  { key: "steps", label: "Steps", ring: "Steps ring" },
  { key: "calories", label: "Calories", ring: "Nutrition ring" },
  { key: "proteinG", label: "Protein", ring: "Nutrition ring" },
];

/** Daily goals for the rings on Today (steps also sets the Steps goal in Calendar and Stats). */
export function GoalsForm({ goals }: { goals: Goals }) {
  const router = useRouter();
  const [values, setValues] = useState<Record<keyof Goals, number | null>>(goals);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const outOfRange = ROWS.filter(({ key }) => {
    const v = values[key];
    return v === null || v < GOAL_LIMITS[key].min || v > GOAL_LIMITS[key].max;
  });

  const save = async () => {
    if (outOfRange.length > 0) return;
    setBusy(true);
    setError(null);
    try {
      const result = await saveGoals(values as Goals);
      if (!result.ok) return setError(result.error);
      router.push("/");
      router.refresh();
    } catch {
      setError("Couldn't save. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
    >
      <Section
        title="Daily goals"
        footer="Rings fill up as you log. Nutrition counts calories and protein half each. The steps goal is also used in Calendar and Stats."
      >
        <Card divided>
          {ROWS.map(({ key, label, ring }) => {
            const limits = GOAL_LIMITS[key];
            const invalid = outOfRange.some((r) => r.key === key);
            return (
              <label key={key} className="flex min-h-13 flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2">
                <span className="min-w-0 flex-1">
                  <span className="block text-body">{label}</span>
                  <span className={invalid ? "block text-footnote text-danger" : "block text-footnote text-label-2"}>
                    {invalid
                      ? `Between ${limits.min.toLocaleString("en-US")} and ${limits.max.toLocaleString("en-US")}`
                      : ring}
                  </span>
                </span>
                <span className="flex items-center gap-1.5 rounded-[0.5rem] bg-fill px-3 py-2">
                  <NumberInput
                    value={values[key]}
                    max={limits.max}
                    placeholder={String(DEFAULT_GOALS[key])}
                    onValueChange={(v) => setValues((all) => ({ ...all, [key]: v }))}
                    aria-invalid={invalid}
                    className="w-20"
                  />
                  <span className="text-body text-label-2">{limits.unit}</span>
                </span>
              </label>
            );
          })}
        </Card>
      </Section>

      {error && (
        <p role="alert" className="mb-4 px-4 text-footnote text-danger">
          {error}
        </p>
      )}

      <Button type="submit" size="lg" className="mb-4 w-full" disabled={busy || outOfRange.length > 0}>
        Save goals
      </Button>
      <Button
        variant="secondary"
        size="lg"
        className="mb-8 w-full"
        disabled={busy}
        onClick={() => setValues(DEFAULT_GOALS)}
      >
        Reset to defaults
      </Button>
    </form>
  );
}

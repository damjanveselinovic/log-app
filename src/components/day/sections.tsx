"use client";

import { useState } from "react";
import { Card, Section } from "@/components/ui/Card";
import { ChoicePills } from "@/components/ui/ChoicePills";
import { FieldRow, Unit } from "@/components/ui/FieldRow";
import { ChevronRightIcon } from "@/components/ui/icons";
import { NumberInput } from "@/components/ui/NumberInput";
import { ScalePicker } from "@/components/ui/ScalePicker";
import { Stepper } from "@/components/ui/Stepper";
import { cx } from "@/lib/cx";
import { formatTime } from "@/lib/dates";
import { LIMITS, nutritionSummary, type DayFields } from "@/lib/day";
import { DEBOUNCE, type DayStore } from "./day-store";

type SectionProps = { fields: DayFields; store: DayStore };

// ─── Mood & energy ───────────────────────────────────────────────────────────

function ScaleRow({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number | null;
  onChange: (value: number | null) => void;
}) {
  return (
    <div className="px-4 pt-3 pb-4">
      <div className="mb-2.5 flex items-baseline justify-between">
        <span className="text-body">{label}</span>
        <span className={cx("text-headline tabular-nums", value === null && "text-label-3")}>
          {value ?? "–"}
          <span className="text-footnote text-label-3"> / 10</span>
        </span>
      </div>
      <ScalePicker label={label} value={value} onChange={onChange} />
    </div>
  );
}

export function MoodSection({ fields, store }: SectionProps) {
  return (
    <Section title="Mood & Energy">
      <Card divided>
        <ScaleRow label="Mood" value={fields.mood} onChange={(mood) => store.setFields({ mood })} />
        <ScaleRow
          label="Energy"
          value={fields.energy}
          onChange={(energy) => store.setFields({ energy })}
        />
      </Card>
    </Section>
  );
}

// ─── Habits ──────────────────────────────────────────────────────────────────

export function HabitsSection({ fields, store }: SectionProps) {
  return (
    <Section title="Habits">
      <Card divided>
        <FieldRow label="Gym">
          <ChoicePills
            label="Gym"
            choices={[
              { value: false, label: "No" },
              { value: true, label: "Yes" },
            ]}
            value={fields.gym}
            onChange={(gym) => store.setFields({ gym })}
          />
        </FieldRow>
        <FieldRow label="Coffee" detail="cups">
          <Stepper
            label="coffee"
            value={fields.coffeeCups}
            max={LIMITS.coffeeCups}
            onChange={(coffeeCups) => store.setFields({ coffeeCups })}
          />
        </FieldRow>
      </Card>
    </Section>
  );
}

// ─── Nutrition ───────────────────────────────────────────────────────────────

const NUTRITION: { key: "calories" | "proteinG" | "carbsG" | "fatG"; label: string; unit: string; max: number }[] = [
  { key: "calories", label: "Calories", unit: "kcal", max: LIMITS.calories },
  { key: "proteinG", label: "Protein", unit: "g", max: LIMITS.macroG },
  { key: "carbsG", label: "Carbs", unit: "g", max: LIMITS.macroG },
  { key: "fatG", label: "Fat", unit: "g", max: LIMITS.macroG },
];

/** One collapsed card: a summary line that opens the four fields. */
export function NutritionSection({ fields, store }: SectionProps) {
  const [open, setOpen] = useState(false);
  const summary = nutritionSummary(fields);

  return (
    <Section title="Nutrition">
      <Card>
        <button
          type="button"
          aria-expanded={open}
          aria-controls="nutrition-fields"
          onClick={() => setOpen((o) => !o)}
          className="flex min-h-13 w-full items-center gap-3 px-4 py-2 text-left active:bg-fill"
        >
          <span className={cx("min-w-0 flex-1 text-body break-words", !summary && "text-label-3")}>
            {summary ?? "Calories, protein, carbs, fat"}
          </span>
          <ChevronRightIcon
            size={18}
            className={cx(
              "shrink-0 text-label-3 transition-transform duration-300 ease-apple",
              open && "rotate-90",
            )}
          />
        </button>

        {/* Animates height with the 0fr → 1fr grid trick; inert while closed so fields can't be tabbed to. */}
        <div
          id="nutrition-fields"
          inert={!open}
          className={cx(
            "grid transition-[grid-template-rows] duration-300 ease-apple",
            open ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
          )}
        >
          <div
            className={cx(
              "min-h-0 divide-y divide-separator overflow-hidden",
              open && "border-t border-separator",
            )}
          >
            {NUTRITION.map(({ key, label, unit, max }) => (
              <FieldRow key={key} label={label} htmlFor={`field-${key}`}>
                <NumberInput
                  id={`field-${key}`}
                  value={fields[key]}
                  max={max}
                  placeholder="–"
                  className="w-24"
                  onValueChange={(v) => store.setFields({ [key]: v }, DEBOUNCE.typing)}
                />
                <Unit>{unit}</Unit>
              </FieldRow>
            ))}
          </div>
        </div>
      </Card>
    </Section>
  );
}

// ─── Activity ────────────────────────────────────────────────────────────────

export function ActivitySection({
  fields,
  store,
  syncedAt,
}: SectionProps & { syncedAt: string | null }) {
  const minutes = fields.screenTimeMinutes;
  const hours = minutes === null ? null : Math.floor(minutes / 60);
  const mins = minutes === null ? null : minutes % 60;

  const setScreenTime = (h: number | null, m: number | null) => {
    const total = h === null && m === null ? null : (h ?? 0) * 60 + (m ?? 0);
    store.setFields(
      { screenTimeMinutes: total === null ? null : Math.min(LIMITS.screenTimeMinutes, total) },
      DEBOUNCE.typing,
    );
  };

  return (
    <Section
      title="Activity"
      footer={
        syncedAt
          ? `Synced from iPhone at ${formatTime(syncedAt)}. You can still edit these.`
          : "Filled in by the iPhone Shortcut, or enter them yourself."
      }
    >
      <Card divided>
        <FieldRow label="Steps" htmlFor="field-steps">
          <NumberInput
            id="field-steps"
            value={fields.steps}
            max={LIMITS.steps}
            placeholder="–"
            className="w-28"
            onValueChange={(steps) => store.setFields({ steps }, DEBOUNCE.typing)}
          />
        </FieldRow>
        <FieldRow label="Screen time" htmlFor="field-screen-h">
          <NumberInput
            id="field-screen-h"
            aria-label="Screen time hours"
            value={hours}
            max={24}
            placeholder="–"
            className="w-8"
            onValueChange={(h) => setScreenTime(h, mins)}
          />
          <Unit>h</Unit>
          <NumberInput
            aria-label="Screen time minutes"
            value={mins}
            max={59}
            placeholder="–"
            className="w-8"
            onValueChange={(m) => setScreenTime(hours, m)}
          />
          <Unit>min</Unit>
        </FieldRow>
      </Card>
    </Section>
  );
}

// ─── Memory ──────────────────────────────────────────────────────────────────

export function MemorySection({ fields, store }: SectionProps) {
  return (
    <Section title="Memory">
      <Card>
        <textarea
          aria-label="Memory"
          value={fields.memoryText ?? ""}
          maxLength={LIMITS.memoryText}
          placeholder="Something worth remembering about today…"
          onChange={(e) =>
            store.setFields({ memoryText: e.target.value === "" ? null : e.target.value }, DEBOUNCE.typing)
          }
          className="block min-h-28 w-full resize-none bg-transparent px-4 py-3 text-body text-label outline-none [field-sizing:content] placeholder:text-label-3"
        />
      </Card>
    </Section>
  );
}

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
import { Chip } from "@/components/ui/Chip";
import { DecimalInput } from "@/components/ui/DecimalInput";
import {
  LIMITS,
  nutritionSummary,
  workoutSummary,
  type DayFields,
  type SetInput,
  type TrackerDef,
  type TrackerValue,
} from "@/lib/day";
import { DEBOUNCE, type DayStore } from "./day-store";
import { PhotoField } from "./PhotoField";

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

export function HabitsSection({
  fields,
  store,
  workout,
  onOpenWorkout,
}: SectionProps & { workout: { sets: SetInput[] }[]; onOpenWorkout: () => void }) {
  const summary = workoutSummary(workout);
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
        {(fields.gym === true || workout.length > 0) && (
          <button
            type="button"
            onClick={onOpenWorkout}
            className="flex min-h-13 w-full items-center gap-3 px-4 py-2 text-left active:bg-fill"
          >
            <span className="min-w-0 flex-1">
              <span className="block text-body">Workout</span>
              <span className="block text-footnote break-words text-label-2">
                {summary ?? "Add exercises, sets and weights (optional)"}
              </span>
            </span>
            <ChevronRightIcon size={18} className="shrink-0 text-label-3" />
          </button>
        )}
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

// ─── Custom trackers ─────────────────────────────────────────────────────────

/** Every active custom tracker, each with the input its type calls for. Added in Settings. */
export function TrackersSection({
  trackers,
  values,
  store,
}: {
  trackers: TrackerDef[];
  values: Record<string, TrackerValue>;
  store: DayStore;
}) {
  if (!trackers.length) return null;

  return (
    <Section title="Trackers">
      <Card divided>
        {trackers.map((t) => {
          const value = values[String(t.id)] ?? null;
          const set = (v: TrackerValue | null, delay?: number) => store.setTracker(t.id, v, delay);

          switch (t.type) {
            case "boolean":
              return (
                <FieldRow key={t.id} label={t.name}>
                  <ChoicePills
                    label={t.name}
                    choices={[
                      { value: false, label: "No" },
                      { value: true, label: "Yes" },
                    ]}
                    value={typeof value === "boolean" ? value : null}
                    onChange={(v) => set(v)}
                  />
                </FieldRow>
              );
            case "scale":
              return (
                <ScaleRow
                  key={t.id}
                  label={t.name}
                  value={typeof value === "number" ? value : null}
                  onChange={(v) => set(v)}
                />
              );
            case "number":
              return (
                <FieldRow
                  key={t.id}
                  label={t.name}
                  detail={t.goal !== null ? `Goal ${t.goal}${t.unit ? ` ${t.unit}` : ""}` : undefined}
                  htmlFor={`tracker-${t.id}`}
                >
                  <DecimalInput
                    id={`tracker-${t.id}`}
                    value={typeof value === "number" ? value : null}
                    max={LIMITS.trackerNumber}
                    allowNegative
                    placeholder="–"
                    className="w-24"
                    onValueChange={(v) => set(v, DEBOUNCE.typing)}
                  />
                  {t.unit && <Unit>{t.unit}</Unit>}
                </FieldRow>
              );
            case "multi_select": {
              const picked = Array.isArray(value) ? value : [];
              // Hidden (archived) options still show when they were picked this day.
              const shown = t.options.filter((o) => !o.archived || picked.includes(o.id));
              return (
                <div key={t.id} className="px-4 py-3">
                  <p className="mb-2.5 text-body break-words">{t.name}</p>
                  {shown.length ? (
                    <div role="group" aria-label={t.name} className="flex flex-wrap gap-2">
                      {shown.map((o) => {
                        const on = picked.includes(o.id);
                        return (
                          <Chip
                            key={o.id}
                            selected={on}
                            onClick={() => {
                              const next = on ? picked.filter((id) => id !== o.id) : [...picked, o.id];
                              // Nothing picked = not filled in.
                              set(next.length ? next : null);
                            }}
                          >
                            {o.label}
                          </Chip>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="text-subhead text-label-2">Add options to this tracker in Settings.</p>
                  )}
                </div>
              );
            }
            case "text":
              return (
                <div key={t.id} className="px-4 py-3">
                  <label htmlFor={`tracker-${t.id}`} className="mb-1.5 block text-body break-words">
                    {t.name}
                  </label>
                  <textarea
                    id={`tracker-${t.id}`}
                    value={typeof value === "string" ? value : ""}
                    maxLength={LIMITS.trackerText}
                    rows={2}
                    placeholder="–"
                    onChange={(e) => set(e.target.value.trim() ? e.target.value : null, DEBOUNCE.typing)}
                    className="block w-full resize-none rounded-[0.625rem] bg-fill px-3 py-2 text-body text-label outline-none [field-sizing:content] placeholder:text-label-3"
                  />
                </div>
              );
          }
        })}
      </Card>
    </Section>
  );
}

// ─── Memory ──────────────────────────────────────────────────────────────────

export function MemorySection({
  fields,
  store,
  date,
  photo,
}: SectionProps & { date: string; photo: string | null }) {
  return (
    <Section title="Memory">
      <Card divided>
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
        <PhotoField date={date} initialPhoto={photo} />
      </Card>
    </Section>
  );
}

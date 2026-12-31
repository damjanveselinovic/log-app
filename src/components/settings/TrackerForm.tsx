"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Card, Section } from "@/components/ui/Card";
import { DecimalInput } from "@/components/ui/DecimalInput";
import { CheckIcon, PlusIcon, XIcon } from "@/components/ui/icons";
import {
  addTrackerOption,
  createTracker,
  deleteTracker,
  setTrackerArchived,
  updateTracker,
  updateTrackerOption,
} from "@/lib/actions/settings";
import { cx } from "@/lib/cx";
import { LIMITS, TRACKER_TYPES, type TrackerDef, type TrackerType } from "@/lib/day";
import { HUES, hueVar, type HueName } from "@/lib/metrics";

const fieldClass =
  "w-full min-w-0 bg-transparent text-body text-label outline-none placeholder:text-label-3";

/**
 * Create a custom tracker, or edit one. The type is fixed once created, because
 * saved values depend on it; everything else (name, unit, goal, color, options)
 * can change at any time.
 */
export function TrackerForm({ tracker, suggestedColor }: { tracker?: TrackerDef; suggestedColor: HueName }) {
  const router = useRouter();
  const editing = !!tracker;

  const [name, setName] = useState(tracker?.name ?? "");
  const [type, setType] = useState<TrackerType>(tracker?.type ?? "boolean");
  const [unit, setUnit] = useState(tracker?.unit ?? "");
  const [goal, setGoal] = useState<number | null>(tracker?.goal ?? null);
  const [color, setColor] = useState<HueName>((tracker?.color as HueName) ?? suggestedColor);
  const [newOptions, setNewOptions] = useState<string[]>(["", ""]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const save = async () => {
    setBusy(true);
    setError(null);
    const fields = { name, unit: unit || null, goal, color };
    try {
      const result = editing
        ? await updateTracker(tracker.id, fields)
        : await createTracker({ ...fields, type, options: newOptions.filter((o) => o.trim()) });
      if (!result.ok) return setError(result.error);
      router.push("/settings");
      router.refresh();
    } catch {
      setError("Couldn't save. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  };

  const archive = async (archived: boolean) => {
    if (!tracker) return;
    setBusy(true);
    const result = await setTrackerArchived(tracker.id, archived).catch(() => null);
    setBusy(false);
    if (!result?.ok) return setError(result?.error ?? "Couldn't save. Check your connection.");
    router.push("/settings");
    router.refresh();
  };

  const remove = async () => {
    if (!tracker) return;
    if (!window.confirm(`Delete “${tracker.name}” and every value you've logged for it? This can't be undone.`)) return;
    setBusy(true);
    const result = await deleteTracker(tracker.id).catch(() => null);
    setBusy(false);
    if (!result?.ok) return setError(result?.error ?? "Couldn't delete. Check your connection.");
    router.push("/settings");
    router.refresh();
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
    >
      <Section title="Name">
        <Card className="px-4 py-3">
          <input
            type="text"
            aria-label="Tracker name"
            value={name}
            maxLength={LIMITS.trackerName}
            placeholder="e.g. Reading, Water, Headache"
            autoCapitalize="sentences"
            autoComplete="off"
            autoFocus={!editing}
            onChange={(e) => setName(e.target.value)}
            className={fieldClass}
          />
        </Card>
      </Section>

      <Section
        title="Type"
        footer={editing ? "The type can't change after creating a tracker, because saved values depend on it." : undefined}
      >
        <Card divided>
          {(editing ? TRACKER_TYPES.filter((t) => t.value === type) : TRACKER_TYPES).map((t) => (
            <label
              key={t.value}
              className={cx("flex min-h-13 items-center gap-3 px-4 py-2", !editing && "active:bg-fill")}
            >
              <input
                type="radio"
                name="type"
                value={t.value}
                checked={type === t.value}
                disabled={editing}
                onChange={() => setType(t.value)}
                className="sr-only"
              />
              <span className="min-w-0 flex-1">
                <span className="block text-body">{t.label}</span>
                <span className="block text-footnote break-words text-label-2">{t.hint}</span>
              </span>
              <CheckIcon size={20} className={cx("shrink-0 text-accent", type !== t.value && "invisible")} />
            </label>
          ))}
        </Card>
      </Section>

      {type === "number" && (
        <Section title="Unit and goal" footer="The goal sets full color in the calendar and counts toward a streak.">
          <Card divided>
            <label className="flex min-h-13 items-center gap-3 px-4 py-2">
              <span className="w-16 shrink-0 text-body">Unit</span>
              <input
                type="text"
                value={unit}
                maxLength={LIMITS.trackerUnit}
                placeholder="e.g. pages, glasses, km"
                autoComplete="off"
                onChange={(e) => setUnit(e.target.value)}
                className={fieldClass}
              />
            </label>
            <label className="flex min-h-13 items-center gap-3 px-4 py-2">
              <span className="w-16 shrink-0 text-body">Goal</span>
              <DecimalInput
                value={goal}
                max={LIMITS.trackerNumber}
                allowNegative
                align="left"
                placeholder="Optional"
                onValueChange={setGoal}
                className="flex-1"
              />
            </label>
          </Card>
        </Section>
      )}

      {type === "multi_select" &&
        (editing ? (
          <OptionsEditor tracker={tracker} />
        ) : (
          <Section title="Options" footer="You can add, rename or hide options later.">
            <Card divided>
              {newOptions.map((option, i) => (
                <div key={i} className="flex min-h-13 items-center gap-2 px-4 py-1">
                  <input
                    type="text"
                    aria-label={`Option ${i + 1}`}
                    value={option}
                    maxLength={LIMITS.optionLabel}
                    placeholder={i === 0 ? "e.g. Running" : i === 1 ? "e.g. Cycling" : "Another option"}
                    autoComplete="off"
                    onChange={(e) => setNewOptions((list) => list.map((o, j) => (j === i ? e.target.value : o)))}
                    className={fieldClass}
                  />
                  {newOptions.length > 1 && (
                    <button
                      type="button"
                      aria-label={`Remove option ${i + 1}`}
                      onClick={() => setNewOptions((list) => list.filter((_, j) => j !== i))}
                      className="flex size-10 shrink-0 items-center justify-center rounded-full text-label-3 active:bg-fill"
                    >
                      <XIcon size={16} />
                    </button>
                  )}
                </div>
              ))}
              {newOptions.length < LIMITS.trackerOptions && (
                <button
                  type="button"
                  onClick={() => setNewOptions((list) => [...list, ""])}
                  className="flex min-h-13 w-full items-center gap-2 px-4 text-body text-accent active:bg-fill"
                >
                  <PlusIcon size={20} /> Add option
                </button>
              )}
            </Card>
          </Section>
        ))}

      <Section title="Color" footer="Used for this tracker's calendar squares and charts.">
        <Card className="px-4 py-3">
          <div role="radiogroup" aria-label="Color" className="flex flex-wrap gap-2">
            {HUES.map((hue) => (
              <button
                key={hue}
                type="button"
                role="radio"
                aria-checked={color === hue}
                aria-label={hue}
                onClick={() => setColor(hue)}
                className="flex size-11 items-center justify-center rounded-full active:scale-95"
              >
                <span
                  className={cx(
                    "flex size-8 items-center justify-center rounded-full",
                    color === hue && "ring-2 ring-label ring-offset-2 ring-offset-surface",
                  )}
                  style={{ background: hueVar(hue) }}
                />
              </button>
            ))}
          </div>
        </Card>
      </Section>

      {error && (
        <p role="alert" className="mb-4 px-4 text-footnote text-danger">
          {error}
        </p>
      )}

      <Button type="submit" size="lg" className="mb-8 w-full" disabled={busy || !name.trim()}>
        {editing ? "Save" : "Create tracker"}
      </Button>

      {editing && (
        <Section
          footer={
            tracker.archived
              ? "Deleting removes the tracker and all its values for good."
              : "Hidden trackers disappear from Today, Calendar and Stats. Their values are kept."
          }
        >
          <div className="flex flex-col gap-3">
            <Button variant="secondary" size="lg" disabled={busy} onClick={() => void archive(!tracker.archived)}>
              {tracker.archived ? "Show again" : "Hide tracker"}
            </Button>
            {tracker.archived && (
              <Button variant="destructive" size="lg" disabled={busy} onClick={() => void remove()}>
                Delete tracker
              </Button>
            )}
          </div>
        </Section>
      )}
    </form>
  );
}

/** Options of an existing multiple-choice tracker: changes save immediately. */
function OptionsEditor({ tracker }: { tracker: TrackerDef }) {
  const [options, setOptions] = useState(tracker.options);
  const [label, setLabel] = useState("");
  const [error, setError] = useState<string | null>(null);

  const add = async () => {
    if (!label.trim()) return;
    setError(null);
    const result = await addTrackerOption(tracker.id, label).catch(() => null);
    if (!result?.ok) return setError(result?.error ?? "Couldn't add. Check your connection.");
    const option = result.option;
    setOptions((list) =>
      list.some((o) => o.id === option.id) ? list.map((o) => (o.id === option.id ? option : o)) : [...list, option],
    );
    setLabel("");
  };

  const change = async (id: number, patch: { label?: string; archived?: boolean }) => {
    const before = options;
    setError(null);
    setOptions((list) => list.map((o) => (o.id === id ? { ...o, ...patch } : o)));
    const result = await updateTrackerOption(id, patch).catch(() => null);
    if (!result?.ok) {
      setOptions(before);
      setError(result?.error ?? "Couldn't save. Check your connection.");
      return false;
    }
    return true;
  };

  return (
    <Section title="Options" footer="Changes to options save right away. Hidden options stay on days where you picked them.">
      <Card divided>
        {options.map((o) => (
          <div key={`${o.id}-${o.label}`} className="flex min-h-13 items-center gap-2 px-4 py-1">
            <input
              type="text"
              aria-label={`Option ${o.label}`}
              defaultValue={o.label}
              maxLength={LIMITS.optionLabel}
              autoComplete="off"
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  e.currentTarget.blur();
                }
              }}
              onBlur={async (e) => {
                const input = e.currentTarget;
                const next = input.value.trim();
                if (!next || next === o.label) {
                  input.value = o.label;
                  return;
                }
                if (!(await change(o.id, { label: next }))) input.value = o.label;
              }}
              className={cx(fieldClass, o.archived && "text-label-3")}
            />
            <Button variant="plain" size="sm" className="shrink-0" onClick={() => void change(o.id, { archived: !o.archived })}>
              {o.archived ? "Restore" : "Hide"}
            </Button>
          </div>
        ))}
        {options.length < LIMITS.trackerOptions && (
          <div className="flex min-h-13 items-center gap-2 px-4 py-1">
            <input
              type="text"
              aria-label="New option"
              value={label}
              maxLength={LIMITS.optionLabel}
              placeholder="Add an option"
              autoComplete="off"
              onChange={(e) => setLabel(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  void add();
                }
              }}
              className={fieldClass}
            />
            <Button variant="secondary" size="sm" className="shrink-0" disabled={!label.trim()} onClick={() => void add()}>
              Add
            </Button>
          </div>
        )}
      </Card>
      {error && (
        <p role="alert" className="px-4 pt-2 text-footnote text-danger">
          {error}
        </p>
      )}
    </Section>
  );
}

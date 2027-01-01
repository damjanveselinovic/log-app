"use client";

import { useState } from "react";
import { Card, Section } from "@/components/ui/Card";
import { FieldRow, Unit } from "@/components/ui/FieldRow";
import { PlusIcon, XIcon } from "@/components/ui/icons";
import { DecimalInput } from "@/components/ui/DecimalInput";
import { NumberInput } from "@/components/ui/NumberInput";
import {
  LIMITS,
  formatRsd,
  toExpenseInputs,
  type CategoryOption,
  type DayDraft,
  type ExpenseDraft,
} from "@/lib/day";
import { eurToRsd, formatEur, formatRate, TRIP_LIMITS, type Trip } from "@/lib/trips";
import { DEBOUNCE, newExpenseKey, type DayStore } from "./day-store";

export function MoneySection({
  draft,
  store,
  categories,
  trip,
}: {
  draft: DayDraft;
  store: DayStore;
  categories: CategoryOption[];
  /** The trip this day belongs to: with a rate, money is entered in euros. */
  trip: Trip | null;
}) {
  const items = draft.expenses;
  const total = draft.fields.moneySpentRsd;
  const totalEur = draft.fields.moneySpentEur;
  const rate = trip?.eurRate ?? null;
  const totalFromItems = toExpenseInputs(items).length > 0;
  const [newestKey, setNewestKey] = useState<string | null>(null);

  const update = (key: string, change: Partial<ExpenseDraft>, delay: number = DEBOUNCE.typing) =>
    store.setExpenses(
      items.map((item) => (item.key === key ? { ...item, ...change } : item)),
      delay,
    );

  const addItem = () => {
    const key = newExpenseKey();
    setNewestKey(key);
    store.setExpenses([...items, { key, amountRsd: null, amountEur: null, categoryId: null, note: "" }]);
  };

  return (
    <Section
      title="Money"
      footer={
        [
          rate !== null && trip && `On ${trip.name}, amounts are in euros (${formatRate(rate)}). Stats count them in dinars.`,
          totalFromItems && "The total is the sum of the items.",
        ]
          .filter(Boolean)
          .join(" ") || undefined
      }
    >
      <Card divided>
        <FieldRow
          label="Spent"
          htmlFor={totalFromItems ? undefined : "field-money"}
          detail={
            rate === null
              ? undefined
              : totalEur !== null
                ? `≈ ${formatRsd(total ?? 0)}`
                : total !== null
                  ? totalFromItems
                    ? "Some items are in dinars"
                    : `${formatRsd(total)}, entered in dinars`
                  : undefined
          }
        >
          {totalFromItems ? (
            <span className="text-headline tabular-nums">
              {rate !== null && totalEur !== null ? formatEur(totalEur) : formatRsd(total ?? 0)}
            </span>
          ) : rate !== null ? (
            <>
              <DecimalInput
                id="field-money"
                value={totalEur}
                max={TRIP_LIMITS.moneyEur}
                placeholder="–"
                className="w-32"
                onValueChange={(moneySpentEur) =>
                  store.setFields(
                    { moneySpentEur, moneySpentRsd: moneySpentEur === null ? null : eurToRsd(moneySpentEur, rate) },
                    DEBOUNCE.typing,
                  )
                }
              />
              <Unit>EUR</Unit>
            </>
          ) : (
            <>
              <NumberInput
                id="field-money"
                value={total}
                max={LIMITS.moneyRsd}
                placeholder="–"
                className="w-32"
                onValueChange={(moneySpentRsd) =>
                  store.setFields({ moneySpentRsd, moneySpentEur: null }, DEBOUNCE.typing)
                }
              />
              <Unit>RSD</Unit>
            </>
          )}
        </FieldRow>

        {items.map((item) => (
          <ExpenseRow
            key={item.key}
            item={item}
            categories={categories}
            rate={rate}
            autoFocus={item.key === newestKey}
            onChange={(change, delay) => update(item.key, change, delay)}
            onRemove={() =>
              store.setExpenses(
                items.filter((i) => i.key !== item.key),
                DEBOUNCE.tap,
              )
            }
          />
        ))}

        {items.length < LIMITS.expenseItems && (
          <button
            type="button"
            onClick={addItem}
            className="flex min-h-13 w-full items-center gap-2 px-4 text-body text-accent active:bg-fill"
          >
            <PlusIcon size={20} />
            {items.length ? "Add item" : "Split into items"}
          </button>
        )}
      </Card>
    </Section>
  );
}

function ExpenseRow({
  item,
  categories,
  rate,
  autoFocus,
  onChange,
  onRemove,
}: {
  item: ExpenseDraft;
  categories: CategoryOption[];
  /** The trip's rate: amounts are then entered in euros. */
  rate: number | null;
  autoFocus: boolean;
  onChange: (change: Partial<ExpenseDraft>, delay?: number) => void;
  onRemove: () => void;
}) {
  const category = categories.find((c) => c.id === item.categoryId);
  // On a trip, in euros, except an item already entered in dinars (before the trip existed).
  const inEuros = rate !== null && (item.amountEur !== null || item.amountRsd === null);

  return (
    <div className="space-y-2 px-4 py-3">
      <div className="flex items-center gap-2">
        <label className="flex h-10 w-36 shrink-0 items-center gap-1.5 rounded-[0.625rem] bg-fill px-3">
          {inEuros ? (
            <DecimalInput
              aria-label="Amount in euros"
              value={item.amountEur}
              max={TRIP_LIMITS.moneyEur}
              placeholder="Amount"
              align="left"
              autoFocus={autoFocus}
              className="w-full"
              onValueChange={(amountEur) =>
                onChange({ amountEur, amountRsd: amountEur === null ? null : eurToRsd(amountEur, rate) })
              }
            />
          ) : (
            <NumberInput
              aria-label="Amount"
              value={item.amountRsd}
              max={LIMITS.moneyRsd}
              placeholder="Amount"
              align="left"
              autoFocus={autoFocus}
              className="w-full"
              onValueChange={(amountRsd) => onChange({ amountRsd, amountEur: null })}
            />
          )}
          <span className="text-footnote text-label-2">{inEuros ? "EUR" : "RSD"}</span>
        </label>

        <div className="relative h-10 min-w-0 flex-1">
          <span
            aria-hidden
            className="pointer-events-none absolute top-1/2 left-3 size-2.5 -translate-y-1/2 rounded-full"
            style={{ background: category?.color ?? "var(--label-3)" }}
          />
          <select
            aria-label="Category"
            value={item.categoryId ?? ""}
            onChange={(e) =>
              onChange(
                { categoryId: e.target.value ? Number(e.target.value) : null },
                DEBOUNCE.tap,
              )
            }
            className="h-full w-full appearance-none truncate rounded-[0.625rem] bg-fill pr-3 pl-8 text-subhead text-label outline-none"
          >
            <option value="">No category</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          aria-label="Remove item"
          onClick={onRemove}
          className="flex size-10 shrink-0 items-center justify-center rounded-full text-label-3 active:bg-fill active:text-danger"
        >
          <XIcon size={18} />
        </button>
      </div>

      <div className="flex items-center gap-3">
        <input
          type="text"
          aria-label="Note"
          value={item.note}
          maxLength={LIMITS.expenseNote}
          placeholder="Note (optional)"
          enterKeyHint="done"
          onChange={(e) => onChange({ note: e.target.value })}
          onKeyDown={(e) => {
            if (e.key === "Enter") e.currentTarget.blur();
          }}
          className="min-w-0 flex-1 bg-transparent px-1 text-subhead text-label outline-none placeholder:text-label-3"
        />
        {inEuros && item.amountRsd !== null && (
          <span className="shrink-0 text-footnote tabular-nums text-label-2">≈ {formatRsd(item.amountRsd)}</span>
        )}
      </div>
    </div>
  );
}

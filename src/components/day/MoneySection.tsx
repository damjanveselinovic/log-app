"use client";

import { useState } from "react";
import { Card, Section } from "@/components/ui/Card";
import { FieldRow, Unit } from "@/components/ui/FieldRow";
import { PlusIcon, XIcon } from "@/components/ui/icons";
import { NumberInput } from "@/components/ui/NumberInput";
import {
  LIMITS,
  formatRsd,
  toExpenseInputs,
  type CategoryOption,
  type DayDraft,
  type ExpenseDraft,
} from "@/lib/day";
import { DEBOUNCE, newExpenseKey, type DayStore } from "./day-store";

export function MoneySection({
  draft,
  store,
  categories,
}: {
  draft: DayDraft;
  store: DayStore;
  categories: CategoryOption[];
}) {
  const items = draft.expenses;
  const total = draft.fields.moneySpentRsd;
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
    store.setExpenses([...items, { key, amountRsd: null, categoryId: null, note: "" }]);
  };

  return (
    <Section
      title="Money"
      footer={totalFromItems ? "The total is the sum of the items." : undefined}
    >
      <Card divided>
        <FieldRow label="Spent" htmlFor={totalFromItems ? undefined : "field-money"}>
          {totalFromItems ? (
            <span className="text-headline tabular-nums">{formatRsd(total ?? 0)}</span>
          ) : (
            <>
              <NumberInput
                id="field-money"
                value={total}
                max={LIMITS.moneyRsd}
                placeholder="–"
                className="w-32"
                onValueChange={(moneySpentRsd) =>
                  store.setFields({ moneySpentRsd }, DEBOUNCE.typing)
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
  autoFocus,
  onChange,
  onRemove,
}: {
  item: ExpenseDraft;
  categories: CategoryOption[];
  autoFocus: boolean;
  onChange: (change: Partial<ExpenseDraft>, delay?: number) => void;
  onRemove: () => void;
}) {
  const category = categories.find((c) => c.id === item.categoryId);

  return (
    <div className="space-y-2 px-4 py-3">
      <div className="flex items-center gap-2">
        <label className="flex h-10 w-36 shrink-0 items-center gap-1.5 rounded-[0.625rem] bg-fill px-3">
          <NumberInput
            aria-label="Amount"
            value={item.amountRsd}
            max={LIMITS.moneyRsd}
            placeholder="Amount"
            align="left"
            autoFocus={autoFocus}
            className="w-full"
            onValueChange={(amountRsd) => onChange({ amountRsd })}
          />
          <span className="text-footnote text-label-2">RSD</span>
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
        className="w-full bg-transparent px-1 text-subhead text-label outline-none placeholder:text-label-3"
      />
    </div>
  );
}

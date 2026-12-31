"use client";

import { useState } from "react";
import { Card, Section } from "@/components/ui/Card";
import { Chip } from "@/components/ui/Chip";
import { FieldRow } from "@/components/ui/FieldRow";
import { PlusIcon } from "@/components/ui/icons";
import { Switch } from "@/components/ui/Switch";
import { createPerson } from "@/lib/actions/day";
import { LIMITS, type DayDraft, type PersonOption } from "@/lib/day";
import type { DayStore } from "./day-store";

export function SocialSection({
  draft,
  store,
  initialPeople,
}: {
  draft: DayDraft;
  store: DayStore;
  initialPeople: PersonOption[];
}) {
  const [peopleList, setPeopleList] = useState(initialPeople);
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selected = new Set(draft.peopleIds);
  // Archived people stay hidden unless they're already part of this day.
  const visible = peopleList.filter((p) => !p.archived || selected.has(p.id));

  const toggle = (id: number) =>
    store.setPeople(
      selected.has(id) ? draft.peopleIds.filter((p) => p !== id) : [...draft.peopleIds, id],
    );

  const closeAdd = () => {
    setAdding(false);
    setName("");
    setError(null);
  };

  const submit = async () => {
    const trimmed = name.trim();
    if (!trimmed) return closeAdd();
    setBusy(true);
    setError(null);
    try {
      const result = await createPerson(trimmed);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      const person = result.person;
      setPeopleList((list) =>
        list.some((p) => p.id === person.id)
          ? list.map((p) => (p.id === person.id ? person : p))
          : [...list, person],
      );
      // Read the current selection: it may have changed while the request was in flight.
      const current = store.getSnapshot().draft.peopleIds;
      if (!current.includes(person.id)) store.setPeople([...current, person.id]);
      closeAdd();
    } catch {
      setError("Couldn't add that person. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Section title="Social">
      <Card divided>
        <div className="px-4 py-3">
          <p className="mb-2.5 text-body">Who I saw</p>
          <div className="flex flex-wrap gap-2">
            {visible.map((person) => (
              <Chip
                key={person.id}
                selected={selected.has(person.id)}
                onClick={() => toggle(person.id)}
              >
                {person.name}
              </Chip>
            ))}

            {adding ? (
              <form
                className="flex"
                onSubmit={(e) => {
                  e.preventDefault();
                  void submit();
                }}
              >
                <input
                  type="text"
                  aria-label="New person's name"
                  value={name}
                  maxLength={LIMITS.personName}
                  placeholder="Name"
                  enterKeyHint="done"
                  autoCapitalize="words"
                  autoComplete="off"
                  autoFocus
                  disabled={busy}
                  onChange={(e) => setName(e.target.value)}
                  onBlur={() => {
                    if (!name.trim()) closeAdd();
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Escape") closeAdd();
                  }}
                  className="h-9 w-40 rounded-full bg-fill px-4 text-subhead text-label outline-none ring-accent focus:ring-2"
                />
              </form>
            ) : (
              <Chip onClick={() => setAdding(true)} className="flex items-center gap-1 text-accent">
                <PlusIcon size={16} />
                {visible.length ? "Add" : "Add person"}
              </Chip>
            )}
          </div>
          {error && (
            <p role="alert" className="mt-2 text-footnote text-danger">
              {error}{" "}
              <button type="button" className="font-semibold underline" onClick={() => void submit()}>
                Retry
              </button>
            </p>
          )}
        </div>

        <FieldRow label="Chilled at home">
          <Switch
            label="Chilled at home"
            checked={draft.fields.chilledAtHome}
            onChange={(chilledAtHome) => store.setFields({ chilledAtHome })}
          />
        </FieldRow>
      </Card>
    </Section>
  );
}

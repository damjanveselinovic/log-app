"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Card, Section } from "@/components/ui/Card";
import { DecimalInput } from "@/components/ui/DecimalInput";
import { Unit } from "@/components/ui/FieldRow";
import { createTrip, deleteTrip, updateTrip } from "@/lib/actions/trips";
import { addDays, isIsoDate } from "@/lib/dates";
import { formatTripLength, TRIP_LIMITS, type Trip } from "@/lib/trips";

const dateClass =
  "h-9 min-w-0 rounded-lg bg-fill px-3 text-body text-label tabular-nums outline-none focus:ring-2 focus:ring-accent/60";

/** Create a trip or edit one: name, dates (future ones too) and the euro exchange rate. */
export function TripForm({
  trip,
  today,
  suggestedRate,
}: {
  trip?: Trip;
  today: string;
  /** Prefills a new trip's rate (the latest trip's). */
  suggestedRate?: number | null;
}) {
  const router = useRouter();
  const editing = !!trip;
  const [name, setName] = useState(trip?.name ?? "");
  const [startDate, setStartDate] = useState(trip?.startDate ?? today);
  const [endDate, setEndDate] = useState(trip?.endDate ?? addDays(today, 2));
  const [eurRate, setEurRate] = useState<number | null>(trip ? trip.eurRate : (suggestedRate ?? null));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const validDates = isIsoDate(startDate) && isIsoDate(endDate) && endDate >= startDate;

  const save = async () => {
    setBusy(true);
    setError(null);
    const input = { name, startDate, endDate, eurRate };
    try {
      const result = editing ? await updateTrip(trip.id, input) : await createTrip(input);
      if (!result.ok) return setError(result.error);
      router.push(editing ? `/trips/${trip.id}` : "/trips");
      router.refresh();
    } catch {
      setError("Couldn't save the trip. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!trip) return;
    if (!window.confirm(`Delete “${trip.name}”? Money you logged on it stays as it is.`)) return;
    setBusy(true);
    const result = await deleteTrip(trip.id).catch(() => null);
    setBusy(false);
    if (!result?.ok) return setError(result?.error ?? "Couldn't delete the trip. Check your connection.");
    router.push("/trips");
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
            aria-label="Trip name"
            value={name}
            maxLength={TRIP_LIMITS.name}
            placeholder="e.g. Paris"
            autoCapitalize="words"
            autoComplete="off"
            autoFocus={!editing}
            onChange={(e) => setName(e.target.value)}
            className="w-full min-w-0 bg-transparent text-body text-label outline-none placeholder:text-label-3"
          />
        </Card>
      </Section>

      <Section
        title="Dates"
        footer={validDates ? `${formatTripLength({ startDate, endDate })}. These days are marked in the Calendar.` : "The trip can't end before it starts."}
      >
        <Card divided>
          <label className="flex min-h-13 items-center gap-3 px-4 py-2">
            <span className="min-w-0 flex-1 text-body">Starts</span>
            <input
              type="date"
              required
              value={startDate}
              onChange={(e) => {
                const value = e.target.value;
                setStartDate(value);
                // Moving the start past the end moves the end along, keeping the length.
                if (isIsoDate(value) && isIsoDate(endDate) && value > endDate) setEndDate(value);
              }}
              className={dateClass}
            />
          </label>
          <label className="flex min-h-13 items-center gap-3 px-4 py-2">
            <span className="min-w-0 flex-1 text-body">Ends</span>
            <input
              type="date"
              required
              value={endDate}
              min={startDate}
              onChange={(e) => setEndDate(e.target.value)}
              className={dateClass}
            />
          </label>
        </Card>
      </Section>

      <Section
        title="Money"
        footer="On the trip's days, amounts are entered in euros and also saved in dinars at this rate, so stats stay in RSD. Leave it empty for a trip where you pay in dinars."
      >
        <Card>
          <label className="flex min-h-13 items-center gap-3 px-4 py-2">
            <span className="min-w-0 flex-1">
              <span className="block text-body">Exchange rate</span>
              <span className="block text-footnote text-label-2">Dinars for 1 euro</span>
            </span>
            <DecimalInput
              aria-label="Dinars for 1 euro"
              value={eurRate}
              max={TRIP_LIMITS.maxRate}
              decimals={4}
              placeholder="117.2"
              className="w-24"
              onValueChange={setEurRate}
            />
            <Unit>RSD</Unit>
          </label>
        </Card>
      </Section>

      {error && (
        <p role="alert" className="mb-4 px-4 text-footnote text-danger">
          {error}
        </p>
      )}

      <Button type="submit" size="lg" className="w-full" disabled={busy || !name.trim() || !validDates}>
        {busy ? "Saving…" : editing ? "Save" : "Create Trip"}
      </Button>

      {editing && (
        <Button variant="destructive" size="lg" className="mt-3 w-full" disabled={busy} onClick={() => void remove()}>
          Delete Trip
        </Button>
      )}
    </form>
  );
}

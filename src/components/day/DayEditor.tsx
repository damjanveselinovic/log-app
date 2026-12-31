"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { ErrorToast } from "@/components/ui/Toast";
import { saveDay } from "@/lib/actions/day";
import type { DayEditorData } from "@/lib/data/day";
import { DayHeader } from "./DayHeader";
import { DayStore } from "./day-store";
import { MoneySection } from "./MoneySection";
import {
  ActivitySection,
  HabitsSection,
  MemorySection,
  MoodSection,
  NutritionSection,
} from "./sections";
import { SocialSection } from "./SocialSection";

/** The whole day form. Every change saves itself. Mount with key={date}. */
export function DayEditor({
  date,
  today,
  data,
}: {
  date: string;
  today: string;
  data: DayEditorData;
}) {
  const [store] = useState(() => new DayStore(date, data.draft, saveDay));
  const state = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getServerSnapshot);
  const { draft } = state;

  useEffect(() => {
    store.restoreUnsaved();

    const flush = () => void store.flush();
    const onVisibility = () => {
      if (document.visibilityState === "hidden") flush();
    };
    window.addEventListener("online", flush);
    window.addEventListener("pagehide", flush);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("online", flush);
      window.removeEventListener("pagehide", flush);
      document.removeEventListener("visibilitychange", onVisibility);
      // Leaving the day (or the tab): send whatever is still waiting for its debounce.
      flush();
    };
  }, [store]);

  return (
    <>
      <DayHeader date={date} today={today} save={state} />

      <MoodSection fields={draft.fields} store={store} />
      <HabitsSection fields={draft.fields} store={store} />
      <NutritionSection fields={draft.fields} store={store} />
      <MoneySection draft={draft} store={store} categories={data.categories} />
      <SocialSection draft={draft} store={store} initialPeople={data.people} />
      <ActivitySection fields={draft.fields} store={store} syncedAt={data.syncedAt} />
      <MemorySection fields={draft.fields} store={store} />

      {state.status === "error" && (
        <ErrorToast
          message={state.error ?? "Your changes weren't saved."}
          actionLabel="Retry"
          onAction={() => void store.flush()}
        />
      )}
    </>
  );
}

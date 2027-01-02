"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { RecapCards, type RecapOffer } from "@/components/story/RecapCards";
import { ErrorToast } from "@/components/ui/Toast";
import { saveDay } from "@/lib/actions/day";
import type { DayEditorData } from "@/lib/data/day";
import type { ExerciseOption } from "@/lib/day";
import type { Goals } from "@/lib/settings";
import { ActivityRings } from "./ActivityRings";
import { DayHeader, type AvatarBadge } from "./DayHeader";
import { DayStore } from "./day-store";
import { MoneySection } from "./MoneySection";
import {
  ActivitySection,
  HabitsSection,
  MemorySection,
  MoodSection,
  NutritionSection,
  TrackersSection,
} from "./sections";
import { SocialSection } from "./SocialSection";
// The workout sheet loads on demand (and is fetched in the background once the page is idle).
const WorkoutSheet = dynamic(() => import("./WorkoutSheet").then((m) => m.WorkoutSheet), { ssr: false });

/** The whole day form. Every change saves itself. Mount with key={date}. */
export function DayEditor({
  date,
  today,
  data,
  goals,
  avatar,
  offers,
}: {
  date: string;
  today: string;
  data: DayEditorData;
  goals: Goals;
  avatar: AvatarBadge;
  /** "Your recap is ready" cards (Today only). */
  offers: RecapOffer[];
}) {
  const [store] = useState(() => new DayStore(date, data.draft, saveDay));
  const state = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getServerSnapshot);
  const { draft } = state;

  // The workout editor is a full-screen sheet on top of this page (same store,
  // so Today's summary is always current). New exercises join the local list.
  const [workoutOpen, setWorkoutOpen] = useState(false);
  const [exercises, setExercises] = useState(data.exercises);
  const workoutOpener = useRef<HTMLElement | null>(null);
  const openWorkout = () => {
    workoutOpener.current = document.activeElement as HTMLElement | null;
    setWorkoutOpen(true);
  };
  const closeWorkout = useCallback(() => {
    setWorkoutOpen(false);
    void store.flush();
    workoutOpener.current?.focus();
  }, [store]);
  const addExercise = (exercise: ExerciseOption) =>
    setExercises((list) => (list.some((e) => e.id === exercise.id) ? list : [...list, exercise]));

  useEffect(() => {
    // Fetch the workout sheet's code once the page is idle, so opening it is instant.
    const preload = () => void import("./WorkoutSheet");
    if (typeof window.requestIdleCallback === "function") {
      const id = window.requestIdleCallback(preload, { timeout: 3000 });
      return () => window.cancelIdleCallback(id);
    }
    const id = window.setTimeout(preload, 1500); // Safari has no requestIdleCallback
    return () => window.clearTimeout(id);
  }, []);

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
      <DayHeader date={date} today={today} save={state} avatar={avatar} trip={data.trip} />
      {offers.length > 0 && <RecapCards offers={offers} />}

      <ActivityRings fields={draft.fields} goals={goals} />

      <MoodSection fields={draft.fields} store={store} />
      <HabitsSection fields={draft.fields} store={store} workout={draft.workout} onOpenWorkout={openWorkout} />
      <NutritionSection fields={draft.fields} store={store} />
      <MoneySection draft={draft} store={store} categories={data.categories} trip={data.trip} />
      <SocialSection draft={draft} store={store} initialPeople={data.people} />
      <ActivitySection fields={draft.fields} store={store} syncedAt={data.syncedAt} />
      <TrackersSection trackers={data.trackers} values={draft.trackers} store={store} />
      <MemorySection fields={draft.fields} store={store} date={date} photos={data.photos} />

      {workoutOpen && (
        <WorkoutSheet
          date={date}
          today={today}
          workout={draft.workout}
          exercises={exercises}
          store={store}
          onExerciseCreated={addExercise}
          onClose={closeWorkout}
        />
      )}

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

import { after } from "next/server";
import { Suspense } from "react";
import { avatarDataUri } from "@/lib/avatar";
import { getAppSettings } from "@/lib/data/app-settings";
import { getDayEditorData, getOnThisDay } from "@/lib/data/day";
import { getFunFacts, prepareNextDayFacts } from "@/lib/server/fun-facts";
import { AVATAR_BACKGROUNDS } from "@/lib/settings";
import { DayEditor } from "./DayEditor";
import { FunFactCard } from "./FunFactCard";
import { OnThisDayCard } from "./OnThisDayCard";

/** Loads one day and renders its editor. Used by "/" (today) and "/day/[date]". */
export async function DayView({ date, today }: { date: string; today: string }) {
  const [data, settings] = await Promise.all([getDayEditorData(date), getAppSettings()]);
  const avatar = { src: avatarDataUri(settings.avatar), background: AVATAR_BACKGROUNDS[settings.avatar.background] };

  return (
    <>
      {/*
        Keyed by the sync time too: when the Shortcut syncs while the app is in the
        background, the refresh on return remounts the editor with the new values.
      */}
      <DayEditor
        key={`${date}|${data.syncedAt ?? ""}`}
        date={date}
        today={today}
        data={data}
        goals={settings.goals}
        avatar={avatar}
      />
      {/* Both stream in after the form and render nothing when empty or unavailable. */}
      <Suspense fallback={null}>
        <OnThisDay date={date} today={today} />
      </Suspense>
      <Suspense fallback={null}>
        <FunFact date={date} today={today} />
      </Suspense>
    </>
  );
}

async function OnThisDay({ date, today }: { date: string; today: string }) {
  return <OnThisDayCard memories={await getOnThisDay(date)} today={today} />;
}

async function FunFact({ date, today }: { date: string; today: string }) {
  const facts = await getFunFacts(date);
  // After the response: store tomorrow's facts, so the next day never waits on Wikipedia.
  if (date === today) after(() => prepareNextDayFacts(date));
  return facts.length > 0 ? <FunFactCard key={date} facts={facts} date={date} /> : null;
}

/** Placeholder while the day loads. */
export function DaySkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading" className="animate-fade">
      <div className="mb-6 pt-3">
        <div className="flex items-center justify-between">
          <div className="h-5 w-48 rounded bg-fill" />
          <div className="size-10 rounded-full bg-fill" />
        </div>
        <div className="mt-2 h-10 w-36 rounded-lg bg-fill" />
      </div>
      {[160, 160, 112, 216, 112].map((height, i) => (
        <div key={i} className="mb-8">
          <div className="mx-4 mb-2 h-3 w-24 rounded bg-fill" />
          <div className="rounded-card bg-surface" style={{ height }} />
        </div>
      ))}
    </div>
  );
}

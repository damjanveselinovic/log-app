import { Suspense } from "react";
import { TrackerForm } from "@/components/settings/TrackerForm";
import { Page, PageHeader } from "@/components/ui/Page";
import { getTrackers } from "@/lib/data/trackers";
import { HUES } from "@/lib/metrics";

export default function NewTrackerPage() {
  return (
    <Page>
      <PageHeader title="New tracker" back={{ href: "/settings", label: "Settings" }} />
      <Suspense fallback={<div className="h-96 animate-fade rounded-card bg-surface" />}>
        <NewTracker />
      </Suspense>
    </Page>
  );
}

async function NewTracker() {
  // Next color in the palette's fixed order, so trackers start out distinct.
  const count = (await getTrackers({ includeArchived: true })).length;
  return <TrackerForm suggestedColor={HUES[count % HUES.length]} />;
}

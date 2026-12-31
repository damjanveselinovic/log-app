import { notFound } from "next/navigation";
import { Suspense } from "react";
import { TrackerForm } from "@/components/settings/TrackerForm";
import { Page, PageHeader } from "@/components/ui/Page";
import { getTrackers } from "@/lib/data/trackers";

export default function EditTrackerPage({ params }: PageProps<"/settings/trackers/[id]">) {
  return (
    <Page>
      <Suspense fallback={<div className="h-96 animate-fade rounded-card bg-surface" />}>
        <EditTracker params={params} />
      </Suspense>
    </Page>
  );
}

async function EditTracker({ params }: { params: PageProps<"/settings/trackers/[id]">["params"] }) {
  const { id } = await params;
  const tracker = (await getTrackers({ includeArchived: true })).find((t) => String(t.id) === id);
  if (!tracker) notFound();

  return (
    <>
      <PageHeader title={tracker.name} back={{ href: "/settings", label: "Settings" }} />
      <TrackerForm tracker={tracker} suggestedColor="blue" />
    </>
  );
}

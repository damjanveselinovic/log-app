import { Suspense } from "react";
import { GoalsForm } from "@/components/settings/GoalsForm";
import { Page, PageHeader } from "@/components/ui/Page";
import { getAppSettings } from "@/lib/data/app-settings";

export default function GoalsPage() {
  return (
    <Page>
      <PageHeader title="Goals" back={{ href: "/settings", label: "Settings" }} />
      <Suspense fallback={<div className="h-64 animate-fade rounded-card bg-surface" />}>
        <Goals />
      </Suspense>
    </Page>
  );
}

async function Goals() {
  const { goals } = await getAppSettings();
  return <GoalsForm goals={goals} />;
}

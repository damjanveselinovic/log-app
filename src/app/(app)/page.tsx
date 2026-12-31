import { connection } from "next/server";
import { Suspense } from "react";
import { Card, Section } from "@/components/ui/Card";
import { ListRow } from "@/components/ui/ListRow";
import { Page, PageHeader } from "@/components/ui/Page";
import { DAY_START_HOUR, formatLongDate, logicalDate } from "@/lib/dates";

export default function TodayPage() {
  return (
    <Page>
      <Suspense fallback={<PageHeader title="Today" overline={"\u00a0"} />}>
        <TodayContent />
      </Suspense>
    </Page>
  );
}

async function TodayContent() {
  await connection();
  const today = logicalDate();

  return (
    <>
      <PageHeader title="Today" overline={formatLongDate(today, today)} />
      <Section
        title="Coming in phase 2"
        footer={`A day runs from 0${DAY_START_HOUR}:00 to 0${DAY_START_HOUR}:00 Europe/Belgrade.`}
      >
        <Card divided>
          <ListRow label="Logical date" value={today} />
          <ListRow label="Entry form" value="Not built yet" />
        </Card>
      </Section>
    </>
  );
}

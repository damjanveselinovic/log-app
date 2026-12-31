import { Card } from "@/components/ui/Card";
import { ListRow } from "@/components/ui/ListRow";
import { Page, PageHeader } from "@/components/ui/Page";

export default function CalendarPage() {
  return (
    <Page>
      <PageHeader title="Calendar" />
      <Card>
        <ListRow label="Tracker calendars" value="Phase 3" />
      </Card>
    </Page>
  );
}

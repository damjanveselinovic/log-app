import { Card } from "@/components/ui/Card";
import { ListRow } from "@/components/ui/ListRow";
import { Page, PageHeader } from "@/components/ui/Page";

export default function StatsPage() {
  return (
    <Page>
      <PageHeader title="Stats" />
      <Card>
        <ListRow label="Charts, totals and streaks" value="Phase 3" />
      </Card>
    </Page>
  );
}

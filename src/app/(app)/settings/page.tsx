import { count } from "drizzle-orm";
import { Suspense } from "react";
import { ThemeToggle } from "@/components/theme/ThemeToggle";
import { Button } from "@/components/ui/Button";
import { Card, Section } from "@/components/ui/Card";
import { ListRow } from "@/components/ui/ListRow";
import { Page, PageHeader } from "@/components/ui/Page";
import { getDb } from "@/db";
import { expenseCategories } from "@/db/schema";
import { logout } from "@/lib/auth/actions";
import { requireAuth } from "@/lib/auth/server";

export default function SettingsPage() {
  return (
    <Page>
      <PageHeader title="Settings" />

      <Section title="Appearance">
        <Card>
          <ListRow label="Theme">
            <ThemeToggle />
          </ListRow>
        </Card>
      </Section>

      <Section title="System">
        <Card divided>
          <Suspense fallback={<ListRow label="Database" value="Checking…" />}>
            <DatabaseStatus />
          </Suspense>
        </Card>
      </Section>

      <Section>
        <form action={logout}>
          <Button type="submit" variant="destructive" size="lg" className="w-full">
            Sign Out
          </Button>
        </form>
      </Section>
    </Page>
  );
}

async function DatabaseStatus() {
  await requireAuth();
  const categories = await countCategories();

  return categories === null ? (
    <ListRow
      label="Database"
      detail="Check DATABASE_URL and run the migrations"
      value="Not connected"
      tone="danger"
    />
  ) : (
    <ListRow
      label="Database"
      detail={`${categories} expense categories`}
      value="Connected"
      tone="success"
    />
  );
}

async function countCategories(): Promise<number | null> {
  try {
    const [row] = await getDb().select({ n: count() }).from(expenseCategories);
    return row.n;
  } catch (err) {
    console.error("[settings] database check failed", err);
    return null;
  }
}

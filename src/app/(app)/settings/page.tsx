import { count } from "drizzle-orm";
import Link from "next/link";
import { Suspense } from "react";
import { TrackerList } from "@/components/settings/TrackerList";
import { ThemeToggle } from "@/components/theme/ThemeToggle";
import { Button } from "@/components/ui/Button";
import { Card, Section } from "@/components/ui/Card";
import { ChevronRightIcon } from "@/components/ui/icons";
import { ListRow } from "@/components/ui/ListRow";
import { Page, PageHeader } from "@/components/ui/Page";
import { getDb } from "@/db";
import { expenseCategories } from "@/db/schema";
import { logout } from "@/lib/auth/actions";
import { requireAuth } from "@/lib/auth/server";
import { avatarDataUri } from "@/lib/avatar";
import { getAppSettings } from "@/lib/data/app-settings";
import { getTrackers } from "@/lib/data/trackers";
import { AVATAR_BACKGROUNDS } from "@/lib/settings";

const LISTS = [
  { href: "/settings/people", label: "People", detail: "Who you can pick under Social" },
  { href: "/settings/categories", label: "Expense categories", detail: "For money items" },
  { href: "/settings/exercises", label: "Exercises", detail: "For workouts" },
];

function LinkRow({ href, label, detail, download }: { href: string; label: string; detail?: string; download?: boolean }) {
  const content = (
    <>
      <span className="min-w-0 flex-1">
        <span className="block text-body break-words">{label}</span>
        {detail && <span className="block text-footnote break-words text-label-2">{detail}</span>}
      </span>
      <ChevronRightIcon size={18} className="shrink-0 text-label-3" />
    </>
  );
  const className = "flex min-h-13 items-center gap-3 px-4 py-2 active:bg-fill";
  // Downloads are plain links: the browser saves the file instead of navigating.
  return download ? (
    <a href={href} download className={className}>
      {content}
    </a>
  ) : (
    <Link href={href} className={className}>
      {content}
    </Link>
  );
}

export default function SettingsPage() {
  return (
    <Page>
      <PageHeader title="Settings" />

      <Section title="You">
        <Card divided>
          <Suspense fallback={<ListRow label="Loading…" />}>
            <Profile />
          </Suspense>
        </Card>
      </Section>

      <Section
        title="Trackers"
        footer="Your own things to track. They appear on Today, in the Calendar and in Stats."
      >
        <Card>
          <Suspense fallback={<ListRow label="Loading…" />}>
            <Trackers />
          </Suspense>
        </Card>
      </Section>

      <Section title="Lists">
        <Card divided>
          {LISTS.map((l) => (
            <LinkRow key={l.href} {...l} />
          ))}
        </Card>
      </Section>

      <Section title="Your data" footer="Everything you've logged. Photo files aren't included; each day lists its photos.">
        <Card divided>
          <LinkRow href="/api/export/json" label="Export as JSON" detail="Complete, for backups" download />
          <LinkRow href="/api/export/csv" label="Export as CSV" detail="One row per day, for spreadsheets" download />
        </Card>
      </Section>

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

async function Profile() {
  const { avatar, goals } = await getAppSettings();
  const bg = AVATAR_BACKGROUNDS[avatar.background];
  return (
    <>
      <Link href="/settings/avatar" className="flex min-h-13 items-center gap-3 px-4 py-2.5 active:bg-fill">
        <span
          className="size-12 shrink-0 overflow-hidden rounded-full shadow-[inset_0_0_0_0.5px_rgb(0_0_0/0.12)]"
          style={{ backgroundImage: bg ? `linear-gradient(160deg, ${bg.from}, ${bg.to})` : undefined }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={avatarDataUri(avatar)} alt="" width={48} height={48} className="size-full" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-body">Avatar</span>
          <span className="block text-footnote break-words text-label-2">Face, hair, eyes, glasses and more</span>
        </span>
        <ChevronRightIcon size={18} className="shrink-0 text-label-3" />
      </Link>
      <LinkRow
        href="/settings/goals"
        label="Goals"
        detail={`${goals.steps.toLocaleString("en-US")} steps · ${goals.calories.toLocaleString("en-US")} kcal · ${goals.proteinG} g protein`}
      />
    </>
  );
}

async function Trackers() {
  const trackers = await getTrackers({ includeArchived: true });
  return <TrackerList trackers={trackers} />;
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

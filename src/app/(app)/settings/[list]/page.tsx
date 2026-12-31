import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ListManager } from "@/components/settings/ListManager";
import { Page, PageHeader } from "@/components/ui/Page";
import type { ListKind } from "@/lib/actions/settings";
import { getListItems } from "@/lib/data/lists";

const TITLES: Record<ListKind, string> = {
  people: "People",
  categories: "Expense categories",
  exercises: "Exercises",
};

const isListKind = (value: string): value is ListKind => Object.hasOwn(TITLES, value);

export default function ListPage({ params }: PageProps<"/settings/[list]">) {
  return (
    <Page>
      <Suspense fallback={<div className="h-96 animate-fade rounded-card bg-surface" />}>
        <List params={params} />
      </Suspense>
    </Page>
  );
}

async function List({ params }: { params: PageProps<"/settings/[list]">["params"] }) {
  const { list } = await params;
  if (!isListKind(list)) notFound();
  const items = await getListItems(list);

  return (
    <>
      <PageHeader title={TITLES[list]} back={{ href: "/settings", label: "Settings" }} />
      <ListManager kind={list} initialItems={items} />
    </>
  );
}

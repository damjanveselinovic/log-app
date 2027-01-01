import { connection } from "next/server";
import { Suspense } from "react";
import { PhotoMapScreen } from "@/components/map/PhotoMapScreen";
import { getLocatedPhotos } from "@/lib/data/records";
import { logicalDate, periodLabel, periodRange } from "@/lib/dates";
import { parseAnchor, periodHref } from "@/lib/period-params";

/*
 * The photo map ("View on map" in the Calendar's Memory card).
 * ?view=month|year&date=… shows that period's photos; ?view=all shows every photo.
 */

type View = "month" | "year" | "all";

export default function MapPage({ searchParams }: PageProps<"/map">) {
  return (
    <Suspense fallback={<div aria-busy="true" aria-label="Loading map" className="fixed inset-0 animate-fade bg-fill" />}>
      <MapContent searchParams={searchParams} />
    </Suspense>
  );
}

async function MapContent({ searchParams }: { searchParams: PageProps<"/map">["searchParams"] }) {
  const params = await searchParams;
  await connection();
  const today = logicalDate();
  const raw = Array.isArray(params.view) ? params.view[0] : params.view;
  const view: View = raw === "month" || raw === "year" ? raw : "all";
  const period = view === "all" ? null : view;
  const anchor = period ? parseAnchor(params.date, period, today) : today;
  const range = period ? periodRange(period, anchor) : null;
  const { photos, withoutLocation } = await getLocatedPhotos(range?.start, range?.end);

  return (
    <PhotoMapScreen
      photos={photos}
      withoutLocation={withoutLocation}
      title={period ? periodLabel(period, anchor, today) : "All Photos"}
      backHref={periodHref("/calendar", period ?? "month", period ? anchor : today, today)}
      allHref={period ? "/map?view=all" : null}
    />
  );
}

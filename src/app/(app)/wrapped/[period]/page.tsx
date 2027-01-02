import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { StoryPlaceholder } from "@/components/trips/LazyTripRecap";
import { LazyWrapped } from "@/components/wrapped/LazyWrapped";
import { getWrapped } from "@/lib/data/wrapped";
import { logicalDate } from "@/lib/dates";
import { periodHref } from "@/lib/period-params";
import { parseWrappedKey } from "@/lib/wrapped";

/*
 * Log Wrapped for a month (/wrapped/2026-12) or a year (/wrapped/2026), as a
 * full-screen story built when it's opened. ?from=today: closing goes back to
 * Today; otherwise to that period in Stats.
 */

export default function WrappedPage({ params, searchParams }: PageProps<"/wrapped/[period]">) {
  return (
    <Suspense fallback={<StoryPlaceholder />}>
      <Wrapped params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Wrapped({
  params,
  searchParams,
}: {
  params: PageProps<"/wrapped/[period]">["params"];
  searchParams: PageProps<"/wrapped/[period]">["searchParams"];
}) {
  const [{ period: key }, query] = await Promise.all([params, searchParams]);
  await connection();
  const today = logicalDate();
  const period = parseWrappedKey(key, today);
  if (!period) notFound();

  const recap = await getWrapped(period);
  const closeHref = query.from === "today" ? "/" : periodHref("/stats", period.kind, period.start, today);
  return <LazyWrapped recap={recap} today={today} closeHref={closeHref} />;
}
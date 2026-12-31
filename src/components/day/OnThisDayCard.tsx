import Link from "next/link";
import { PhotoGrid } from "@/components/photos/PhotoGrid";
import { Card, Section } from "@/components/ui/Card";
import { ChevronRightIcon } from "@/components/ui/icons";
import type { PastMemory } from "@/lib/data/day";
import { formatLongDate } from "@/lib/dates";
import { periodHref } from "@/lib/period-params";

/** Your own memories and photos from this calendar day in earlier years. Not rendered when there are none. */
export function OnThisDayCard({ memories, today }: { memories: PastMemory[]; today: string }) {
  if (memories.length === 0) return null;
  return (
    <Section title="On this day">
      <Card divided>
        {memories.map((m) => (
          <article key={m.date} className="space-y-3 p-4">
            <Link
              href={periodHref("/calendar", "day", m.date, today)}
              className="-my-1 flex min-h-11 items-center gap-2 active:opacity-60"
            >
              <span className="min-w-0 flex-1">
                <span className="block text-headline">
                  {m.yearsAgo === 1 ? "1 year ago" : `${m.yearsAgo} years ago`}
                </span>
                <span className="block text-footnote text-label-2">{formatLongDate(m.date, today)}</span>
              </span>
              <ChevronRightIcon size={18} className="shrink-0 text-label-3" />
            </Link>
            {m.text && <p className="text-body break-words whitespace-pre-wrap">{m.text}</p>}
            <PhotoGrid photos={m.photos} label={`Photos from ${formatLongDate(m.date, today)}`} />
          </article>
        ))}
      </Card>
    </Section>
  );
}

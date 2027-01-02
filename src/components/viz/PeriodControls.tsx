"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronLeftIcon, ChevronRightIcon } from "@/components/ui/icons";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { cx } from "@/lib/cx";

const navButton =
  "flex size-10 shrink-0 items-center justify-center rounded-full bg-fill text-accent transition active:scale-90 active:bg-fill-strong";

/**
 * The one filter row above a page's charts: view (Day/Week/Month/Year) and
 * period navigation. All hrefs are computed on the server.
 */
export function PeriodControls<V extends string>({
  views,
  view,
  viewHrefs,
  label,
  prevHref,
  nextHref,
  currentHref,
}: {
  views: { value: V; label: string }[];
  view: V;
  viewHrefs: Record<V, string>;
  label: string;
  prevHref: string;
  /** null when there's nothing to show after this period (usually: it's in the future). */
  nextHref: string | null;
  /** Link back to the current period, or null when already there. */
  currentHref: string | null;
}) {
  const router = useRouter();

  return (
    // Kept at phone width on wide pages: a segmented control stretched to 64rem reads poorly.
    <div className="mb-6 max-w-page space-y-3 animate-fade">
      <SegmentedControl
        label="View"
        segments={views}
        value={view}
        onChange={(next) => router.push(viewHrefs[next], { scroll: false })}
      />
      <div className="flex items-center gap-2">
        <Link href={prevHref} scroll={false} aria-label="Previous" className={navButton}>
          <ChevronLeftIcon size={20} />
        </Link>
        <div className="flex min-w-0 flex-1 flex-wrap items-center justify-center gap-x-2 gap-y-1">
          <span className="text-center text-headline">{label}</span>
          {currentHref && (
            <Link
              href={currentHref}
              scroll={false}
              className="shrink-0 rounded-full bg-fill px-3 py-1 text-footnote font-semibold text-accent active:bg-fill-strong"
            >
              Today
            </Link>
          )}
        </div>
        {nextHref ? (
          <Link href={nextHref} scroll={false} aria-label="Next" className={navButton}>
            <ChevronRightIcon size={20} />
          </Link>
        ) : (
          <span aria-hidden className={cx(navButton, "opacity-30")}>
            <ChevronRightIcon size={20} />
          </span>
        )}
      </div>
    </div>
  );
}

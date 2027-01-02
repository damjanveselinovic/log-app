import Link from "next/link";
import { ChevronRightIcon, PlayIcon } from "@/components/ui/icons";
import { wrappedHref, type WrappedPeriod } from "@/lib/wrapped";

/** "Log Wrapped · Your December": opens that period's Wrapped. */
export function WrappedButton({ period, soFar }: { period: WrappedPeriod; soFar: boolean }) {
  return (
    <Link
      href={wrappedHref(period)}
      className="mb-8 flex min-h-20 animate-enter items-center gap-4 rounded-card bg-[image:var(--gradient-recap)] p-4 text-white shadow-card transition active:scale-[0.98]"
    >
      <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-white/25">
        <PlayIcon size={22} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-footnote font-semibold tracking-wide uppercase opacity-85">
          {soFar ? "Log Wrapped · so far" : "Log Wrapped"}
        </span>
        <span className="block text-title font-bold break-words">Your {period.name}</span>
      </span>
      <ChevronRightIcon size={20} className="shrink-0 opacity-80" />
    </Link>
  );
}
import Link from "next/link";
import type { ReactNode } from "react";
import { ChevronLeftIcon } from "@/components/ui/icons";
import { cx } from "@/lib/cx";

/**
 * Page container: safe areas, max width, and room for the bottom navigation.
 * `wide` lets card grids (Calendar, Stats) use two columns on a laptop.
 */
export function Page({
  children,
  className,
  wide = false,
}: {
  children: ReactNode;
  className?: string;
  wide?: boolean;
}) {
  return (
    <div
      className={cx(
        "mx-auto w-full max-w-page px-gutter",
        wide && "md:max-w-page-wide",
        "pt-[calc(env(safe-area-inset-top)+0.75rem)]",
        "pb-[calc(env(safe-area-inset-bottom)+var(--nav-height)+2rem)]",
        className,
      )}
    >
      {children}
    </div>
  );
}

/** iOS large title, with an optional overline (e.g. the date) and trailing action. */
export function PageHeader({
  title,
  overline,
  action,
  back,
}: {
  title: ReactNode;
  overline?: ReactNode;
  action?: ReactNode;
  /** A link back to the parent screen, e.g. { href: "/settings", label: "Settings" }. */
  back?: { href: string; label: string };
}) {
  return (
    <header className="mb-6 flex animate-fade items-end justify-between gap-4 pt-3">
      <div className="min-w-0">
        {back && (
          <Link
            href={back.href}
            className="-ml-1.5 mb-1 flex min-h-tap w-fit items-center gap-0.5 text-body text-accent active:opacity-60"
          >
            <ChevronLeftIcon size={22} />
            {back.label}
          </Link>
        )}
        {overline && (
          <p className="text-footnote font-semibold tracking-wide text-label-2 uppercase">
            {overline}
          </p>
        )}
        <h1 className="text-large-title font-bold break-words">{title}</h1>
      </div>
      {action && <div className="shrink-0 pb-1">{action}</div>}
    </header>
  );
}

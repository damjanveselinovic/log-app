"use client";

import { useEffect, useRef, useState } from "react";
import { Card, Section } from "@/components/ui/Card";
import { XIcon } from "@/components/ui/icons";
import { CATEGORIES, type Achievement } from "@/lib/achievements";
import { cx } from "@/lib/cx";
import { formatDayMonth, formatLongDate } from "@/lib/dates";
import { Badge } from "./Badge";

/** "4 Jan", plus the year when it isn't this year: short enough for a badge caption. */
const shortDate = (date: string, today: string) =>
  date.slice(0, 4) === today.slice(0, 4) ? formatDayMonth(date) : `${formatDayMonth(date)} ${date.slice(0, 4)}`;

const progressText = (a: Achievement) =>
  a.kind === "streak"
    ? `Best: ${a.progress} of ${a.milestone} ${a.unitLabel} in a row`
    : `${a.progress} of ${a.milestone} ${a.unitLabel}`;

export function AchievementsView({ achievements, today }: { achievements: Achievement[]; today: string }) {
  const [open, setOpen] = useState<Achievement | null>(null);
  const earned = achievements.filter((a) => a.earnedOn);
  const latest = [...earned].sort((x, y) => (y.earnedOn as string).localeCompare(x.earnedOn as string))[0];
  // Closest locked badge: the one you're furthest along on.
  const next = achievements
    .filter((a) => !a.earnedOn && a.progress > 0)
    .sort((x, y) => y.progress / y.milestone - x.progress / x.milestone)[0];

  return (
    <>
      <Section>
        <Card className="flex flex-wrap items-center gap-x-5 gap-y-3 p-4">
          <div className="min-w-0 flex-[1_1_8rem]">
            <p className="text-large-title font-bold tabular-nums">
              {earned.length}
              <span className="text-title font-semibold text-label-2"> / {achievements.length}</span>
            </p>
            <p className="text-subhead text-label-2">awards earned</p>
          </div>
          <div className="flex min-w-0 flex-[1_1_12rem] flex-col gap-2">
            {latest && (
              <button type="button" onClick={() => setOpen(latest)} className="flex items-center gap-3 text-left active:opacity-70">
                <Badge category={latest.category} milestone={latest.milestone} earned size={40} className="shrink-0" />
                <span className="min-w-0">
                  <span className="block text-footnote text-label-2">Latest</span>
                  <span className="block text-subhead font-semibold break-words">{latest.title}</span>
                </span>
              </button>
            )}
            {next && (
              <button type="button" onClick={() => setOpen(next)} className="flex items-center gap-3 text-left active:opacity-70">
                <Badge category={next.category} milestone={next.milestone} earned={false} size={40} className="shrink-0" />
                <span className="min-w-0">
                  <span className="block text-footnote text-label-2">Up next</span>
                  <span className="block text-subhead font-semibold break-words">{next.title}</span>
                </span>
              </button>
            )}
          </div>
        </Card>
      </Section>

      {CATEGORIES.map((category) => {
        const list = achievements.filter((a) => a.category === category.id);
        const got = list.filter((a) => a.earnedOn).length;
        return (
          <Section
            key={category.id}
            title={category.title}
            action={
              <span className="text-footnote text-label-2 tabular-nums">
                {got} of {list.length}
              </span>
            }
          >
            <Card className="p-2">
              <ul className="grid grid-cols-3 gap-1 sm:grid-cols-4 md:grid-cols-6">
                {list.map((a) => (
                  <li key={a.id}>
                    <button
                      type="button"
                      onClick={() => setOpen(a)}
                      className="flex size-full flex-col items-center gap-1.5 rounded-[0.875rem] px-1 pt-3 pb-2.5 text-center transition active:scale-95 active:bg-fill"
                    >
                      <Badge category={a.category} milestone={a.milestone} earned={!!a.earnedOn} size={76} />
                      <span className={cx("text-footnote leading-tight font-semibold break-words", !a.earnedOn && "text-label-2")}>
                        {a.title}
                      </span>
                      {a.earnedOn ? (
                        <span className="text-caption text-label-2">{shortDate(a.earnedOn, today)}</span>
                      ) : (
                        <span className="flex w-full flex-col items-center gap-1">
                          <span className="h-1 w-3/4 overflow-hidden rounded-full bg-fill" aria-hidden>
                            <span
                              className="block h-full rounded-full bg-label-2"
                              style={{ width: `${(a.progress / a.milestone) * 100}%` }}
                            />
                          </span>
                          <span className="text-caption text-label-2 tabular-nums">
                            {a.progress} / {a.milestone}
                          </span>
                        </span>
                      )}
                    </button>
                  </li>
                ))}
              </ul>
            </Card>
          </Section>
        );
      })}

      {open && <BadgeDetail achievement={open} today={today} onClose={() => setOpen(null)} />}
    </>
  );
}

/**
 * Badge details in a small sheet. Opens with a 250 ms rise-and-fade and closes
 * with a quicker fade (transform/opacity only, GPU-composited).
 */
function BadgeDetail({ achievement: a, today, onClose }: { achievement: Achievement; today: string; onClose: () => void }) {
  const closeButton = useRef<HTMLButtonElement>(null);
  const [closing, setClosing] = useState(false);
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    closeButton.current?.focus();
    return () => opener?.focus();
  }, []);

  const close = () => {
    if (closing) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) onClose();
    else setClosing(true);
  };

  return (
    <div
      className={cx(
        "fixed inset-0 z-50 flex items-end justify-center bg-black/50 will-change-[opacity] sm:items-center",
        closing ? "motion-safe:animate-backdrop-out" : "motion-safe:animate-backdrop-in",
      )}
      onClick={close}
      onKeyDown={(e) => e.key === "Escape" && close()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={a.title}
        onClick={(e) => e.stopPropagation()}
        onAnimationEnd={(e) => closing && e.target === e.currentTarget && onClose()}
        className={cx(
          "relative w-full max-w-page rounded-t-[1.5rem] bg-surface px-6 pt-10 pb-[max(env(safe-area-inset-bottom),1.5rem)] text-center will-change-transform sm:rounded-[1.5rem]",
          closing ? "motion-safe:animate-dialog-out" : "motion-safe:animate-dialog-in",
        )}
      >
        <button
          ref={closeButton}
          type="button"
          aria-label="Close"
          onClick={close}
          className="absolute top-3 right-3 flex size-11 items-center justify-center rounded-full bg-fill text-label-2 active:scale-90"
        >
          <XIcon size={18} />
        </button>
        <div className="mx-auto w-fit">
          <Badge category={a.category} milestone={a.milestone} earned={!!a.earnedOn} size={168} />
        </div>
        <h2 className="mt-5 text-title font-bold break-words">{a.title}</h2>
        <p className="mt-1 text-body break-words text-label-2">{a.description}</p>
        <p className="mt-4 text-subhead font-semibold">
          {a.earnedOn ? `Earned ${formatLongDate(a.earnedOn, today)}` : progressText(a)}
        </p>
        {!a.earnedOn && (
          <div className="mx-auto mt-2 h-1.5 w-2/3 overflow-hidden rounded-full bg-fill" aria-hidden>
            <div className="h-full rounded-full bg-accent" style={{ width: `${(a.progress / a.milestone) * 100}%` }} />
          </div>
        )}
      </div>
    </div>
  );
}

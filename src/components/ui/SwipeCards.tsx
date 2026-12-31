"use client";

import { Children, useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { ChevronLeftIcon, ChevronRightIcon } from "@/components/ui/icons";
import { cx } from "@/lib/cx";
import { hueVar, type HueName } from "@/lib/metrics";

export type SlideInfo = { id: string; label: string; hue: HueName };

/**
 * A card whose slides you swipe horizontally (one related metric per slide).
 *
 * Swiping is native CSS scroll-snap, with no custom gesture code. So vertical
 * scrolling, taps on links and taps on chart bars behave exactly as everywhere
 * else: the browser decides the direction of a drag. The header shows the
 * current slide's title and page dots; on devices with a mouse there are arrows too.
 */
export function SwipeCards({
  label,
  slides,
  children,
}: {
  /** Accessible name of the whole card, e.g. "Wellbeing". */
  label: string;
  slides: SlideInfo[];
  /** One child per slide, in the same order as `slides`. */
  children: ReactNode;
}) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  const items = Children.toArray(children);
  const count = slides.length;
  const current = slides[Math.min(index, count - 1)];

  // Follow the scroll position (swipe, trackpad, keyboard) to update title and dots.
  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    let frame = 0;
    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const width = track.clientWidth || 1;
        setIndex(Math.max(0, Math.min(count - 1, Math.round(track.scrollLeft / width))));
      });
    };
    onScroll();
    track.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      track.removeEventListener("scroll", onScroll);
    };
  }, [count]);

  const goTo = useCallback((i: number) => {
    const track = trackRef.current;
    if (!track) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    track.scrollTo({ left: i * track.clientWidth, behavior: reduce ? "auto" : "smooth" });
  }, []);

  const arrow =
    "hidden size-8 items-center justify-center rounded-full bg-fill text-accent transition active:scale-90 disabled:opacity-30 [@media(pointer:fine)]:flex";

  return (
    // flex-1: in a two-column grid the card stretches to its row, so neighbours end level.
    <section
      aria-roledescription="carousel"
      aria-label={label}
      className="flex flex-1 flex-col overflow-hidden rounded-card bg-surface shadow-card"
    >
      {/*
        The title never truncates: it takes the width it needs and wraps only when
        it alone is wider than the card. The controls drop to their own line
        whenever title and controls don't fit side by side.
      */}
      <header className="flex min-h-12 flex-wrap items-center justify-between gap-x-3 gap-y-1 px-4 pt-3">
        <h3 aria-live="polite" className="flex min-w-0 grow items-start gap-2 text-headline">
          <span
            aria-hidden
            className="mt-1.5 size-2.5 shrink-0 rounded-full transition-colors"
            style={{ background: hueVar(current.hue) }}
          />
          <span className="min-w-0 break-words">{current.label}</span>
        </h3>

        {count > 1 && (
          <div className="ml-auto flex shrink-0 items-center gap-2">
            <button type="button" aria-label="Previous" disabled={index === 0} onClick={() => goTo(index - 1)} className={arrow}>
              <ChevronLeftIcon size={16} />
            </button>
            <div role="tablist" aria-label={`${label} slides`} className="flex items-center">
              {slides.map((slide, i) => (
                <button
                  key={slide.id}
                  type="button"
                  role="tab"
                  aria-selected={i === index}
                  aria-label={slide.label}
                  onClick={() => goTo(i)}
                  // 24px hit area around a 7px dot
                  className="flex size-6 items-center justify-center"
                >
                  <span
                    className={cx(
                      "block h-[7px] rounded-full transition-all duration-300 ease-apple",
                      i === index ? "w-4 bg-label" : "w-[7px] bg-label-3",
                    )}
                  />
                </button>
              ))}
            </div>
            <button
              type="button"
              aria-label="Next"
              disabled={index === count - 1}
              onClick={() => goTo(index + 1)}
              className={arrow}
            >
              <ChevronRightIcon size={16} />
            </button>
          </div>
        )}
      </header>

      <div
        ref={trackRef}
        className={cx(
          "flex items-start",
          count > 1 &&
            "snap-x snap-mandatory overflow-x-auto overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden",
        )}
      >
        {items.map((child, i) => (
          <div
            key={slides[i]?.id ?? i}
            role="group"
            aria-roledescription="slide"
            aria-label={`${i + 1} of ${count}: ${slides[i]?.label ?? ""}`}
            className="w-full shrink-0 snap-start [scroll-snap-stop:always] px-4 pt-2 pb-4"
          >
            {child}
          </div>
        ))}
      </div>
    </section>
  );
}

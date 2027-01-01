"use client";

import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { PauseIcon, PlayIcon, XIcon } from "@/components/ui/icons";
import "./story.css";

/*
 * A full-screen story, Instagram / Wrapped style: slides with progress bars
 * that move on by themselves. Tap the right side (or swipe left) for the next
 * slide, the left side (or swipe right) for the previous one; hold to pause;
 * swipe down or tap × to close. Arrow keys, Space and Escape work too.
 * Used by trip recaps and Log Wrapped. Only the current slide is mounted.
 * Sits above the tab bar (z-40) and below the photo viewer (z-50).
 */

export type StoryControls = { next: () => void; restart: () => void; close: () => void };

export type StorySlide = {
  id: string;
  /** Seconds on screen before moving on (default 6). */
  duration?: number;
  /** CSS background of the slide (a color or gradient). */
  background?: string;
  /** Pointer input inside the slide goes to its content (e.g. a map), not to the story. */
  interactive?: boolean;
  content: ReactNode | ((controls: StoryControls) => ReactNode);
};

const HOLD_MS = 220;
const SWIPE_PX = 48;
const CLOSE_PX = 110;

type Gesture = { x: number; y: number; id: number; moved: boolean; held: boolean; timer: number; inside?: boolean };

export default function Story({
  slides,
  label,
  onClose,
  paused: pausedByParent = false,
}: {
  slides: StorySlide[];
  /** What the story is, shown at the top and read by screen readers ("Paris Recap"). */
  label: string;
  onClose: () => void;
  /** Stops the clock, e.g. while a photo opened from a slide is shown. */
  paused?: boolean;
}) {
  const [index, setIndex] = useState(0);
  const [held, setHeld] = useState(false);
  const [pausedByUser, setPausedByUser] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [dragY, setDragY] = useState(0);
  // Bumped to replay the current slide.
  const [round, setRound] = useState(0);
  const gesture = useRef<Gesture | null>(null);
  // The last pointer-up was a plain tap: the click that follows it navigates.
  const tapped = useRef(false);
  const dialog = useRef<HTMLDivElement>(null);

  const slide = slides[Math.min(index, slides.length - 1)];
  const last = index >= slides.length - 1;
  const paused = held || pausedByUser || pausedByParent || hidden;

  const next = useCallback(() => {
    if (index < slides.length - 1) setIndex(index + 1);
    else onClose();
  }, [index, slides.length, onClose]);
  const prev = useCallback(() => {
    if (index > 0) setIndex(index - 1);
    else setRound((r) => r + 1);
  }, [index]);
  const restart = useCallback(() => {
    setIndex(0);
    setRound((r) => r + 1);
  }, []);

  // Page visibility, no page scrolling behind, focus inside (and back after).
  useEffect(() => {
    const onVisibility = () => setHidden(document.visibilityState === "hidden");
    document.addEventListener("visibilitychange", onVisibility);
    const root = document.documentElement;
    const overflow = root.style.overflow;
    root.style.overflow = "hidden";
    const opener = document.activeElement as HTMLElement | null;
    dialog.current?.focus();
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      root.style.overflow = overflow;
      opener?.focus?.();
    };
  }, []);

  // Keys work wherever focus is (a button inside a slide may have just gone away).
  // Not while something opened from a slide (the photo viewer) is on top.
  const keys = useRef({ next, prev, onClose });
  useEffect(() => {
    keys.current = { next, prev, onClose };
  });
  useEffect(() => {
    if (pausedByParent) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target instanceof Element ? e.target : null;
      const inControl = !!target?.closest("button, a, input, [data-story-interactive]");
      if (e.key === "Escape") keys.current.onClose();
      else if (e.key === "ArrowRight" && !target?.closest("[data-story-interactive]")) keys.current.next();
      else if (e.key === "ArrowLeft" && !target?.closest("[data-story-interactive]")) keys.current.prev();
      else if (e.key === " " && !inControl) setPausedByUser((p) => !p);
      else return;
      e.preventDefault();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [pausedByParent]);

  /** Controls and interactive content handle their own input. */
  const ownInput = (target: EventTarget | null) =>
    target instanceof Element && !!target.closest("button, a, input, [data-story-interactive]");

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    tapped.current = false;
    if (gesture.current || (e.pointerType === "mouse" && e.button !== 0)) return;
    if (ownInput(e.target)) {
      // Using an interactive slide (panning the map) holds the clock until the finger lifts.
      if (e.target instanceof Element && e.target.closest("[data-story-interactive]") && !e.target.closest("button, a")) {
        gesture.current = { x: 0, y: 0, id: e.pointerId, moved: false, held: true, timer: 0, inside: true };
        setHeld(true);
      }
      return;
    }
    const g: Gesture = { x: e.clientX, y: e.clientY, id: e.pointerId, moved: false, held: false, timer: 0 };
    g.timer = window.setTimeout(() => {
      g.held = true;
      setHeld(true);
    }, HOLD_MS);
    gesture.current = g;
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };

  const onPointerMove = (e: React.PointerEvent) => {
    const g = gesture.current;
    if (!g || g.id !== e.pointerId || g.inside) return;
    const dy = e.clientY - g.y;
    if (!g.moved && Math.hypot(e.clientX - g.x, dy) > 10) {
      g.moved = true;
      window.clearTimeout(g.timer);
      setHeld(true);
    }
    if (g.moved) setDragY(Math.max(0, dy));
  };

  const onPointerUp = (e: React.PointerEvent, cancelled = false) => {
    const g = gesture.current;
    if (!g || g.id !== e.pointerId) return;
    gesture.current = null;
    window.clearTimeout(g.timer);
    setHeld(false);
    setDragY(0);
    if (cancelled || g.inside) return;
    const dx = e.clientX - g.x;
    const dy = e.clientY - g.y;
    if (g.moved) {
      if (dy > CLOSE_PX && dy > Math.abs(dx)) onClose();
      else if (Math.abs(dx) > SWIPE_PX && Math.abs(dx) > Math.abs(dy)) (dx < 0 ? next : prev)();
      return;
    }
    // A hold only pauses; a tap navigates on the click that follows.
    tapped.current = !g.held;
  };

  const onClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!tapped.current || ownInput(e.target)) return;
    tapped.current = false;
    const rect = e.currentTarget.getBoundingClientRect();
    if (e.clientX - rect.left < rect.width * 0.3) prev();
    else next();
  };

  const duration = slide.duration ?? 6;
  const stageStyle: CSSProperties = {
    background: slide.background ?? "#000",
    ...(dragY > 0 && { transform: `translateY(${dragY}px) scale(${1 - Math.min(dragY / 2000, 0.08)})`, transition: "none" }),
  };
  const content = typeof slide.content === "function" ? slide.content({ next, restart, close: onClose }) : slide.content;

  return (
    <div
      ref={dialog}
      role="dialog"
      aria-modal="true"
      aria-label={label}
      tabIndex={-1}
      className="fixed inset-0 z-[45] flex items-center justify-center bg-black text-white outline-none motion-safe:animate-fade"
      style={dragY > 0 ? { backgroundColor: `rgb(0 0 0 / ${1 - Math.min(dragY / 500, 0.6)})` } : undefined}
    >
      <div
        className="story-stage relative size-full touch-none overflow-hidden select-none md:h-[min(92dvh,52rem)] md:w-auto md:aspect-[9/16] md:rounded-[1.75rem]"
        style={stageStyle}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={(e) => onPointerUp(e)}
        onPointerCancel={(e) => onPointerUp(e, true)}
        onClick={onClick}
        onContextMenu={(e) => e.preventDefault()}
      >
        <div
          key={`${slide.id}-${round}`}
          className="story-slide absolute inset-0"
          {...(slide.interactive && { "data-story-interactive": "" })}
        >
          {content}
        </div>

        {/* Progress bars and controls. */}
        <div className="pointer-events-none absolute inset-x-0 top-0 bg-gradient-to-b from-black/40 to-transparent px-3 pt-[max(env(safe-area-inset-top),0.75rem)] pb-8">
          <div className="flex gap-1" aria-hidden>
            {slides.map((s, i) => (
              <span key={s.id} className="h-[3px] flex-1 overflow-hidden rounded-full bg-white/35">
                {i < index && <span className="block h-full w-full bg-white" />}
                {i === index && (
                  <span
                    key={`${s.id}-${round}`}
                    className="story-progress block h-full bg-white"
                    style={{ animationDuration: `${duration}s`, animationPlayState: paused ? "paused" : "running" }}
                    // The last slide stays once its bar is full.
                    onAnimationEnd={() => !last && next()}
                  />
                )}
              </span>
            ))}
          </div>
          <div className="mt-1.5 flex items-center justify-between gap-2">
            <p className="min-w-0 px-1 text-footnote font-semibold break-words text-white/90 [text-shadow:0_1px_3px_rgb(0_0_0/0.4)]">
              {label}
            </p>
            <div className="pointer-events-auto -mr-1 flex shrink-0">
              <button
                type="button"
                aria-label={pausedByUser ? "Play" : "Pause"}
                onClick={() => setPausedByUser((p) => !p)}
                className="flex size-11 items-center justify-center rounded-full drop-shadow active:bg-white/15"
              >
                {pausedByUser ? <PlayIcon size={18} /> : <PauseIcon size={18} />}
              </button>
              <button
                type="button"
                aria-label="Close"
                onClick={onClose}
                className="flex size-11 items-center justify-center rounded-full drop-shadow active:bg-white/15"
              >
                <XIcon size={20} />
              </button>
            </div>
          </div>
        </div>

        {/* For keyboards and screen readers; taps use the whole screen. */}
        <div className="sr-only">
          <p aria-live="polite">
            Slide {index + 1} of {slides.length}
          </p>
          <button type="button" onClick={prev}>
            Previous slide
          </button>
          <button type="button" onClick={next}>
            {last ? "Close" : "Next slide"}
          </button>
        </div>
      </div>
    </div>
  );
}

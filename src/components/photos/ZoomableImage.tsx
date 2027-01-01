"use client";

import { useEffect, useRef, useState } from "react";

const MAX_SCALE = 4;
const TAP_SCALE = 2.5;

type View = { s: number; x: number; y: number };
const IDENTITY: View = { s: 1, x: 0, y: 0 };

/** Keeps the enlarged photo covering its box: no panning past its edges. */
function clamp(el: HTMLImageElement | null, v: View): View {
  if (!el) return v;
  const maxX = Math.max(0, (el.offsetWidth * v.s - el.offsetWidth) / 2);
  const maxY = Math.max(0, (el.offsetHeight * v.s - el.offsetHeight) / 2);
  return { s: v.s, x: Math.min(maxX, Math.max(-maxX, v.x)), y: Math.min(maxY, Math.max(-maxY, v.y)) };
}

/**
 * A photo you can enlarge: pinch to zoom (1–4×), tap to toggle 2.5× at the
 * tapped point, drag to pan while zoomed. At 1× horizontal swipes pass through
 * to the viewer's scroller, so swiping between photos keeps working.
 * Transform only (GPU-composited); eases on taps, follows fingers exactly.
 */
export function ZoomableImage({
  src,
  alt,
  eager,
  active,
  onZoomChange,
}: {
  src: string;
  alt: string;
  eager: boolean;
  /** The slide on screen; others reset to 1×. */
  active: boolean;
  onZoomChange: (zoomed: boolean) => void;
}) {
  const frame = useRef<HTMLDivElement>(null);
  const img = useRef<HTMLImageElement>(null);
  const [view, setView] = useState<View>(IDENTITY);
  const [animate, setAnimate] = useState(false);
  // Gesture handlers read the latest view from the ref; state drives rendering.
  const viewRef = useRef(view);
  const moved = useRef(false);
  const commit = (v: View) => {
    viewRef.current = v;
    setView(v);
  };
  const commitRef = useRef(commit);
  const zoomCallback = useRef(onZoomChange);
  useEffect(() => {
    commitRef.current = commit;
    zoomCallback.current = onZoomChange;
  });

  const zoomed = view.s > 1.01;
  useEffect(() => zoomCallback.current(zoomed), [zoomed]);
  useEffect(() => {
    if (!active && viewRef.current !== IDENTITY) commitRef.current(IDENTITY);
  }, [active]);

  // Native listeners: touchmove must be non-passive to stop the page zooming or scrolling.
  useEffect(() => {
    const el = frame.current;
    if (!el) return;
    let pinch: { dist: number; mid: { x: number; y: number }; start: View } | null = null;
    let pan: { x: number; y: number; start: View } | null = null;

    const center = () => {
      const r = el.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    };
    const distance = (t: TouchList) => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
    const midpoint = (t: TouchList) => {
      const c = center();
      return { x: (t[0].clientX + t[1].clientX) / 2 - c.x, y: (t[0].clientY + t[1].clientY) / 2 - c.y };
    };

    const onStart = (e: TouchEvent) => {
      if (e.touches.length === 1) moved.current = false;
      if (e.touches.length === 2) {
        e.preventDefault();
        setAnimate(false);
        pinch = { dist: distance(e.touches), mid: midpoint(e.touches), start: viewRef.current };
        pan = null;
      } else if (e.touches.length === 1 && viewRef.current.s > 1.01) {
        setAnimate(false);
        pan = { x: e.touches[0].clientX, y: e.touches[0].clientY, start: viewRef.current };
      }
    };
    const onMove = (e: TouchEvent) => {
      if (pinch && e.touches.length === 2) {
        e.preventDefault();
        moved.current = true;
        const s = Math.min(MAX_SCALE, Math.max(1, (pinch.start.s * distance(e.touches)) / pinch.dist));
        const mid = midpoint(e.touches);
        const k = s / pinch.start.s;
        // Keep the point between the fingers under the fingers.
        commitRef.current(clamp(img.current, { s, x: mid.x - (pinch.mid.x - pinch.start.x) * k, y: mid.y - (pinch.mid.y - pinch.start.y) * k }));
      } else if (pan && e.touches.length === 1) {
        e.preventDefault();
        const dx = e.touches[0].clientX - pan.x;
        const dy = e.touches[0].clientY - pan.y;
        if (Math.abs(dx) + Math.abs(dy) > 4) moved.current = true;
        commitRef.current(clamp(img.current, { s: pan.start.s, x: pan.start.x + dx, y: pan.start.y + dy }));
      }
    };
    const onEnd = (e: TouchEvent) => {
      if (pinch && e.touches.length < 2) {
        pinch = null;
        if (viewRef.current.s < 1.05) {
          setAnimate(true);
          commitRef.current(IDENTITY);
        } else if (e.touches.length === 1) {
          pan = { x: e.touches[0].clientX, y: e.touches[0].clientY, start: viewRef.current };
        }
      }
      if (e.touches.length === 0) pan = null;
    };

    el.addEventListener("touchstart", onStart, { passive: false });
    el.addEventListener("touchmove", onMove, { passive: false });
    el.addEventListener("touchend", onEnd);
    el.addEventListener("touchcancel", onEnd);
    return () => {
      el.removeEventListener("touchstart", onStart);
      el.removeEventListener("touchmove", onMove);
      el.removeEventListener("touchend", onEnd);
      el.removeEventListener("touchcancel", onEnd);
    };
  }, []);

  /** Tap (or click): enlarge around that point, or back to fit. */
  const toggle = (clientX: number, clientY: number) => {
    if (moved.current) return;
    setAnimate(true);
    if (viewRef.current.s > 1.01) return commit(IDENTITY);
    const r = frame.current!.getBoundingClientRect();
    const dx = clientX - (r.left + r.width / 2);
    const dy = clientY - (r.top + r.height / 2);
    commitRef.current(clamp(img.current, { s: TAP_SCALE, x: dx * (1 - TAP_SCALE), y: dy * (1 - TAP_SCALE) }));
  };

  return (
    <div
      ref={frame}
      onClick={(e) => toggle(e.clientX, e.clientY)}
      className="flex size-full items-center justify-center overflow-hidden"
      // At 1× the browser handles sideways swipes (between photos); zoomed, every gesture is ours.
      style={{ touchAction: zoomed ? "none" : "pan-x" }}
    >
      {/* Authenticated, never-changing URL: no next/image optimizer. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        ref={img}
        src={src}
        alt={alt}
        loading={eager ? "eager" : "lazy"}
        draggable={false}
        className="max-h-full max-w-full rounded-control object-contain select-none"
        style={{
          transform: `translate3d(${view.x}px, ${view.y}px, 0) scale(${view.s})`,
          transition: animate ? "transform 0.22s cubic-bezier(0.2, 0.8, 0.2, 1)" : "none",
          willChange: "transform",
          cursor: zoomed ? "zoom-out" : "zoom-in",
        }}
      />
    </div>
  );
}

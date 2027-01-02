/* Number and text helpers for story slides. */

import { comparePercent } from "@/lib/recap";

export const whole = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });
export const compact = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });
export const oneDecimal = new Intl.NumberFormat("en-US", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

/** "3 photos", "1 person" / "2 people". */
export const plural = (n: number, one: string, many = `${one}s`) => `${whole.format(n)} ${n === 1 ? one : many}`;

export type Versus = { direction: "up" | "down" | "same"; text: string };

/** "34% more than your usual day" / "12% less…" / "About the same as your usual day"; null without a comparison. */
export function versusPercent(value: number, other: number | null, noun: string): Versus | null {
  const pct = comparePercent(value, other);
  if (pct === null) return null;
  if (Math.abs(pct) < 5) return { direction: "same", text: `About the same as ${noun}` };
  return { direction: pct > 0 ? "up" : "down", text: `${Math.abs(pct)}% ${pct > 0 ? "more" : "less"} than ${noun}` };
}

/** Mood and other 1–10 scales: "1.3 higher than last month". */
export function versusPoints(value: number, other: number | null, noun: string): Versus | null {
  if (other === null) return null;
  const diff = value - other;
  if (Math.abs(diff) < 0.3) return { direction: "same", text: `About the same as ${noun}` };
  return { direction: diff > 0 ? "up" : "down", text: `${oneDecimal.format(Math.abs(diff))} ${diff > 0 ? "higher" : "lower"} than ${noun}` };
}

/** "1h 5m" / "42m", for DurationText. */
export function formatMinutes(minutes: number) {
  const m = Math.round(minutes);
  const h = Math.floor(m / 60);
  const rest = m % 60;
  return h ? (rest ? `${h}h ${rest}m` : `${h}h`) : `${rest}m`;
}

/** Up to `n` items spread evenly over the whole list (from start to end). */
export function spread<T>(items: T[], n: number): T[] {
  if (items.length <= n) return items;
  return Array.from({ length: n }, (_, i) => items[Math.round((i * (items.length - 1)) / (n - 1))]);
}

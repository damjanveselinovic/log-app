"use client";

import { NumberInput } from "./NumberInput";

/**
 * Hours + minutes entry in the Screen Time style: "5h 49m" with small units and
 * tight spacing. Each box is as wide as its digits, but its tap area is padded
 * to a full 44pt square. Empty boxes show "–". Calls back with total minutes.
 */
export function DurationInput({
  id,
  minutes,
  max,
  label,
  onChange,
}: {
  id?: string;
  minutes: number | null;
  max: number;
  label: string;
  onChange: (minutes: number | null) => void;
}) {
  const hours = minutes === null ? null : Math.floor(minutes / 60);
  const mins = minutes === null ? null : minutes % 60;
  const set = (h: number | null, m: number | null) => {
    const total = h === null && m === null ? null : (h ?? 0) * 60 + (m ?? 0);
    onChange(total === null ? null : Math.min(max, total));
  };
  // Width in digits (tabular figures are 1ch each); the dash placeholder needs one.
  const width = (v: number | null) => ({ width: `calc(${Math.max(1, String(v ?? "").length)}ch + 2px)` });
  const box = "-my-3 box-content py-3 text-headline font-semibold";
  const unit = "text-footnote font-semibold text-label-2";

  return (
    <span className="flex shrink-0 items-baseline">
      <NumberInput
        id={id}
        aria-label={`${label} hours`}
        value={hours}
        max={Math.floor(max / 60)}
        placeholder="–"
        className={`${box} -ml-4 pl-4`}
        style={width(hours)}
        onValueChange={(h) => set(h, mins)}
      />
      <span aria-hidden className={`${unit} ml-[0.1em]`}>
        h
      </span>
      <NumberInput
        aria-label={`${label} minutes`}
        value={mins}
        max={59}
        placeholder="–"
        className={`${box} -ml-3 pl-4`}
        style={width(mins)}
        onValueChange={(m) => set(hours, m)}
      />
      <span aria-hidden className={`${unit} ml-[0.1em]`}>
        m
      </span>
    </span>
  );
}

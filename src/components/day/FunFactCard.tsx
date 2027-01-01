"use client";

import { useState } from "react";
import { Card, Section } from "@/components/ui/Card";
import { RefreshIcon } from "@/components/ui/icons";
import { formatDayMonthLong } from "@/lib/dates";
import type { FunFact } from "@/lib/server/fun-facts";

/** Same starting fact all day, different each day. */
function seededIndex(date: string, length: number) {
  let hash = 0;
  for (const ch of date) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  return hash % length;
}

export function FunFactCard({ facts, date }: { facts: FunFact[]; date: string }) {
  const [index, setIndex] = useState(() => seededIndex(date, facts.length));
  const [spins, setSpins] = useState(0);
  const fact = facts[index % facts.length];
  const onThisDay = formatDayMonthLong(date);

  return (
    <Section title="Fun fact of the day" footer="From Wikipedia's “On this day”.">
      <Card className="relative p-4 pr-16">
        <div aria-live="polite">
        <div key={index} className="motion-safe:animate-swap">
          <p className="text-footnote font-semibold tracking-wide text-label-2 uppercase">
            {fact.year !== null ? `${onThisDay}, ${fact.year}` : onThisDay}
          </p>
          <p className="mt-1.5 text-body break-words italic">{fact.text}</p>
          {fact.url && (
            <a
              href={fact.url}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-2 inline-block py-1 text-subhead text-accent active:opacity-60"
            >
              Read more{fact.title ? ` about ${fact.title}` : ""}
            </a>
          )}
        </div>
        </div>
        {facts.length > 1 && (
          <button
            type="button"
            aria-label="Show another fun fact"
            onClick={() => {
              setIndex((i) => (i + 1) % facts.length);
              setSpins((s) => s + 1);
            }}
            className="absolute top-3 right-3 flex size-11 items-center justify-center rounded-full bg-fill text-accent transition active:scale-90 active:bg-fill-strong"
          >
            <RefreshIcon
              size={20}
              className="transition-transform duration-500 ease-apple motion-reduce:transition-none"
              style={{ transform: `rotate(${spins * 360}deg)` }}
            />
          </button>
        )}
      </Card>
    </Section>
  );
}

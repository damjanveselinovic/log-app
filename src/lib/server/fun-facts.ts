import "server-only";
import { eq } from "drizzle-orm";
import { cacheLife } from "next/cache";
import { getDb } from "@/db";
import { funFacts } from "@/db/schema";
import { addDays } from "@/lib/dates";

/*
 * "Fun fact of the day" from Wikipedia's "On this day" feed (no API key).
 * Documented at https://api.wikimedia.org/wiki/Feed_API/Reference/On_this_day
 * (Wikifeeds; marked for gradual deprecation from July 2026, so the Wikipedia
 * REST route with the same data is also asked).
 * A date's facts never change, so the filtered list is stored in Postgres
 * (fun_facts) the first time and read from there afterwards, on every server
 * instance; each instance also keeps it in memory ("use cache"). Tomorrow's facts
 * are fetched after a response, so a new day rarely waits on Wikipedia.
 * Wikimedia asks for an identifying User-Agent, kept generic here.
 */

export type FunFact = { year: number | null; text: string; title: string | null; url: string | null };

type FeedEvent = {
  text?: string;
  year?: number;
  pages?: {
    titles?: { normalized?: string };
    description?: string;
    content_urls?: { mobile?: { page?: string }; desktop?: { page?: string } };
  }[];
};

const SOURCES = [
  (type: string, mm: string, dd: string) => `https://api.wikimedia.org/feed/v1/wikipedia/en/onthisday/${type}/${mm}/${dd}`,
  (type: string, mm: string, dd: string) => `https://en.wikipedia.org/api/rest_v1/feed/onthisday/${type}/${mm}/${dd}`,
];
const USER_AGENT = "LogApp/1.0 (personal self-hosted journal app)";

/**
 * Topics that aren't "fun": war and violence, disasters, crime, death, disease.
 * Matched against the event text and its linked articles' short descriptions.
 */
const GRIM = new RegExp(
  "\\b(" +
    [
      "wars?", "warfare", "battles?", "invasions?", "invades?", "invaded", "attacks?", "attacked", "bomb\\w*", "massacres?",
      "kill\\w*", "deaths?", "dead", "dies", "died", "murder\\w*", "assassinat\\w*", "terror\\w*", "shoot\\w*", "shot",
      "genocide", "holocaust", "disasters?", "earthquakes?", "tsunamis?", "hurricanes?", "cyclones?", "typhoons?", "floods?",
      "famine", "fires?", "explosions?", "explodes?", "exploded", "crash\\w*", "sank", "sinks?", "sinking", "executed",
      "executions?", "coups?", "riots?", "sieges?", "crimes?", "criminals?", "hijack\\w*", "hostages?", "epidemics?",
      "pandemics?", "military", "troops", "army", "armies", "soldiers?", "navy", "naval", "occupation", "occupied",
      "rebels?", "rebellion", "revolts?", "insurgen\\w*", "conflicts?", "nuclear", "weapons?", "missiles?", "gunmen",
      "violence", "violent", "victims?", "casualt\\w*", "injur\\w*", "suicide", "prisoners?", "camps?", "deported",
      "deportations?", "persecut\\w*", "slaves?", "slavery", "lynch\\w*", "abduct\\w*", "kidnap\\w*", "raids?", "fighting",
      "surrender\\w*", "ceasefire", "armistice", "fatal\\w*", "accidents?", "derail\\w*", "collapses?", "collapsed", "storms?",
      "volcan\\w*", "erupt\\w*", "plague", "outbreaks?", "war crimes", "martial", "nazi\\w*", "fascis\\w*", "dictator\\w*",
      "regime", "purges?", "arrested", "sentenced", "trial", "imprison\\w*", "scandal", "assault\\w*", "rape\\w*", "torture\\w*",
    ].join("|") +
    ")\\b",
  "i",
);

function toFacts(events: FeedEvent[]): FunFact[] {
  const out: FunFact[] = [];
  const seen = new Set<string>();
  for (const e of events) {
    const text = e.text?.trim();
    if (!text || text.length < 25 || seen.has(text)) continue;
    const descriptions = (e.pages ?? []).map((p) => p.description ?? "").join(" ");
    if (GRIM.test(text) || GRIM.test(descriptions)) continue;
    seen.add(text);
    const page = e.pages?.[0];
    const url = page?.content_urls?.mobile?.page ?? page?.content_urls?.desktop?.page ?? null;
    out.push({
      year: typeof e.year === "number" ? e.year : null,
      text,
      title: page?.titles?.normalized ?? null,
      // Only ever link to Wikipedia itself.
      url: url && /^https:\/\/[a-z-]+(\.m)?\.wikipedia\.org\//.test(url) ? url : null,
    });
  }
  return out;
}

async function fetchJson(url: string, signal: AbortSignal): Promise<Record<string, FeedEvent[]>> {
  const res = await fetch(url, {
    headers: { "User-Agent": USER_AGENT, "Api-User-Agent": USER_AGENT, Accept: "application/json" },
    signal,
  });
  if (!res.ok) throw new Error(`On this day: HTTP ${res.status}`);
  return res.json();
}

/**
 * Fresh from Wikipedia: both sources at once, the first complete answer wins and
 * the other is cancelled; gives up after 4 s.
 */
async function fetchFacts(monthDay: string): Promise<FunFact[]> {
  const [mm, dd] = monthDay.split("-");
  const done = new AbortController();
  const signal = AbortSignal.any([done.signal, AbortSignal.timeout(4000)]);
  try {
    return await Promise.any(
      SOURCES.map(async (source) => {
        // "selected" holds the editors' picks; "events" has many more to refresh through.
        const [selected, events] = await Promise.all([
          fetchJson(source("selected", mm, dd), signal).then((d) => d.selected ?? []),
          fetchJson(source("events", mm, dd), signal).then((d) => d.events ?? []),
        ]);
        return toFacts([...selected, ...events]).slice(0, 40);
      }),
    );
  } catch (err) {
    throw err instanceof AggregateError ? (err.errors[0] ?? err) : err;
  } finally {
    done.abort();
  }
}

/** Stored facts for a calendar day, fetching and storing them first if needed. */
async function storedFacts(monthDay: string): Promise<FunFact[]> {
  const db = getDb();
  const [row] = await db.select({ facts: funFacts.facts }).from(funFacts).where(eq(funFacts.monthDay, monthDay));
  if (row) return row.facts as FunFact[];
  const facts = await fetchFacts(monthDay);
  await db.insert(funFacts).values({ monthDay, facts }).onConflictDoNothing();
  return facts;
}

/**
 * Filtered facts for a calendar day ("12-31"), most notable first. Throws if
 * no source answered (errors are not cached, so the next visit tries again).
 */
async function loadFacts(monthDay: string): Promise<FunFact[]> {
  "use cache";
  cacheLife("days");
  return storedFacts(monthDay);
}

const isIsoDate = (date: string) => /^\d{4}-\d{2}-\d{2}$/.test(date);

/** Facts for an ISO date's month and day, or [] if Wikipedia can't be reached. */
export async function getFunFacts(date: string): Promise<FunFact[]> {
  if (!isIsoDate(date)) return [];
  try {
    return await loadFacts(date.slice(5));
  } catch (err) {
    console.warn("[fun-facts] unavailable:", err instanceof Error ? err.message : err);
    return [];
  }
}

/** Makes sure the next day's facts are stored. For `after()`: never throws. */
export async function prepareNextDayFacts(date: string): Promise<void> {
  if (!isIsoDate(date)) return;
  try {
    await storedFacts(addDays(date, 1).slice(5));
  } catch (err) {
    console.warn("[fun-facts] couldn't prepare tomorrow:", err instanceof Error ? err.message : err);
  }
}

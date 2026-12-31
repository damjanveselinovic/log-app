import "server-only";
import { cacheLife } from "next/cache";

/*
 * "Fun fact of the day" from Wikipedia's "On this day" feed (no API key).
 * Documented at https://api.wikimedia.org/wiki/Feed_API/Reference/On_this_day
 * (Wikifeeds; marked for gradual deprecation from July 2026, so the Wikipedia
 * REST route with the same data is the fallback).
 * Fetched on the server and cached per calendar day; Wikimedia asks for an
 * identifying User-Agent, kept generic here.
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

async function fetchJson(url: string): Promise<Record<string, FeedEvent[]>> {
  const res = await fetch(url, {
    headers: { "User-Agent": USER_AGENT, "Api-User-Agent": USER_AGENT, Accept: "application/json" },
    signal: AbortSignal.timeout(6000),
  });
  if (!res.ok) throw new Error(`On this day: HTTP ${res.status}`);
  return res.json();
}

/**
 * Filtered facts for a calendar day ("12-31"), most notable first. Throws if
 * no source answered (errors are not cached, so the next visit tries again).
 */
async function loadFacts(monthDay: string): Promise<FunFact[]> {
  "use cache";
  cacheLife("days");
  const [mm, dd] = monthDay.split("-");

  let lastError: unknown;
  for (const source of SOURCES) {
    try {
      // "selected" holds the editors' picks; "events" has many more to refresh through.
      const [selected, events] = await Promise.all([
        fetchJson(source("selected", mm, dd)).then((d) => d.selected ?? []),
        fetchJson(source("events", mm, dd)).then((d) => d.events ?? []),
      ]);
      return toFacts([...selected, ...events]).slice(0, 40);
    } catch (err) {
      lastError = err;
    }
  }
  throw lastError;
}

/** Facts for an ISO date's month and day, or [] if Wikipedia can't be reached. */
export async function getFunFacts(date: string): Promise<FunFact[]> {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return [];
  try {
    return await loadFacts(date.slice(5));
  } catch (err) {
    console.warn("[fun-facts] unavailable:", err instanceof Error ? err.message : err);
    return [];
  }
}

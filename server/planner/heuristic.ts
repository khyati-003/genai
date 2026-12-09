import type { ChatResponse, SearchResults, TripBrief } from "../../shared/types";
import type { TravelProvider } from "../providers/types";
import { DESTINATIONS } from "../data/destinations";
import { addDays, isIsoDate, nightsBetween, todayIso } from "../lib/dates";
import { executeTool, type ToolResultData } from "../tools";
import { sanitizeSingleLine } from "../security";

/**
 * Deterministic fallback planner, used when Ollama is unavailable or fails.
 * It performs the same allowlisted, validated tool calls as the LLM path, so
 * the app still demonstrates safe tool calling end to end — labeled clearly as
 * a heuristic planner rather than pretending to be the model.
 */

const WORD_NUMBERS: Record<string, number> = {
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
};

const STOPWORDS = new Set([
  "the", "and", "for", "with", "from", "that", "this", "some", "somewhere", "want", "would", "like",
  "need", "looking", "plan", "planning", "trip", "travel", "please", "help", "find", "show", "give",
  "about", "into", "near", "around", "under", "over", "next", "weekend", "week", "weeks", "month",
  "months", "days", "day", "night", "nights", "adults", "adult", "people", "guests", "party", "solo",
  "going", "go", "visit", "book", "booking", "stay", "hotel", "flight", "flights", "cheap", "cheapest",
  "nice", "good", "best", "our", "your", "city", "town", "there", "here", "two", "three", "four",
  "five", "couple", "family", "budget",
]);

export interface InferOptions {
  now?: Date;
}

/** Best-effort extraction of trip parameters from free text. Never authoritative:
 *  the user can always edit the brief in the UI. */
export function inferBrief(message: string, base: TripBrief, options: InferOptions = {}): TripBrief {
  const text = message.toLowerCase();
  const today = todayIso(options.now ?? new Date());
  const next: TripBrief = { ...base, interests: [...base.interests] };

  // Travellers
  const pax =
    /(\d+)\s*(?:adults?|people|travell?ers?|guests?|pax)\b/.exec(text) ??
    /(?:party of|for|group of)\s+(\d+)\b/.exec(text);
  if (pax) {
    const count = Number(pax[1]);
    if (count >= 1 && count <= 9) next.travelers = count;
  } else if (/\b(solo|by myself)\b/.test(text)) {
    next.travelers = 1;
  } else if (/\b(couple|two of us|for two)\b/.test(text)) {
    next.travelers = 2;
  } else {
    const wordPax = /(?:party of|for|group of)\s+(one|two|three|four|five|six)\b/.exec(text);
    if (wordPax) next.travelers = WORD_NUMBERS[wordPax[1]!] ?? next.travelers;
  }

  // Nightly budget
  const budget =
    /(?:under|below|max(?:imum)?|budget(?:\s*of)?|up to)\s*[$€£]?\s*(\d{2,5})\s*(?:a|per|\/)?\s*night/.exec(text) ??
    /\$\s?(\d{2,5})\s*(?:a|per|\/)\s*night/.exec(text);
  if (budget) {
    const amount = Number(budget[1]);
    if (amount >= 20 && amount <= 10_000) next.budgetPerNight = amount;
  }

  // Explicit ISO range, then "Mar 14 to Mar 18", then relative shapes.
  const isoRange = /(\d{4}-\d{2}-\d{2}).*?(\d{4}-\d{2}-\d{2})/.exec(message);
  if (isoRange && isIsoDate(isoRange[1]) && isIsoDate(isoRange[2]) && nightsBetween(isoRange[1], isoRange[2]) > 0) {
    next.startDate = isoRange[1];
    next.endDate = isoRange[2];
  } else {
    const monthRange =
      /\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+(\d{1,2})(?:\s*(?:to|-|–|until)\s*(?:[a-z]+\s+)?(\d{1,2}))?/i.exec(
        message,
      );
    if (monthRange) {
      const year = Number(today.slice(0, 4));
      const start = isoFromParts(year, monthRange[1]!, Number(monthRange[2]));
      const endDay = monthRange[3] ? Number(monthRange[3]) : Number(monthRange[2]) + 3;
      if (start) {
        let end = isoFromParts(year, monthRange[1]!, endDay);
        if (end && end <= start) end = addDays(start, 3);
        if (end) {
          next.startDate = start;
          next.endDate = end;
        }
      }
    } else if (/\bnext weekend\b/.test(text)) {
      const weekday = new Date(`${today}T00:00:00Z`).getUTCDay();
      const toSaturday = (6 - weekday + 7) % 7 || 7;
      next.startDate = addDays(today, toSaturday);
      next.endDate = addDays(next.startDate, 2);
    } else if (/\bthis weekend\b/.test(text)) {
      const weekday = new Date(`${today}T00:00:00Z`).getUTCDay();
      const toSaturday = (6 - weekday + 7) % 7;
      next.startDate = addDays(today, toSaturday);
      next.endDate = addDays(next.startDate, 2);
    } else {
      const nightsMatch = /(\d+)\s*night/.exec(text);
      const inWeeks = /in\s+(\d+)\s*week/.exec(text);
      let start = next.startDate;
      if (inWeeks) start = addDays(today, Number(inWeeks[1]) * 7);
      if (nightsMatch) {
        const nights = Number(nightsMatch[1]);
        if (nights >= 1 && nights <= 30) {
          next.startDate = start;
          next.endDate = addDays(start, nights);
        }
      }
    }
  }

  // Destination: prefer a known catalogue place, then a free-text phrase.
  const known = DESTINATIONS.find((destination) => {
    const name = destination.name.toLowerCase().replace("í", "i");
    return text.includes(name) || text.includes(destination.country.toLowerCase());
  });
  if (known) next.destination = known.name;

  // Interests come from catalogue tags mentioned in the message.
  const tags = new Set<string>();
  for (const destination of DESTINATIONS) {
    for (const tag of destination.tags) {
      if (tag.length > 3 && new RegExp(`\\b${tag}\\b`).test(text)) tags.add(tag);
    }
  }
  if (tags.size > 0) next.interests = [...new Set([...next.interests, ...tags])].slice(0, 6);

  if (nightsBetween(next.startDate, next.endDate) <= 0) {
    next.endDate = addDays(next.startDate, 4);
  }
  return next;
}

function isoFromParts(year: number, monthName: string, day: number): string | null {
  const months = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
  const month = months.indexOf(monthName.slice(0, 3).toLowerCase()) + 1;
  if (month === 0 || day < 1 || day > 31) return null;
  const iso = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  return isIsoDate(iso) ? iso : null;
}

export function destinationQueryFor(message: string, brief: TripBrief): string {
  if (brief.destination) return brief.destination;
  const words = message
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, " ")
    .split(/\s+/)
    .filter((word) => word.length > 2 && !STOPWORDS.has(word) && !/^\d+$/.test(word));
  return sanitizeSingleLine(words.slice(0, 8).join(" "), 120) || "somewhere warm";
}

export interface HeuristicOutcome {
  reply: string;
  results: SearchResults;
  brief: TripBrief;
  trace: ChatResponse["toolTrace"];
  warnings: string[];
}

function mergeResults(target: SearchResults, data: ToolResultData): void {
  const add = <T extends { id: string }>(list: T[], incoming: T[] | undefined) => {
    for (const item of incoming ?? []) {
      if (!list.some((existing) => existing.id === item.id)) list.push(item);
    }
  };
  add(target.destinations, data.destinations);
  add(target.stays, data.stays);
  add(target.transport, data.transport);
  for (const estimate of data.estimates ?? []) {
    if (!target.estimates.some((existing) => existing.destinationId === estimate.destinationId)) {
      target.estimates.push(estimate);
    }
  }
  for (const note of data.notes ?? []) {
    if (!target.notes.includes(note)) target.notes.push(note);
  }
}

export async function runHeuristicTurn(input: {
  message: string;
  brief: TripBrief;
  provider: TravelProvider;
  now?: Date;
}): Promise<HeuristicOutcome> {
  const brief = inferBrief(input.message, input.brief, { now: input.now });
  const results: SearchResults = { destinations: [], stays: [], transport: [], estimates: [], notes: [] };
  const trace: ChatResponse["toolTrace"] = [];
  const warnings: string[] = [];

  const run = async (name: string, args: Record<string, unknown>) => {
    const started = Date.now();
    const result = await executeTool(name, args, { provider: input.provider });
    trace.push({
      tool: name,
      status: result.ok ? "ok" : result.status,
      summary: result.summary,
      durationMs: Date.now() - started,
    });
    if (!result.ok) warnings.push(`${name}: ${result.error.message}`);
    return result;
  };

  const query = destinationQueryFor(input.message, brief);
  const found = await run("search_destinations", {
    query,
    ...(brief.interests.length ? { interests: brief.interests } : {}),
    limit: 3,
  });

  if (!found.ok || !found.data.destinations?.length) {
    const all = await run("search_destinations", { query: "warm city nature", limit: 6 });
    if (all.ok) mergeResults(results, all.data);
    const available = results.destinations.map((destination) => destination.name);
    return {
      brief,
      results,
      trace,
      warnings,
      reply: available.length
        ? `I don't have a match for that in the demo inventory. The catalogue currently covers ${available.join(", ")}. Pick one and I'll price stays and transport against your dates.`
        : "I couldn't load the demo inventory. Check that the server is running and try again.",
    };
  }

  mergeResults(results, found.data);
  const destination = found.data.destinations[0]!;
  const stays = await run("search_stays", {
    destinationId: destination.id,
    checkIn: brief.startDate,
    checkOut: brief.endDate,
    travelers: brief.travelers,
    ...(brief.budgetPerNight ? { maxNightly: brief.budgetPerNight } : {}),
  });
  if (stays.ok) mergeResults(results, stays.data);

  const transport = await run("search_transport", {
    destinationId: destination.id,
    date: brief.startDate,
    travelers: brief.travelers,
    ...(brief.origin ? { origin: brief.origin } : {}),
  });
  if (transport.ok) mergeResults(results, transport.data);

  const nights = nightsBetween(brief.startDate, brief.endDate);
  const cheapestStay = results.stays[0];
  const cheapestTransport = results.transport[0];
  const parts: string[] = [
    `${destination.name}, ${destination.country} — ${destination.tagline.toLowerCase()}. ${nights} nights for ${brief.travelers} from ${brief.startDate}.`,
  ];
  parts.push(
    cheapestStay
      ? `Stays start at ${destination.currency} ${cheapestStay.nightlyRate}/night (${cheapestStay.name}, ${cheapestStay.neighborhood}).`
      : "No stays matched those dates, party size and filters.",
  );
  if (cheapestTransport) {
    parts.push(
      `Cheapest transport: ${cheapestTransport.carrier} at ${destination.currency} ${cheapestTransport.total} total.`,
    );
  }
  parts.push(
    "These are demo prices, not live availability. Open the options board to save, compare or build an itinerary.",
  );

  return { brief, results, trace, warnings, reply: parts.join(" ") };
}

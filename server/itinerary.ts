import type { Itinerary, ItineraryDay, ItineraryItem } from "../shared/types";
import { DESTINATIONS, toDestination, type DestinationRecord } from "./data/destinations";
import { addDays, formatDate, formatWeekday, nightsBetween, offsetLabel, timeDifference } from "./lib/dates";

const SLOTS: ItineraryItem["slot"][] = ["Morning", "Afternoon", "Evening"];

function dayItems(record: DestinationRecord, index: number, totalDays: number): ItineraryItem[] {
  const highlights = record.highlights;
  return SLOTS.map((slot, slotIndex) => {
    if (index === 0 && slot === "Morning") {
      return {
        slot,
        title: "Arrive and settle in",
        detail: `Check-in is usually from 15:00. Drop bags, buy a transit card, and keep the first afternoon light. Local time in ${record.name}: ${record.timezoneLabel}.`,
      };
    }
    if (index === totalDays - 1 && slot === "Evening") {
      return {
        slot,
        title: "Pack and plan the exit",
        detail: "Check out by 11:00. Confirm tomorrow's transfer and leave time for passport control or station queues.",
      };
    }
    const highlight = highlights[(index * SLOTS.length + slotIndex) % highlights.length]!;
    return {
      slot,
      title: highlight.title,
      detail: `${highlight.blurb} (${highlight.category})`,
    };
  });
}

export function buildItinerary(input: {
  destinationId: string;
  checkIn: string;
  checkOut: string;
  travelers: number;
  stay?: { id: string; name: string; neighborhood: string; nightlyRate: number } | null;
  originTimezone?: string | null;
  estimatedStayTotal?: number | null;
  now?: Date;
}): Itinerary | null {
  const record = DESTINATIONS.find((destination) => destination.id === input.destinationId);
  if (!record) return null;
  const nights = nightsBetween(input.checkIn, input.checkOut);
  if (nights <= 0) return null;
  const destination = toDestination(record);
  const days: ItineraryDay[] = [];
  const dayCount = nights;

  for (let index = 0; index < dayCount; index += 1) {
    const date = addDays(input.checkIn, index);
    days.push({
      date,
      weekday: formatWeekday(date, record.timezone),
      label: formatDate(date, record.timezone, { weekday: undefined }),
      localOffset: offsetLabel(record.timezone, date),
      items: dayItems(record, index, dayCount),
      note:
        index === 0
          ? `Jet-lag tip: get daylight within an hour of landing and eat at local dinner time.`
          : index === dayCount - 1
            ? "Last full day — book any timed entry you still want tonight."
            : null,
    });
  }

  const notes = [
    "Generated from demo catalogue data. Opening hours, closures and availability are not verified — check official sources before you travel.",
    `Currency: ${destination.practical.currency}. Cards are widely accepted, but keep some cash for markets.`,
    `Plugs: ${destination.practical.plug}. Pack an adapter.`,
    `Tipping: ${destination.practical.tipping}`,
    `Getting around: ${destination.practical.gettingAround}`,
  ];

  return {
    id: `it-${record.id}-${input.checkIn}-${nights}`,
    destinationId: record.id,
    destinationName: record.name,
    currency: record.currency,
    timezone: record.timezone,
    timezoneLabel: record.timezoneLabel,
    checkIn: input.checkIn,
    checkOut: input.checkOut,
    nights,
    travelers: input.travelers,
    originTimezone: input.originTimezone ?? null,
    timeDifference: timeDifference(record.timezone, input.originTimezone ?? null, input.checkIn),
    stay: input.stay ?? null,
    estimatedStayTotal: input.estimatedStayTotal ?? null,
    days,
    practical: destination.practical,
    notes,
    createdAt: (input.now ?? new Date()).toISOString(),
  };
}

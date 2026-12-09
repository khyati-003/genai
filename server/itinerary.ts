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
        detail: `Check-in is usually from 14:00. Drop bags, buy water, and keep the first afternoon light. ${record.name} runs on ${record.timezoneLabel}.`,
      };
    }
    if (index === totalDays - 1 && slot === "Evening") {
      return {
        slot,
        title: "Pack and plan the exit",
        detail: "Check out by 11:00. Confirm the airport or station transfer and leave time for traffic and security queues.",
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
          ? "Travel-day tip: keep the first day light and confirm the transfer time with your stay."
          : index === dayCount - 1
            ? "Last full day — book any timed entry you still want tonight."
            : null,
    });
  }

  const notes = [
    "Generated from demo catalogue data. Opening hours, closures and availability are not verified — check official sources before you travel.",
    `Currency: ${destination.practical.currency}. Cards and UPI are widely accepted, but keep some cash for small shops.`,
    `Plugs: ${destination.practical.plug}. Most Indian sockets also take two-pin plugs; pack an adapter for earthed devices.`,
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

import type { Destination, StayOption, StayStyle, TransportMode, TransportOption } from "../../shared/types";
import { nightsBetween } from "../lib/dates";
import {
  DESTINATIONS,
  findDestinationRecord,
  findStaySeed,
  toDestination,
  toStayOption,
  type DestinationRecord,
} from "../data/destinations";
import { ProviderError, type BookingInput, type ProviderBooking, type StayContext, type TravelProvider } from "./types";

/**
 * Deterministic mock inventory. Prices are derived from the catalogue plus a
 * stable hash of destination/date so repeated searches agree with each other,
 * which lets saved items and quotes be re-resolved without storing prices.
 */
function stableHash(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function jitter(seed: string, spread = 0.16): number {
  const unit = (stableHash(seed) % 1000) / 1000;
  return 1 + (unit * 2 - 1) * spread;
}

function scoreDestination(record: DestinationRecord, tokens: string[], interests: string[]): number {
  if (tokens.length === 0) return 1;
  const haystack = [record.name, record.country, record.region, record.tagline, ...record.tags]
    .join(" ")
    .toLowerCase();
  let score = 0;
  for (const token of tokens) {
    if (record.name.toLowerCase() === token) score += 12;
    else if (record.name.toLowerCase().startsWith(token)) score += 8;
    else if (record.name.toLowerCase().includes(token)) score += 6;
    else if (record.country.toLowerCase().includes(token)) score += 4;
    else if (record.tags.some((tag) => tag.includes(token))) score += 4;
    else if (record.region.toLowerCase().includes(token)) score += 2;
    else if (record.tagline.toLowerCase().includes(token)) score += 1;
  }
  // Interest tags are a softer signal than a direct place match.
  for (const interest of interests) {
    if (record.tags.some((tag) => tag.includes(interest.toLowerCase()))) score += 2;
  }
  if (score > 0) {
    const seasonal = record.bestMonths.some((month) => haystack.includes(month.toLowerCase()));
    if (seasonal) score += 0.5;
  }
  return score;
}

const STYLE_ORDER: StayStyle[] = ["budget", "comfort", "boutique", "luxury"];

function generateTransport(
  record: DestinationRecord,
  date: string,
  travelers: number,
  origin: string | undefined,
  mode: TransportMode | undefined,
): TransportOption[] {
  const options: TransportOption[] = [];
  const originLabel = origin?.trim() || "Your city";
  const minutes = record.transport.flightMinutes;
  // Demo domestic fare in INR: a fixed component plus time in the air.
  const baseFare = Math.round(
    (2200 + minutes * 22) * jitter(`${record.id}-${date}-${originLabel.toLowerCase()}`),
  );

  if (mode !== "train") {
    record.transport.carriers.slice(0, 3).forEach((carrier, index) => {
      const multiplier = [1, 0.86, 1.24][index] ?? 1;
      const fare = Math.max(1800, Math.round(baseFare * multiplier));
      const departHour = 6 + index * 5;
      const depart = `${String(departHour).padStart(2, "0")}:${index === 1 ? "45" : "15"}`;
      const duration = minutes + index * 55;
      const arrival = new Date(Date.UTC(2020, 0, 1, departHour, (index === 1 ? 45 : 15) + duration));
      options.push({
        id: `tr-${record.id}-flight-${index + 1}`,
        destinationId: record.id,
        destinationName: record.name,
        currency: record.currency,
        mode: "flight",
        carrier,
        service: `${index === 1 ? "1 stop" : "Direct"} · demo schedule`,
        originLabel,
        destinationLabel: `${record.transport.hubName} (${record.transport.hub})`,
        date,
        departLocal: depart,
        arriveLocal: `${String(arrival.getUTCHours()).padStart(2, "0")}:${String(arrival.getUTCMinutes()).padStart(2, "0")}`,
        durationMinutes: duration,
        stops: index === 1 ? 1 : 0,
        pricePerTraveler: fare,
        travelers,
        total: fare * travelers,
        carbonKg: Math.round((minutes / 60) * 92 * travelers),
        note: "Demo fare in INR. Cabin bag only; seat and baggage fees are not included.",
      });
    });
  }

  if (record.transport.trainMinutes && mode !== "flight") {
    const fare = Math.max(450, Math.round(baseFare * 0.45));
    const hours = Math.floor(record.transport.trainMinutes / 60);
    const mins = record.transport.trainMinutes % 60;
    const trainArrival = new Date(Date.UTC(2020, 0, 1, 8, 20 + record.transport.trainMinutes));
    options.push({
      id: `tr-${record.id}-train-1`,
      destinationId: record.id,
      destinationName: record.name,
      currency: record.currency,
      mode: "train",
      carrier: record.transport.trainCarrier ?? "Regional rail",
      service: `Rail · ${hours}h ${String(mins).padStart(2, "0")}m · demo schedule`,
      originLabel,
      destinationLabel: `${record.name} central station`,
      date,
      departLocal: "08:20",
      arriveLocal: `${String(trainArrival.getUTCHours()).padStart(2, "0")}:${String(trainArrival.getUTCMinutes()).padStart(2, "0")}`,
      durationMinutes: record.transport.trainMinutes,
      stops: 1,
      pricePerTraveler: fare,
      travelers,
      total: fare * travelers,
      carbonKg: Math.round((record.transport.trainMinutes / 60) * 14 * travelers),
      note: "Demo fare in INR. Seat reservation included; carry a photo ID.",
    });
  }

  return options.map((option) => {
    const total = option.pricePerTraveler * travelers;
    return { ...option, travelers, total };
  });
}

export class MockTravelProvider implements TravelProvider {
  readonly meta = {
    id: "mock",
    label: "Demo inventory · local mock data",
    simulated: true,
    booking: "mock" as const,
  };

  async searchDestinations({ query, interests = [], limit = 4 }: { query: string; interests?: string[]; limit?: number }): Promise<Destination[]> {
    const tokens = query
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((token) => token.length > 2)
      .slice(0, 8);
    const scored = DESTINATIONS.map((record) => ({ record, score: scoreDestination(record, tokens, interests) }))
      .filter((entry) => entry.score > 0)
      .sort((a, b) => b.score - a.score || (a.record.stays[0]?.nightlyRate ?? 0) - (b.record.stays[0]?.nightlyRate ?? 0))
      .slice(0, Math.min(Math.max(limit, 1), 30));
    return scored.map((entry) => toDestination(entry.record));
  }

  async getDestination(id: string): Promise<Destination | null> {
    const record = findDestinationRecord(id);
    return record ? toDestination(record) : null;
  }

  async searchStays({ destinationId, checkIn, checkOut, travelers, maxNightly, style }: import("./types").StayQuery): Promise<StayOption[]> {
    const record = findDestinationRecord(destinationId);
    if (!record) return [];
    const nights = nightsBetween(checkIn, checkOut);
    if (nights <= 0) return [];
    let stays = record.stays;
    if (style) {
      const index = STYLE_ORDER.indexOf(style);
      // Keep nearby styles so a "luxury" request never returns an empty list;
      // the response is ordered by closeness to the request.
      stays = [...stays].sort(
        (a, b) => Math.abs(STYLE_ORDER.indexOf(a.style) - index) - Math.abs(STYLE_ORDER.indexOf(b.style) - index),
      );
    } else {
      stays = [...stays].sort((a, b) => a.nightlyRate - b.nightlyRate);
    }
    return stays
      .filter((stay) => (maxNightly ? stay.nightlyRate <= maxNightly : true))
      .map((stay) => toStayOption(record, stay, { checkIn, checkOut, nights }))
      .filter((stay) => stay.maxGuests >= travelers)
      .slice(0, 8);
  }

  async getStay(id: string, ctx: StayContext): Promise<StayOption | null> {
    const found = findStaySeed(id);
    if (!found) return null;
    const nights = nightsBetween(ctx.checkIn, ctx.checkOut);
    if (nights <= 0) return null;
    return toStayOption(found.destination, found.stay, {
      checkIn: ctx.checkIn,
      checkOut: ctx.checkOut,
      nights,
    });
  }

  async searchTransport(query: import("./types").TransportQuery): Promise<TransportOption[]> {
    const record = findDestinationRecord(query.destinationId);
    if (!record) return [];
    const options = generateTransport(record, query.date, query.travelers, query.origin, query.mode);
    return options.sort((a, b) => a.total - b.total).slice(0, 6);
  }

  async getTransport(id: string, query: import("./types").TransportQuery): Promise<TransportOption | null> {
    const options = await this.searchTransport({ ...query, mode: undefined });
    return options.find((option) => option.id === id) ?? null;
  }

  async book(input: BookingInput): Promise<ProviderBooking> {
    // The mock provider never creates a real reservation.
    const reference = `DEMO-${new Bun.CryptoHasher("sha256")
      .update(`${input.stayId}:${input.idempotencyKey}`)
      .digest("hex")
      .slice(0, 8)
      .toUpperCase()}`;
    return { reference, simulated: true, status: "demo_confirmed" };
  }
}

export const mockProvider = new MockTravelProvider();

export { DESTINATIONS as MOCK_DESTINATIONS, ProviderError };

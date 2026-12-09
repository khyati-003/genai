import { z } from "zod";
import { INTEREST_OPTIONS } from "../shared/types";
import type { Destination, StayOption, TransportOption, TripBrief, TripEstimate } from "../shared/types";
import { nightsBetween } from "./lib/dates";
import { dailyAllowance, priceStay } from "./pricing";
import type { TravelProvider } from "./providers/types";
import { briefSchema, idSchema, isoDateSchema } from "./validation";

/**
 * Deterministic trip planning for the main search form. This path does not
 * call a model: it runs the same validated provider searches as the chat
 * tools, so a first-time visitor gets prices and options immediately.
 */

export const planRequestSchema = z
  .object({
    origin: z.string().trim().max(60).default(""),
    destinationId: idSchema,
    startDate: isoDateSchema,
    endDate: isoDateSchema,
    travelers: z.number().int().min(1).max(9).default(2),
    budgetPerNight: z.number().int().min(500).max(200_000).nullable().optional(),
    interests: z.array(z.enum(INTEREST_OPTIONS)).max(6).default([]),
  })
  .strict()
  .refine((value) => nightsBetween(value.startDate, value.endDate) > 0, {
    message: "Check-out must be after check-in.",
    path: ["endDate"],
  })
  .refine((value) => nightsBetween(value.startDate, value.endDate) <= 30, {
    message: "Keep a single trip to 30 nights or fewer.",
    path: ["endDate"],
  });

export type PlanRequestInput = z.infer<typeof planRequestSchema>;

export interface PlanResult {
  destination: Destination;
  stays: StayOption[];
  transport: TransportOption[];
  estimate: TripEstimate | null;
  brief: TripBrief;
  notes: string[];
}

export async function buildPlan(input: PlanRequestInput, provider: TravelProvider): Promise<PlanResult | null> {
  const destination = await provider.getDestination(input.destinationId);
  if (!destination) return null;

  const [stays, transport] = await Promise.all([
    provider.searchStays({
      destinationId: destination.id,
      checkIn: input.startDate,
      checkOut: input.endDate,
      travelers: input.travelers,
      ...(input.budgetPerNight ? { maxNightly: input.budgetPerNight } : {}),
    }),
    provider.searchTransport({
      destinationId: destination.id,
      date: input.startDate,
      travelers: input.travelers,
      ...(input.origin ? { origin: input.origin } : {}),
    }),
  ]);

  const nights = nightsBetween(input.startDate, input.endDate);
  const stay = stays[0] ?? null;
  const transportOption = transport[0] ?? null;
  const priced = stay ? priceStay(stay) : null;
  const perDay = dailyAllowance(destination.priceBand) * input.travelers;
  const essentials = perDay * nights;

  const estimate: TripEstimate | null =
    stay && priced && transportOption
      ? {
          destinationId: destination.id,
          destinationName: destination.name,
          checkIn: input.startDate,
          checkOut: input.endDate,
          nights,
          travelers: input.travelers,
          currency: destination.currency,
          stay: { id: stay.id, name: stay.name, style: stay.style, nightlyRate: stay.nightlyRate },
          stayTotal: priced.total,
          transport: {
            mode: transportOption.mode,
            carrier: transportOption.carrier,
            total: transportOption.total,
          },
          transportTotal: transportOption.total,
          dailyAllowance: perDay,
          essentialsTotal: essentials,
          total: priced.total + transportOption.total + essentials,
          disclaimer:
            "Planning estimate only, in INR. It is not a quote, not held and not a reservation.",
        }
      : null;

  const brief: TripBrief = {
    ...briefSchema.parse({
      origin: input.origin,
      destination: destination.name,
      startDate: input.startDate,
      endDate: input.endDate,
      travelers: input.travelers,
      budgetPerNight: input.budgetPerNight ?? null,
      interests: input.interests,
    }),
  };

  const notes = [
    "Prices, ratings and availability are demo data, not live inventory.",
    `All times are ${destination.timezoneLabel}.`,
  ];
  if (input.interests.length > 0) {
    const matched = destination.highlights
      .filter((highlight) => (input.interests as string[]).includes(highlight.category))
      .slice(0, 3)
      .map((highlight) => highlight.title);
    notes.push(
      matched.length > 0
        ? `Preference match (demo highlights): ${matched.join("; ")}.`
        : "No demo highlight is tagged with those preferences yet. The stay and transport prices are unchanged.",
    );
  }

  return { destination, stays, transport, estimate, brief, notes };
}

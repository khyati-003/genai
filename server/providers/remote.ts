import { z } from "zod";
import type { Destination, StayOption, TransportOption } from "../../shared/types";
import { ProviderError, type BookingInput, type ProviderBooking, type StayContext, type TravelProvider } from "./types";

/**
 * Live provider adapter for an endpoint that implements the JSON contract in
 * README.md → "Live provider contract". It is enabled only when
 * TRAVEL_API_BASE_URL is set; otherwise the app stays in mock mode.
 *
 * Only the configured base URL is ever called. Nothing the model or user sends
 * is used as a URL, and responses are validated before they reach the app.
 */

const destinationSchema = z
  .object({
    id: z.string().min(1).max(80),
    name: z.string().min(1).max(120),
    country: z.string().min(1).max(120),
    state: z.string().min(1).max(120).default("India"),
    region: z.string().min(1).max(120),
    tagline: z.string().max(200),
    description: z.string().max(1200),
    tags: z.array(z.string().max(40)).max(20),
    bestMonths: z.array(z.string().max(12)).max(12),
    timezone: z.string().max(64),
    timezoneLabel: z.string().max(80),
    priceBand: z.string().max(8),
    fromNightly: z.number().finite().nonnegative(),
    currency: z.string().length(3),
    highlights: z
      .array(z.object({ title: z.string().max(120), blurb: z.string().max(400), category: z.string().max(20) }))
      .max(12),
    practical: z.object({
      currency: z.string().max(40),
      language: z.string().max(80),
      plug: z.string().max(60),
      tipping: z.string().max(200),
      gettingAround: z.string().max(200),
    }),
    climateNote: z.string().max(300),
  })
  .loose();

const staySchema = z
  .object({
    id: z.string().min(1).max(80),
    destinationId: z.string().min(1).max(80),
    destinationName: z.string().max(120),
    destinationTimezone: z.string().max(64),
    name: z.string().min(1).max(140),
    style: z.enum(["budget", "comfort", "boutique", "luxury"]),
    neighborhood: z.string().max(80),
    nightlyRate: z.number().finite().positive(),
    currency: z.string().length(3),
    rating: z.number().min(0).max(5),
    reviewCount: z.number().int().nonnegative(),
    maxGuests: z.number().int().min(1).max(20),
    perks: z.array(z.string().max(80)).max(12),
    cancellation: z.string().max(200),
    checkIn: z.string().max(10),
    checkOut: z.string().max(10),
    nights: z.number().int().positive(),
    cleaningFee: z.number().finite().nonnegative(),
    taxRate: z.number().min(0).max(0.5),
  })
  .loose();

const transportSchema = z
  .object({
    id: z.string().min(1).max(80),
    destinationId: z.string().min(1).max(80),
    destinationName: z.string().max(120),
    currency: z.string().length(3),
    mode: z.enum(["flight", "train"]),
    carrier: z.string().max(80),
    service: z.string().max(120),
    originLabel: z.string().max(80),
    destinationLabel: z.string().max(120),
    date: z.string().max(10),
    departLocal: z.string().max(8),
    arriveLocal: z.string().max(8),
    durationMinutes: z.number().int().positive(),
    stops: z.number().int().min(0).max(4),
    pricePerTraveler: z.number().finite().nonnegative(),
    travelers: z.number().int().positive(),
    total: z.number().finite().nonnegative(),
    carbonKg: z.number().finite().nonnegative(),
    note: z.string().max(300),
  })
  .loose();

const bookingSchema = z
  .object({
    reference: z.string().min(3).max(80),
    simulated: z.boolean(),
    status: z.enum(["confirmed", "demo_confirmed"]),
  })
  .loose();

type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

export interface RemoteProviderOptions {
  baseUrl: string;
  apiKey?: string;
  bookingEnabled: boolean;
  fetchImpl?: FetchLike;
  timeoutMs?: number;
}

export class RemoteTravelProvider implements TravelProvider {
  readonly meta;
  private readonly fetchImpl: FetchLike;
  private readonly timeoutMs: number;

  constructor(private readonly options: RemoteProviderOptions) {
    this.fetchImpl = options.fetchImpl ?? ((input, init) => fetch(input, init));
    this.timeoutMs = options.timeoutMs ?? 8000;
    this.meta = {
      id: "live",
      label: "Live provider API",
      simulated: false,
      booking: options.bookingEnabled ? ("live" as const) : ("disabled" as const),
    };
  }

  private async request(path: string, params?: Record<string, string | number | undefined>): Promise<unknown> {
    const url = new URL(`${this.options.baseUrl}${path}`);
    for (const [key, value] of Object.entries(params ?? {})) {
      if (value !== undefined && value !== "") url.searchParams.set(key, String(value));
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const response = await this.fetchImpl(url.toString(), {
        method: "GET",
        headers: {
          Accept: "application/json",
          ...(this.options.apiKey ? { Authorization: `Bearer ${this.options.apiKey}` } : {}),
        },
        signal: controller.signal,
      });
      if (response.status === 404) throw new ProviderError("not_found", "That option was not found.", false);
      if (!response.ok) {
        throw new ProviderError("provider_unavailable", `Travel provider returned HTTP ${response.status}.`, response.status >= 500);
      }
      return await response.json();
    } catch (error) {
      if (error instanceof ProviderError) throw error;
      if (error instanceof Error && error.name === "AbortError") {
        throw new ProviderError("provider_timeout", "The travel provider timed out.", true);
      }
      throw new ProviderError("provider_unreachable", "Could not reach the travel provider.", true);
    } finally {
      clearTimeout(timer);
    }
  }

  private parse<T>(schema: z.ZodType<T>, payload: unknown, what: string): T {
    const result = schema.safeParse(payload);
    if (!result.success) {
      throw new ProviderError("provider_invalid_response", `Travel provider returned an invalid ${what} payload.`);
    }
    return result.data;
  }

  async searchDestinations(query: { query: string; interests?: string[]; limit?: number }): Promise<Destination[]> {
    const payload = await this.request("/destinations", {
      query: query.query,
      interests: query.interests?.join(","),
      limit: query.limit,
    });
    return this.parse(z.array(destinationSchema), payload, "destinations") as Destination[];
  }

  async getDestination(id: string): Promise<Destination | null> {
    try {
      const payload = await this.request(`/destinations/${encodeURIComponent(id)}`);
      return this.parse(destinationSchema, payload, "destination") as Destination;
    } catch (error) {
      if (error instanceof ProviderError && error.code === "not_found") return null;
      throw error;
    }
  }

  async searchStays(query: {
    destinationId: string;
    checkIn: string;
    checkOut: string;
    travelers: number;
    maxNightly?: number;
    style?: string;
  }): Promise<StayOption[]> {
    const payload = await this.request("/stays", {
      destinationId: query.destinationId,
      checkIn: query.checkIn,
      checkOut: query.checkOut,
      travelers: query.travelers,
      maxNightly: query.maxNightly,
      style: query.style,
    });
    return this.parse(z.array(staySchema), payload, "stays") as StayOption[];
  }

  async getStay(id: string, ctx: StayContext): Promise<StayOption | null> {
    try {
      const payload = await this.request(`/stays/${encodeURIComponent(id)}`, {
        checkIn: ctx.checkIn,
        checkOut: ctx.checkOut,
        travelers: ctx.travelers,
      });
      return this.parse(staySchema, payload, "stay") as StayOption;
    } catch (error) {
      if (error instanceof ProviderError && error.code === "not_found") return null;
      throw error;
    }
  }

  async searchTransport(query: {
    origin?: string;
    destinationId: string;
    date: string;
    travelers: number;
    mode?: string;
  }): Promise<TransportOption[]> {
    const payload = await this.request("/transport", query);
    return this.parse(z.array(transportSchema), payload, "transport") as TransportOption[];
  }

  async getTransport(
    id: string,
    query: { origin?: string; destinationId: string; date: string; travelers: number },
  ): Promise<TransportOption | null> {
    try {
      const payload = await this.request(`/transport/${encodeURIComponent(id)}`, query);
      return this.parse(transportSchema, payload, "transport option") as TransportOption;
    } catch (error) {
      if (error instanceof ProviderError && error.code === "not_found") return null;
      throw error;
    }
  }

  async book(input: BookingInput): Promise<ProviderBooking> {
    if (!this.options.bookingEnabled) {
      throw new ProviderError("booking_disabled", "Booking is not enabled for this provider.", false);
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const response = await this.fetchImpl(`${this.options.baseUrl}/bookings`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          "Idempotency-Key": input.idempotencyKey,
          ...(this.options.apiKey ? { Authorization: `Bearer ${this.options.apiKey}` } : {}),
        },
        body: JSON.stringify({
          stayId: input.stayId,
          checkIn: input.checkIn,
          checkOut: input.checkOut,
          travelers: input.travelers,
          travelerName: input.travelerName,
          expectedTotal: input.expectedTotal,
          currency: input.currency,
        }),
        signal: controller.signal,
      });
      if (!response.ok) {
        throw new ProviderError(
          "booking_failed",
          `Booking was not confirmed (HTTP ${response.status}). No reservation exists.`,
          response.status >= 500,
        );
      }
      return this.parse(bookingSchema, await response.json(), "booking") as ProviderBooking;
    } catch (error) {
      if (error instanceof ProviderError) throw error;
      throw new ProviderError("booking_failed", "Booking could not be confirmed. No reservation exists.", true);
    } finally {
      clearTimeout(timer);
    }
  }
}

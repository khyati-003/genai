import type { StayOption, StayStyle, TransportMode, TransportOption } from "../../shared/types";

export interface ProviderMeta {
  id: string;
  label: string;
  /** True when inventory is generated locally rather than fetched live. */
  simulated: boolean;
  /** How bookings would be handled. `mock` never creates a real reservation. */
  booking: "mock" | "live" | "disabled";
}

export interface DestinationQuery {
  query: string;
  interests?: string[];
  limit?: number;
}

export interface StayQuery {
  destinationId: string;
  checkIn: string;
  checkOut: string;
  travelers: number;
  maxNightly?: number;
  style?: StayStyle;
}

export interface TransportQuery {
  origin?: string;
  destinationId: string;
  date: string;
  travelers: number;
  mode?: TransportMode;
}

export interface StayContext {
  checkIn: string;
  checkOut: string;
  travelers: number;
}

export interface BookingInput {
  stayId: string;
  checkIn: string;
  checkOut: string;
  travelers: number;
  travelerName: string;
  expectedTotal: number;
  currency: string;
  idempotencyKey: string;
}

export interface ProviderBooking {
  reference: string;
  simulated: boolean;
  status: "confirmed" | "demo_confirmed";
}

export interface TravelProvider {
  readonly meta: ProviderMeta;
  searchDestinations(query: DestinationQuery): Promise<import("../../shared/types").Destination[]>;
  getDestination(id: string): Promise<import("../../shared/types").Destination | null>;
  searchStays(query: StayQuery): Promise<StayOption[]>;
  getStay(id: string, ctx: StayContext): Promise<StayOption | null>;
  searchTransport(query: TransportQuery): Promise<TransportOption[]>;
  getTransport(id: string, query: TransportQuery): Promise<TransportOption | null>;
  book(input: BookingInput): Promise<ProviderBooking>;
}

/** A failure that is safe to surface to the user (no stack traces, no secrets). */
export class ProviderError extends Error {
  readonly code: string;
  readonly retryable: boolean;
  constructor(code: string, message: string, retryable = false) {
    super(message);
    this.name = "ProviderError";
    this.code = code;
    this.retryable = retryable;
  }
}

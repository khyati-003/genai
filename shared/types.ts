/**
 * Types shared by the Bun server and the React client.
 * These are the only shapes the HTTP API returns; the LLM never produces them
 * directly, which is what keeps prices, dates and identifiers authoritative.
 */

export type StayStyle = "budget" | "comfort" | "boutique" | "luxury";
export type TransportMode = "flight" | "train";

export const INTEREST_OPTIONS = [
  "food",
  "culture",
  "nature",
  "adventure",
  "history",
  "markets",
  "wellness",
  "art",
] as const;

export type InterestOption = (typeof INTEREST_OPTIONS)[number];

export type HighlightCategory =
  | "food"
  | "culture"
  | "nature"
  | "design"
  | "nightlife"
  | "wellness"
  | "hiking"
  | "markets"
  | "history"
  | "spiritual"
  | "adventure"
  | "art";

export interface Highlight {
  title: string;
  blurb: string;
  category: HighlightCategory;
}

export interface Practical {
  currency: string;
  language: string;
  plug: string;
  tipping: string;
  gettingAround: string;
}

export interface Destination {
  id: string;
  name: string;
  country: string;
  /** State or union territory, shown as "Goa" or "Delhi (NCT)". */
  state: string;
  region: string;
  tagline: string;
  description: string;
  tags: string[];
  bestMonths: string[];
  timezone: string;
  timezoneLabel: string;
  priceBand: string;
  fromNightly: number;
  currency: string;
  highlights: Highlight[];
  practical: Practical;
  climateNote: string;
}

export interface StayOption {
  id: string;
  destinationId: string;
  destinationName: string;
  destinationTimezone: string;
  name: string;
  style: StayStyle;
  neighborhood: string;
  nightlyRate: number;
  currency: string;
  rating: number;
  reviewCount: number;
  maxGuests: number;
  perks: string[];
  cancellation: string;
  checkIn: string;
  checkOut: string;
  nights: number;
  cleaningFee: number;
  taxRate: number;
}

export interface TransportOption {
  id: string;
  destinationId: string;
  destinationName: string;
  mode: TransportMode;
  currency: string;
  carrier: string;
  service: string;
  originLabel: string;
  destinationLabel: string;
  date: string;
  departLocal: string;
  arriveLocal: string;
  durationMinutes: number;
  stops: number;
  pricePerTraveler: number;
  travelers: number;
  total: number;
  carbonKg: number;
  note: string;
}

export interface TripBrief {
  origin: string;
  destination: string;
  startDate: string;
  endDate: string;
  travelers: number;
  budgetPerNight: number | null;
  interests: string[];
}

export type ToolStatus = "ok" | "rejected" | "failed";

export interface ToolTraceEntry {
  tool: string;
  status: ToolStatus;
  summary: string;
  durationMs: number;
}

export interface TripEstimate {
  destinationId: string;
  destinationName: string;
  checkIn: string;
  checkOut: string;
  nights: number;
  travelers: number;
  currency: string;
  stay: { id: string; name: string; style: string; nightlyRate: number } | null;
  stayTotal: number | null;
  transport: { mode: string; carrier: string; total: number } | null;
  transportTotal: number | null;
  dailyAllowance: number;
  essentialsTotal: number;
  total: number | null;
  disclaimer: string;
}

export interface SearchResults {
  destinations: Destination[];
  stays: StayOption[];
  transport: TransportOption[];
  estimates: TripEstimate[];
  notes: string[];
}

export type AiMode = "ollama" | "openai" | "heuristic";

export interface ChatResponse {
  reply: string;
  aiMode: AiMode;
  model: string | null;
  toolTrace: ToolTraceEntry[];
  results: SearchResults;
  brief: TripBrief;
  warnings: string[];
  durationMs: number;
}

export type FavoriteKind = "destination" | "stay" | "transport";

export interface SavedItem {
  id: string;
  kind: FavoriteKind;
  refId: string;
  query: Record<string, string | number>;
  addedAt: string;
  title: string;
  subtitle: string;
  priceLabel: string;
  meta: Record<string, string | number>;
}

export interface ItineraryItem {
  slot: "Morning" | "Afternoon" | "Evening";
  title: string;
  detail: string;
}

export interface ItineraryDay {
  date: string;
  weekday: string;
  label: string;
  localOffset: string;
  items: ItineraryItem[];
  note: string | null;
}

export interface Itinerary {
  id: string;
  destinationId: string;
  destinationName: string;
  currency: string;
  timezone: string;
  timezoneLabel: string;
  checkIn: string;
  checkOut: string;
  nights: number;
  travelers: number;
  originTimezone: string | null;
  timeDifference: string | null;
  stay: { id: string; name: string; neighborhood: string; nightlyRate: number } | null;
  estimatedStayTotal: number | null;
  days: ItineraryDay[];
  practical: Practical;
  notes: string[];
  createdAt: string;
}

export interface BookingQuote {
  quoteId: string;
  createdAt: string;
  expiresAt: string;
  providerId: string;
  providerLabel: string;
  simulated: boolean;
  destinationId: string;
  destinationName: string;
  stayId: string;
  stayName: string;
  neighborhood: string;
  checkIn: string;
  checkOut: string;
  nights: number;
  travelers: number;
  currency: string;
  nightlyRate: number;
  subtotal: number;
  cleaningFee: number;
  taxes: number;
  total: number;
  cancellation: string;
  terms: string[];
}

export interface BookingReceipt {
  reference: string;
  status: "demo_confirmed" | "confirmed";
  simulated: boolean;
  confirmedAt: string;
  destinationName: string;
  stayName: string;
  checkIn: string;
  checkOut: string;
  nights: number;
  travelers: number;
  currency: string;
  total: number;
  disclosure: string;
}

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  /** Every account in this build is a demo account. */
  demo: true;
  createdAt: string;
}

export interface AuthResponse {
  user: AuthUser;
  note: string;
}

export interface TripSummary {
  id: string;
  destinationId: string;
  destinationName: string;
  state: string;
  origin: string;
  startDate: string;
  endDate: string;
  nights: number;
  travelers: number;
  budgetPerNight: number | null;
  interests: string[];
  currency: string;
  estimateTotal: number | null;
  createdAt: string;
}

export interface SessionState {
  auth: AuthUser | null;
  brief: TripBrief;
  trips: TripSummary[];
  saved: SavedItem[];
  itineraries: Itinerary[];
  bookings: BookingReceipt[];
}

export interface HealthStatus {
  ok: boolean;
  llm: {
    provider: "ollama" | "openai" | "none";
    reachable: boolean;
    model: string | null;
    detail: string;
  };
  provider: { id: string; label: string; simulated: boolean };
  time: string;
}

export interface PlanRequest {
  origin: string;
  destinationId: string;
  startDate: string;
  endDate: string;
  travelers: number;
  budgetPerNight?: number | null;
  interests?: string[];
}

export interface PlanResponse {
  tripId: string;
  destination: Destination;
  stays: StayOption[];
  transport: TransportOption[];
  estimate: TripEstimate | null;
  brief: TripBrief;
  notes: string[];
}

export interface ApiError {
  error: { code: string; message: string; fields?: Record<string, string> };
}

export interface QuoteRequest {
  stayId: string;
  checkIn: string;
  checkOut: string;
  travelers: number;
}

export interface ConfirmRequest {
  quoteId: string;
  confirmed: true;
  idempotencyKey: string;
  travelerName: string;
}

export interface ItineraryRequest {
  destinationId: string;
  checkIn: string;
  checkOut: string;
  travelers: number;
  stayId?: string;
  originTimezone?: string;
}

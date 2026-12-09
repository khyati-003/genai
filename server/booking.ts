import type { BookingQuote, BookingReceipt } from "../shared/types";
import { nightsBetween, todayIso } from "./lib/dates";
import { priceStay } from "./pricing";
import { ProviderError, type TravelProvider } from "./providers/types";
import type { Session } from "./store";

/** Confirmation-gated booking flow. The model is never involved in this path. */

export const QUOTE_TTL_MS = 15 * 60 * 1000;
const MAX_QUOTES_PER_SESSION = 6;

export class BookingError extends Error {
  constructor(
    readonly code: string,
    readonly status: number,
    message: string,
    readonly fields?: Record<string, string>,
  ) {
    super(message);
    this.name = "BookingError";
  }
}

export interface BookingDeps {
  provider: TravelProvider;
  now?: () => Date;
}

export async function createQuote(
  session: Session,
  input: { stayId: string; checkIn: string; checkOut: string; travelers: number },
  deps: BookingDeps,
): Promise<BookingQuote> {
  const now = deps.now ? deps.now() : new Date();
  const nights = nightsBetween(input.checkIn, input.checkOut);
  if (nights <= 0 || nights > 30) {
    throw new BookingError("invalid_dates", 400, "Trip length must be between 1 and 30 nights.", {
      checkOut: "Choose a check-out after check-in.",
    });
  }
  if (input.checkIn < todayIso(now)) {
    throw new BookingError("date_in_past", 400, "Check-in cannot be in the past.", {
      checkIn: "Choose today or a later date.",
    });
  }

  let stay;
  try {
    stay = await deps.provider.getStay(input.stayId, input);
  } catch (error) {
    throw providerFailure(error);
  }
  if (!stay) throw new BookingError("stay_not_found", 404, "That stay is no longer available in the inventory.");
  if (stay.maxGuests < input.travelers) {
    throw new BookingError(
      "over_capacity",
      409,
      `${stay.name} sleeps up to ${stay.maxGuests}. Reduce the party or choose a larger stay.`,
      { travelers: `Sleeps ${stay.maxGuests}.` },
    );
  }

  const priced = priceStay(stay);
  const expiresAt = new Date(now.getTime() + QUOTE_TTL_MS);
  const quote: BookingQuote = {
    quoteId: crypto.randomUUID(),
    createdAt: now.toISOString(),
    expiresAt: expiresAt.toISOString(),
    providerId: deps.provider.meta.id,
    providerLabel: deps.provider.meta.label,
    simulated: deps.provider.meta.simulated,
    destinationId: stay.destinationId,
    destinationName: stay.destinationName,
    stayId: stay.id,
    stayName: stay.name,
    neighborhood: stay.neighborhood,
    checkIn: stay.checkIn,
    checkOut: stay.checkOut,
    nights: stay.nights,
    travelers: input.travelers,
    currency: stay.currency,
    nightlyRate: stay.nightlyRate,
    subtotal: priced.subtotal,
    cleaningFee: priced.cleaningFee,
    taxes: priced.taxes,
    total: priced.total,
    cancellation: stay.cancellation,
    terms: [
      "Demo booking preview: no payment is taken and no reservation is created.",
      "The total is calculated server-side from the current inventory rate and is valid for 15 minutes.",
      `Cancellation policy: ${stay.cancellation}.`,
      "Taxes shown are an estimate. Local city or tourist taxes may be collected on arrival.",
    ],
  };

  // Keep at most a handful of live quotes, dropping expired ones first.
  for (const [id, existing] of session.quotes) {
    if (Date.parse(existing.expiresAt) <= now.getTime()) session.quotes.delete(id);
  }
  while (session.quotes.size >= MAX_QUOTES_PER_SESSION) {
    const oldest = session.quotes.keys().next().value;
    if (oldest === undefined) break;
    session.quotes.delete(oldest);
  }
  session.quotes.set(quote.quoteId, quote);
  return quote;
}

export async function confirmBooking(
  session: Session,
  input: { quoteId: string; confirmed: true; idempotencyKey: string; travelerName: string },
  deps: BookingDeps,
): Promise<BookingReceipt> {
  const now = deps.now ? deps.now() : new Date();

  // Replays with the same key return the original receipt, never a new booking.
  const existingReceipt = session.idempotency.get(input.idempotencyKey);
  if (existingReceipt) return existingReceipt;

  if (session.consumedQuotes.has(input.quoteId)) {
    throw new BookingError("quote_already_used", 409, "This preview has already been confirmed.");
  }
  const quote = session.quotes.get(input.quoteId);
  if (!quote) {
    throw new BookingError("quote_not_found", 404, "That booking preview is no longer available. Create a new preview.");
  }
  if (Date.parse(quote.expiresAt) <= now.getTime()) {
    throw new BookingError("quote_expired", 409, "This preview expired. Create a new one with current prices.");
  }

  // Re-price from the provider: never trust a stale or client-side total.
  let stay;
  try {
    stay = await deps.provider.getStay(quote.stayId, {
      checkIn: quote.checkIn,
      checkOut: quote.checkOut,
      travelers: quote.travelers,
    });
  } catch (error) {
    throw providerFailure(error);
  }
  if (!stay) {
    throw new BookingError("stay_unavailable", 409, "That stay is no longer available. Nothing was booked.");
  }
  const repriced = priceStay(stay);
  if (repriced.total !== quote.total) {
    throw new BookingError(
      "price_changed",
      409,
      "The price changed since this preview. Review a new preview before confirming. Nothing was booked.",
    );
  }

  let booking;
  try {
    booking = await deps.provider.book({
      stayId: quote.stayId,
      checkIn: quote.checkIn,
      checkOut: quote.checkOut,
      travelers: quote.travelers,
      travelerName: input.travelerName,
      expectedTotal: quote.total,
      currency: quote.currency,
      idempotencyKey: input.idempotencyKey,
    });
  } catch (error) {
    if (error instanceof ProviderError && error.code === "booking_disabled") {
      throw new BookingError(
        "booking_unavailable",
        503,
        "This deployment has no live booking API configured, so nothing can be reserved. The preview is a demo only.",
      );
    }
    throw providerFailure(error);
  }

  if (!booking || !booking.reference) {
    throw new BookingError("booking_unconfirmed", 502, "The provider did not confirm a booking. Nothing was reserved.");
  }

  const simulated = booking.simulated || deps.provider.meta.simulated;
  const receipt: BookingReceipt = {
    reference: booking.reference,
    status: simulated ? "demo_confirmed" : "confirmed",
    simulated,
    confirmedAt: now.toISOString(),
    destinationName: quote.destinationName,
    stayName: quote.stayName,
    checkIn: quote.checkIn,
    checkOut: quote.checkOut,
    nights: quote.nights,
    travelers: quote.travelers,
    currency: quote.currency,
    total: quote.total,
    disclosure: simulated
      ? "Demo only — no reservation was made, no payment was taken, and no inventory was held."
      : "Reservation confirmed by the live provider. Keep the reference below.",
  };

  session.bookings = [receipt, ...session.bookings].slice(0, 20);
  session.consumedQuotes.add(quote.quoteId);
  session.quotes.delete(quote.quoteId);
  session.idempotency.set(input.idempotencyKey, receipt);
  return receipt;
}

function providerFailure(error: unknown): BookingError {
  if (error instanceof ProviderError) {
    return new BookingError(error.code, error.retryable ? 502 : 400, error.message);
  }
  return new BookingError("provider_error", 502, "The travel provider could not be reached. Nothing was booked.");
}

import { describe, expect, it } from "bun:test";
import { BookingError, confirmBooking, createQuote } from "../server/booking";
import { addDays, todayIso } from "../server/lib/dates";
import { mockProvider } from "../server/providers/mock";
import { ProviderError } from "../server/providers/types";
import { SessionStore } from "../server/store";
import { confirmRequestSchema } from "../server/validation";
import { providerWith } from "./helpers";

const checkIn = addDays(todayIso(), 20);
const checkOut = addDays(checkIn, 4);
const newSession = () => new SessionStore().create();

async function quoteFor(session = newSession(), stayId = "jai-2", travelers = 2) {
  return createQuote(session, { stayId, checkIn, checkOut, travelers }, { provider: mockProvider });
}

describe("booking preview", () => {
  it("prices the stay server-side and marks the demo provider", async () => {
    const quote = await quoteFor();
    expect(quote.nights).toBe(4);
    expect(quote.subtotal).toBe(quote.nightlyRate * 4);
    expect(quote.total).toBe(quote.subtotal + quote.cleaningFee + quote.taxes);
    expect(quote.simulated).toBe(true);
    expect(quote.terms[0]).toContain("no payment is taken");
    expect(quote.quoteId).toMatch(/^[a-f0-9-]{36}$/);
  });

  it("refuses parties larger than the stay sleeps", async () => {
    await expect(quoteFor(newSession(), "jai-1", 3)).rejects.toMatchObject({ code: "over_capacity" });
  });

  it("rejects past dates and inverted ranges", async () => {
    const session = newSession();
    await expect(
      createQuote(session, { stayId: "jai-2", checkIn: addDays(todayIso(), -3), checkOut, travelers: 2 }, { provider: mockProvider }),
    ).rejects.toMatchObject({ code: "date_in_past" });
    await expect(
      createQuote(session, { stayId: "jai-2", checkIn: checkOut, checkOut: checkIn, travelers: 2 }, { provider: mockProvider }),
    ).rejects.toMatchObject({ code: "invalid_dates" });
  });
});

describe("confirmation gating", () => {
  it("requires the literal confirmation flag", () => {
    const base = { quoteId: crypto.randomUUID(), idempotencyKey: "abcdefgh", travelerName: "Ada Lovelace" };
    expect(confirmRequestSchema.safeParse({ ...base, confirmed: true }).success).toBe(true);
    expect(confirmRequestSchema.safeParse({ ...base, confirmed: false }).success).toBe(false);
    expect(confirmRequestSchema.safeParse({ ...base, confirmed: "yes" }).success).toBe(false);
    expect(confirmRequestSchema.safeParse(base).success).toBe(false);
  });

  it("records a demo receipt and never claims a real reservation", async () => {
    const session = newSession();
    const quote = await quoteFor(session);
    const receipt = await confirmBooking(
      session,
      { quoteId: quote.quoteId, confirmed: true, idempotencyKey: "demo-key-0001", travelerName: "Ada Lovelace" },
      { provider: mockProvider },
    );
    expect(receipt.status).toBe("demo_confirmed");
    expect(receipt.simulated).toBe(true);
    expect(receipt.reference.startsWith("DEMO-")).toBe(true);
    expect(receipt.disclosure).toContain("no reservation was made");
    expect(session.bookings).toHaveLength(1);
  });

  it("replays the same idempotency key without creating a second booking", async () => {
    const session = newSession();
    const quote = await quoteFor(session);
    const input = { quoteId: quote.quoteId, confirmed: true as const, idempotencyKey: "demo-key-0002", travelerName: "Ada Lovelace" };
    const first = await confirmBooking(session, input, { provider: mockProvider });
    const second = await confirmBooking(session, input, { provider: mockProvider });
    expect(second.reference).toBe(first.reference);
    expect(session.bookings).toHaveLength(1);
  });

  it("refuses to reuse a consumed quote with a new key", async () => {
    const session = newSession();
    const quote = await quoteFor(session);
    await confirmBooking(
      session,
      { quoteId: quote.quoteId, confirmed: true, idempotencyKey: "demo-key-0003", travelerName: "Ada Lovelace" },
      { provider: mockProvider },
    );
    await expect(
      confirmBooking(
        session,
        { quoteId: quote.quoteId, confirmed: true, idempotencyKey: "demo-key-0004", travelerName: "Ada Lovelace" },
        { provider: mockProvider },
      ),
    ).rejects.toMatchObject({ code: "quote_already_used" });
  });

  it("rejects unknown and expired quotes", async () => {
    const session = newSession();
    await expect(
      confirmBooking(
        session,
        { quoteId: crypto.randomUUID(), confirmed: true, idempotencyKey: "demo-key-0005", travelerName: "Ada" },
        { provider: mockProvider },
      ),
    ).rejects.toMatchObject({ code: "quote_not_found" });

    const start = new Date(Date.now() - 60 * 60 * 1000);
    const quote = await createQuote(
      session,
      { stayId: "jai-2", checkIn: addDays(todayIso(), 25), checkOut: addDays(todayIso(), 29), travelers: 2 },
      { provider: mockProvider, now: () => start },
    );
    await expect(
      confirmBooking(
        session,
        { quoteId: quote.quoteId, confirmed: true, idempotencyKey: "demo-key-0006", travelerName: "Ada" },
        { provider: mockProvider },
      ),
    ).rejects.toMatchObject({ code: "quote_expired" });
  });

  it("re-prices before confirming and refuses a changed total", async () => {
    const session = newSession();
    const quote = await quoteFor(session);
    const changing = providerWith({
      getStay: async (id, ctx) => {
        const stay = await mockProvider.getStay(id, ctx);
        return stay ? { ...stay, nightlyRate: stay.nightlyRate + 25 } : null;
      },
    });
    await expect(
      confirmBooking(
        session,
        { quoteId: quote.quoteId, confirmed: true, idempotencyKey: "demo-key-0007", travelerName: "Ada" },
        { provider: changing },
      ),
    ).rejects.toMatchObject({ code: "price_changed" });
    expect(session.bookings).toHaveLength(0);
  });

  it("refuses when the provider cannot book, and says nothing was reserved", async () => {
    const session = newSession();
    const quote = await quoteFor(session);
    const notConfigured = providerWith({
      meta: { ...mockProvider.meta, simulated: false, booking: "disabled" },
      book: async () => {
        throw new ProviderError("booking_disabled", "Booking is not enabled for this provider.");
      },
    });
    const error = await confirmBooking(
      session,
      { quoteId: quote.quoteId, confirmed: true, idempotencyKey: "demo-key-0008", travelerName: "Ada" },
      { provider: notConfigured },
    ).catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(BookingError);
    expect((error as BookingError).code).toBe("booking_unavailable");
    expect((error as BookingError).message).toContain("nothing can be reserved");
    expect(session.bookings).toHaveLength(0);
  });
});

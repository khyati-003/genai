import { describe, expect, it } from "bun:test";
import { MockTravelProvider } from "../server/providers/mock";
import { ProviderError, type TravelProvider } from "../server/providers/types";
import { RemoteTravelProvider } from "../server/providers/remote";
import { addDays, todayIso } from "../server/lib/dates";

const start = addDays(todayIso(), 20);
const end = addDays(start, 3);

const destinationPayload = {
  id: "jaipur",
  name: "Jaipur",
  country: "Portugal",
  region: "Western Europe",
  tagline: "Tiled hills",
  description: "A walkable capital.",
  tags: ["food"],
  bestMonths: ["Apr"],
  timezone: "Europe/Jaipur",
  timezoneLabel: "Western European Time",
  priceBand: "$$",
  fromNightly: 120,
  currency: "EUR",
  highlights: [{ title: "Alfama", blurb: "Steep lanes.", category: "culture" }],
  practical: {
    currency: "Euro",
    language: "Portuguese",
    plug: "Type C",
    tipping: "Round up",
    gettingAround: "Metro",
  },
  climateNote: "Mild.",
};

function makeProvider(
  impl: (input: string, init?: RequestInit) => Promise<Response>,
  bookingEnabled = false,
) {
  return new RemoteTravelProvider({
    baseUrl: "https://travel.example.test/v1",
    apiKey: "test-key-not-real",
    bookingEnabled,
    fetchImpl: impl,
    timeoutMs: 50,
  });
}

describe("mock provider", () => {
  it("is explicitly simulated and never books a real reservation", async () => {
    const provider = new MockTravelProvider();
    expect(provider.meta.simulated).toBe(true);
    expect(provider.meta.booking).toBe("mock");
    const booking = await provider.book({
      stayId: "jai-2",
      checkIn: start,
      checkOut: end,
      travelers: 2,
      travelerName: "Test",
      expectedTotal: 100,
      currency: "EUR",
      idempotencyKey: "abcdefgh",
    });
    expect(booking.simulated).toBe(true);
    expect(booking.status).toBe("demo_confirmed");
  });

  it("matches destinations by interest and returns empty for unknown places", async () => {
    const provider = new MockTravelProvider();
    const warm = await provider.searchDestinations({ query: "warm markets", limit: 4 });
    expect(warm.length).toBeGreaterThan(0);
    expect(warm.every((destination) => destination.tags.some((tag) => ["warm", "markets"].includes(tag)))).toBe(true);
    const nowhere = await provider.searchDestinations({ query: "zzzzqqq" });
    expect(nowhere).toHaveLength(0);
  });

  it("filters stays by party size and nightly budget", async () => {
    const provider = new MockTravelProvider();
    const two = await provider.searchStays({ destinationId: "jaipur", checkIn: start, checkOut: end, travelers: 2 });
    const four = await provider.searchStays({ destinationId: "jaipur", checkIn: start, checkOut: end, travelers: 4 });
    expect(two.length).toBeGreaterThan(four.length);
    expect(two.every((stay) => stay.maxGuests >= 2)).toBe(true);
    const budget = await provider.searchStays({
      destinationId: "jaipur",
      checkIn: start,
      checkOut: end,
      travelers: 2,
      maxNightly: 120,
    });
    expect(budget.every((stay) => stay.nightlyRate <= 120)).toBe(true);
  });

  it("prices transport consistently for the same route and date", async () => {
    const provider = new MockTravelProvider();
    const first = await provider.searchTransport({ destinationId: "jaipur", date: start, travelers: 2 });
    const second = await provider.searchTransport({ destinationId: "jaipur", date: start, travelers: 2 });
    expect(first.map((option) => option.id)).toEqual(second.map((option) => option.id));
    expect(first.map((option) => option.total)).toEqual(second.map((option) => option.total));
    expect(first.every((option) => option.total === option.pricePerTraveler * 2)).toBe(true);
  });
});

describe("remote provider adapter", () => {
  it("sends the credential in a header, never in the URL", async () => {
    let captured: { url: string; init?: RequestInit } | null = null;
    const provider = makeProvider(async (url, init) => {
      captured = { url, init };
      return Response.json([destinationPayload]);
    });
    await provider.searchDestinations({ query: "Jaipur" });
    expect(captured).not.toBeNull();
    expect(captured!.url.startsWith("https://travel.example.test/v1/destinations")).toBe(true);
    expect(captured!.url).not.toContain("test-key-not-real");
    const headers = captured!.init?.headers as Record<string, string>;
    expect(headers.Authorization).toBe("Bearer test-key-not-real");
  });

  it("rejects an invalid provider payload instead of trusting it", async () => {
    const provider = makeProvider(async () => Response.json([{ id: "jaipur" }]));
    await expect(provider.searchDestinations({ query: "Jaipur" })).rejects.toMatchObject({
      code: "provider_invalid_response",
    });
  });

  it("maps HTTP failures and timeouts without leaking upstream detail", async () => {
    const failing = makeProvider(async () => new Response("upstream exploded", { status: 500 }));
    const error = await failing.searchDestinations({ query: "Jaipur" }).catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(ProviderError);
    expect((error as ProviderError).code).toBe("provider_unavailable");
    expect((error as ProviderError).message).not.toContain("exploded");

    const aborting = makeProvider(async () => {
      const abort = new Error("aborted");
      abort.name = "AbortError";
      throw abort;
    });
    await expect(aborting.searchDestinations({ query: "Jaipur" })).rejects.toMatchObject({ code: "provider_timeout" });
  });

  it("returns null for a 404 single lookup", async () => {
    const provider = makeProvider(async () => new Response("{}", { status: 404 }));
    expect(await provider.getDestination("missing")).toBeNull();
  });

  it("refuses to book when booking is not enabled for the deployment", async () => {
    const provider = makeProvider(async () => Response.json({}), false);
    await expect(
      provider.book({
        stayId: "jai-2",
        checkIn: start,
        checkOut: end,
        travelers: 2,
        travelerName: "Ada",
        expectedTotal: 400,
        currency: "EUR",
        idempotencyKey: "abcdefgh",
      }),
    ).rejects.toMatchObject({ code: "booking_disabled" });
  });

  it("passes an Idempotency-Key when booking is enabled", async () => {
    let init: RequestInit | undefined;
    const provider = makeProvider(async (_url, requestInit) => {
      init = requestInit;
      return Response.json({ reference: "LIVE-123", simulated: false, status: "confirmed" });
    }, true);
    const booking = await provider.book({
      stayId: "jai-2",
      checkIn: start,
      checkOut: end,
      travelers: 2,
      travelerName: "Ada",
      expectedTotal: 400,
      currency: "EUR",
      idempotencyKey: "abcdefgh",
    });
    expect(booking.reference).toBe("LIVE-123");
    expect((init?.headers as Record<string, string>)["Idempotency-Key"]).toBe("abcdefgh");
  });
});

describe("provider contract typing", () => {
  it("keeps the mock and remote adapters interchangeable", () => {
    const provider: TravelProvider = new MockTravelProvider();
    expect(typeof provider.searchDestinations).toBe("function");
    expect(typeof provider.book).toBe("function");
  });
});

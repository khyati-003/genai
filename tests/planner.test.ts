import { describe, expect, it } from "bun:test";
import { buildItinerary } from "../server/itinerary";
import { addDays, nightsBetween, offsetLabel, timeDifference, todayIso } from "../server/lib/dates";
import { buildPlan, planRequestSchema } from "../server/plan";
import { inferBrief, runHeuristicTurn } from "../server/planner/heuristic";
import { mockProvider } from "../server/providers/mock";
import { defaultBrief } from "../server/store";
import { providerWith } from "./helpers";

const now = new Date();
const start = addDays(todayIso(now), 30);

describe("brief inference", () => {
  it("reads travellers, nightly budget and an ISO date range", () => {
    const brief = inferBrief(
      `Plan ${start} to ${addDays(start, 3)} for 4 adults under €180 a night`,
      defaultBrief(now),
      { now },
    );
    expect(brief.startDate).toBe(start);
    expect(brief.endDate).toBe(addDays(start, 3));
    expect(brief.travelers).toBe(4);
    expect(brief.budgetPerNight).toBe(180);
  });

  it("resolves a known destination and interests", () => {
    const brief = inferBrief("Somewhere warm with good food — maybe Jaipur?", defaultBrief(now), { now });
    expect(brief.destination).toBe("Jaipur");
    expect(brief.interests).toContain("food");
    expect(brief.interests).toContain("warm");
  });

  it("handles word numbers, solo and next weekend", () => {
    expect(inferBrief("a solo trip next weekend", defaultBrief(now), { now }).travelers).toBe(1);
    const weekend = inferBrief("next weekend", defaultBrief(now), { now });
    expect(nightsBetween(weekend.startDate, weekend.endDate)).toBe(2);
    expect(inferBrief("party of three", defaultBrief(now), { now }).travelers).toBe(3);
  });

  it("keeps a sane range when nothing is stated", () => {
    const brief = inferBrief("I want to go somewhere", defaultBrief(now), { now });
    expect(nightsBetween(brief.startDate, brief.endDate)).toBeGreaterThan(0);
  });
});

describe("form planner", () => {
  const base = {
    origin: "Delhi",
    destinationId: "jaipur",
    startDate: start,
    endDate: addDays(start, 4),
    travelers: 2,
  };

  it("plans a trip and keeps the chosen preferences", async () => {
    const plan = await buildPlan(planRequestSchema.parse({ ...base, interests: ["food", "history"] }), mockProvider);
    expect(plan).not.toBeNull();
    expect(plan!.brief.interests).toEqual(["food", "history"]);
    expect(plan!.stays.length).toBeGreaterThan(0);
    expect(plan!.transport.length).toBeGreaterThan(0);
    expect(plan!.estimate?.total).toBeGreaterThan(0);
    expect(plan!.notes.join(" ")).toContain("Preference");
  });

  it("rejects unknown preferences, bad budget and extra fields", () => {
    expect(planRequestSchema.safeParse({ ...base, interests: ["time-travel"] }).success).toBe(false);
    expect(planRequestSchema.safeParse({ ...base, budgetPerNight: 10 }).success).toBe(false);
    expect(planRequestSchema.safeParse({ ...base, admin: true }).success).toBe(false);
  });
});

describe("heuristic fallback", () => {
  it("prices a destination through the validated tool path", async () => {
    const outcome = await runHeuristicTurn({
      message: "4 nights in Jaipur for 2 adults, food and design",
      brief: defaultBrief(now),
      provider: mockProvider,
      now,
    });
    expect(outcome.brief.destination).toBe("Jaipur");
    expect(outcome.results.destinations[0]?.id).toBe("jaipur");
    expect(outcome.results.stays.length).toBeGreaterThan(0);
    expect(outcome.results.transport.length).toBeGreaterThan(0);
    expect(outcome.trace.every((entry) => entry.status === "ok")).toBe(true);
    expect(outcome.reply).toContain("demo");
  });

  it("labels an unknown place honestly and suggests the catalogue", async () => {
    const outcome = await runHeuristicTurn({
      message: "Plan five nights in Paris for two",
      brief: defaultBrief(now),
      provider: mockProvider,
      now,
    });
    expect(outcome.reply).toContain("demo catalogue");
    expect(outcome.results.destinations.length).toBeGreaterThan(0);
    expect(outcome.results.destinations.map((destination) => destination.name)).not.toContain("Paris");
  });

  it("surfaces provider failure instead of inventing options", async () => {
    const failing = providerWith({
      searchDestinations: async () => {
        throw new Error("boom");
      },
    });
    const outcome = await runHeuristicTurn({
      message: "Jaipur in May",
      brief: defaultBrief(now),
      provider: failing,
      now,
    });
    expect(outcome.results.destinations).toHaveLength(0);
    expect(outcome.warnings.length).toBeGreaterThan(0);
    expect(outcome.reply).toContain("couldn't load");
  });
});

describe("itinerary builder", () => {
  const itinerary = buildItinerary({
    destinationId: "jaipur",
    checkIn: start,
    checkOut: addDays(start, 4),
    travelers: 2,
    stay: { id: "jai-2", name: "Hotel Jal Mahal View", neighborhood: "Amer Road", nightlyRate: 3600 },
    estimatedStayTotal: 16300,
    originTimezone: "Asia/Tokyo",
    now,
  });

  it("produces one day per night with timezone labels", () => {
    expect(itinerary).not.toBeNull();
    expect(itinerary!.days).toHaveLength(4);
    expect(itinerary!.days[0]?.date).toBe(start);
    expect(itinerary!.days[0]?.localOffset).toMatch(/GMT/);
    expect(itinerary!.timezone).toBe("Asia/Kolkata");
    expect(itinerary!.timeDifference).toContain("behind");
    expect(offsetLabel("Asia/Tokyo", start)).toMatch(/GMT\+9/);
  });

  it("marks arrival and departure days and discloses demo data", () => {
    expect(itinerary!.days[0]?.items[0]?.title).toContain("Arrive");
    expect(itinerary!.days[3]?.items[2]?.title).toContain("Pack");
    expect(itinerary!.notes[0]).toContain("demo catalogue");
    expect(itinerary!.notes.join(" ")).toContain("Currency");
    expect(itinerary!.practical.plug).toContain("230V");
  });

  it("refuses impossible date ranges", () => {
    expect(
      buildItinerary({ destinationId: "jaipur", checkIn: start, checkOut: start, travelers: 2 }),
    ).toBeNull();
    expect(
      buildItinerary({ destinationId: "atlantis", checkIn: start, checkOut: addDays(start, 2), travelers: 2 }),
    ).toBeNull();
  });

  it("computes time differences for identical zones as null or zero-free", () => {
    expect(timeDifference("Asia/Kolkata", null, start)).toBeNull();
    expect(timeDifference("Asia/Kolkata", "Asia/Kolkata", start)).toBeNull();
  });
});

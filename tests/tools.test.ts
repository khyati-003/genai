import { describe, expect, it } from "bun:test";
import { addDays, todayIso } from "../server/lib/dates";
import { mockProvider } from "../server/providers/mock";
import { ProviderError } from "../server/providers/types";
import { providerWith } from "./helpers";
import {
  TOOL_ALLOWLIST,
  executeTool,
  isAllowedTool,
  toolSchemaForModel,
} from "../server/tools/index";

const ctx = { provider: mockProvider };
const start = addDays(todayIso(), 30);
const end = addDays(start, 4);

describe("tool allowlist", () => {
  it("exposes exactly the four documented tools", () => {
    expect([...TOOL_ALLOWLIST].sort()).toEqual([
      "estimate_trip_cost",
      "search_destinations",
      "search_stays",
      "search_transport",
    ]);
  });

  it.each(["shell_exec", "run_command", "fetch_url", "save_option", "__proto__", "constructor", "toString"])(
    "blocks %s before any handler runs",
    async (name) => {
      expect(isAllowedTool(name)).toBe(false);
      const result = await executeTool(name, {}, ctx);
      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.status).toBe("rejected");
        expect(result.error.code).toBe("tool_not_allowed");
      }
    },
  );

  it("blocks non-string tool names", async () => {
    const result = await executeTool({ name: "search_destinations" }, {}, ctx);
    expect(result.ok).toBe(false);
  });

  it("builds model-facing JSON schemas without a model-supplied URL field", () => {
    const schemas = toolSchemaForModel();
    expect(schemas).toHaveLength(4);
    const serialized = JSON.stringify(schemas);
    expect(serialized).not.toContain("shell");
    expect(serialized).not.toContain("http");
    for (const tool of schemas) {
      expect(tool.function.parameters.type).toBe("object");
    }
  });
});

describe("tool argument validation", () => {
  it("rejects missing required fields with field-specific messages", async () => {
    const result = await executeTool("search_destinations", {}, ctx);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe("invalid_arguments");
      expect(result.error.fields?.query).toBeDefined();
    }
  });

  it("rejects unknown fields (strict objects)", async () => {
    const result = await executeTool(
      "search_destinations",
      { query: "Lisbon", includeSecrets: true },
      ctx,
    );
    expect(result.ok).toBe(false);
  });

  it("rejects malformed dates and inverted ranges", async () => {
    const badDate = await executeTool(
      "search_stays",
      { destinationId: "lisbon", checkIn: "2026-02-31", checkOut: end, travelers: 2 },
      ctx,
    );
    expect(badDate.ok).toBe(false);

    const inverted = await executeTool(
      "search_stays",
      { destinationId: "lisbon", checkIn: end, checkOut: start, travelers: 2 },
      ctx,
    );
    expect(inverted.ok).toBe(false);
  });

  it("rejects destination ids that could be used as object keys", async () => {
    for (const destinationId of ["__proto__", "constructor", "../../etc/passwd"]) {
      const result = await executeTool(
        "search_stays",
        { destinationId, checkIn: start, checkOut: end, travelers: 2 },
        ctx,
      );
      expect(result.ok).toBe(false);
    }
  });

  it("rejects out-of-range traveller counts and oversized strings", async () => {
    const tooMany = await executeTool(
      "search_transport",
      { destinationId: "lisbon", date: start, travelers: 12 },
      ctx,
    );
    expect(tooMany.ok).toBe(false);

    const huge = await executeTool("search_destinations", { query: "a".repeat(500) }, ctx);
    expect(huge.ok).toBe(false);
  });

  it("accepts a valid search and returns priced inventory", async () => {
    const result = await executeTool("search_destinations", { query: "Lisbon", limit: 3 }, ctx);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.destinations?.[0]?.id).toBe("lisbon");
      expect(result.data.destinations?.[0]?.fromNightly).toBeGreaterThan(0);
    }
  });

  it("returns a failed result, not an exception, when the provider errors", async () => {
    const failing = providerWith({
      searchDestinations: async () => {
        throw new ProviderError("provider_unavailable", "Travel provider returned HTTP 500.");
      },
    });
    const result = await executeTool("search_destinations", { query: "Lisbon" }, { provider: failing });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.status).toBe("failed");
      expect(result.error.code).toBe("provider_unavailable");
    }
  });

  it("computes a planning estimate server-side with a clear disclaimer", async () => {
    const result = await executeTool(
      "estimate_trip_cost",
      { destinationId: "lisbon", checkIn: start, checkOut: end, travelers: 2 },
      ctx,
    );
    expect(result.ok).toBe(true);
    if (result.ok) {
      const estimate = result.data.estimates?.[0];
      expect(estimate?.nights).toBe(4);
      expect(estimate?.total).toBeGreaterThan(0);
      expect(estimate?.disclaimer).toContain("not a quote");
    }
  });
});

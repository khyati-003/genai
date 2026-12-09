import { z } from "zod";
import type { Destination, StayOption, TransportOption, TripEstimate } from "../../shared/types";
import { nightsBetween } from "../lib/dates";
import { dailyAllowance, priceStay } from "../pricing";
import { ProviderError, type TravelProvider } from "../providers/types";
import { idSchema, isoDateSchema } from "../validation";

/**
 * The complete tool surface. There are no other tools: the agent can only
 * invoke names in this list, and every argument set is validated against the
 * schema below before a handler runs. Nothing here can execute code, shell
 * commands, or fetch a model-supplied URL.
 */

export interface ToolContext {
  provider: TravelProvider;
}

export interface ToolResultData {
  destinations?: Destination[];
  stays?: StayOption[];
  transport?: TransportOption[];
  estimates?: TripEstimate[];
  notes?: string[];
}

export interface ToolSuccess {
  ok: true;
  status: "ok";
  data: ToolResultData;
  summary: string;
}

export interface ToolFailure {
  ok: false;
  status: "rejected" | "failed";
  summary: string;
  error: { code: string; message: string; fields?: Record<string, string> };
}

export type ToolResult = ToolSuccess | ToolFailure;

interface ToolDefinition {
  name: string;
  description: string;
  schema: z.ZodTypeAny;
  handler: (args: never, ctx: ToolContext) => Promise<ToolSuccess>;
}

const destinationId = idSchema;

const searchDestinationsSchema = z
  .object({
    query: z.string().trim().min(2).max(120),
    interests: z.array(z.string().trim().min(2).max(30)).max(6).optional(),
    limit: z.number().int().min(1).max(6).optional(),
  })
  .strict();

const searchStaysSchema = z
  .object({
    destinationId,
    checkIn: isoDateSchema,
    checkOut: isoDateSchema,
    travelers: z.number().int().min(1).max(9),
    maxNightly: z.number().int().min(20).max(5000).optional(),
    style: z.enum(["budget", "comfort", "boutique", "luxury"]).optional(),
  })
  .strict()
  .refine((value) => {
    const nights = nightsBetween(value.checkIn, value.checkOut);
    return nights > 0 && nights <= 30;
  }, { message: "checkOut must be 1–30 nights after checkIn.", path: ["checkOut"] });

const searchTransportSchema = z
  .object({
    destinationId,
    date: isoDateSchema,
    travelers: z.number().int().min(1).max(9),
    origin: z.string().trim().min(2).max(60).optional(),
    mode: z.enum(["flight", "train"]).optional(),
  })
  .strict();

const estimateTripSchema = z
  .object({
    destinationId,
    checkIn: isoDateSchema,
    checkOut: isoDateSchema,
    travelers: z.number().int().min(1).max(9),
    style: z.enum(["budget", "comfort", "boutique", "luxury"]).optional(),
  })
  .strict()
  .refine((value) => {
    const nights = nightsBetween(value.checkIn, value.checkOut);
    return nights > 0 && nights <= 30;
  }, { message: "checkOut must be 1–30 nights after checkIn.", path: ["checkOut"] });

export const TOOL_DEFINITIONS: ToolDefinition[] = [
  {
    name: "search_destinations",
    description:
      "Search the travel inventory for destinations matching a place name, region, interest or vibe. Returns destination ids used by the other tools.",
    schema: searchDestinationsSchema,
    handler: (async (args: z.infer<typeof searchDestinationsSchema>, ctx: ToolContext) => {
      const destinations = await ctx.provider.searchDestinations(args);
      return {
        ok: true as const,
        status: "ok" as const,
        data: {
          destinations,
          notes:
            destinations.length === 0
              ? ["No destination in the demo inventory matched that search."]
              : ["Destination details come from demo inventory and are not live availability."],
        },
        summary: `${destinations.length} destination${destinations.length === 1 ? "" : "s"} found`,
      };
    }) as ToolDefinition["handler"],
  },
  {
    name: "search_stays",
    description:
      "Find lodging for one destination between two dates. Optionally filter by nightly budget or style. Returns priced stay options.",
    schema: searchStaysSchema,
    handler: (async (args: z.infer<typeof searchStaysSchema>, ctx: ToolContext) => {
      const stays = await ctx.provider.searchStays(args);
      return {
        ok: true as const,
        status: "ok" as const,
        data: {
          stays,
          notes:
            stays.length === 0
              ? ["No stays matched those dates, party size and filters."]
              : ["Stay prices are demo rates and are only held once a booking is confirmed."],
        },
        summary: `${stays.length} stay${stays.length === 1 ? "" : "s"} priced`,
      };
    }) as ToolDefinition["handler"],
  },
  {
    name: "search_transport",
    description:
      "Find transport options to a destination on a departure date, by flight or train. Returns priced options.",
    schema: searchTransportSchema,
    handler: (async (args: z.infer<typeof searchTransportSchema>, ctx: ToolContext) => {
      const options = await ctx.provider.searchTransport(args);
      return {
        ok: true as const,
        status: "ok" as const,
        data: {
          transport: options,
          notes:
            options.length === 0
              ? ["No transport options were found for that route and date."]
              : ["Fares are demo estimates and exclude seat, bag and change fees."],
        },
        summary: `${options.length} transport option${options.length === 1 ? "" : "s"} found`,
      };
    }) as ToolDefinition["handler"],
  },
  {
    name: "estimate_trip_cost",
    description:
      "Estimate the total cost of a trip: cheapest suitable stay, cheapest transport and a daily essentials allowance. This is an estimate, never a quote.",
    schema: estimateTripSchema,
    handler: (async (args: z.infer<typeof estimateTripSchema>, ctx: ToolContext) => {
      const destination = await ctx.provider.getDestination(args.destinationId);
      if (!destination) {
        return {
          ok: false as const,
          status: "failed" as const,
          error: { code: "not_found", message: "Unknown destination id." },
          summary: "Destination not found",
        };
      }
      const [stays, transport] = await Promise.all([
        ctx.provider.searchStays({
          destinationId: args.destinationId,
          checkIn: args.checkIn,
          checkOut: args.checkOut,
          travelers: args.travelers,
          style: args.style,
        }),
        ctx.provider.searchTransport({
          destinationId: args.destinationId,
          date: args.checkIn,
          travelers: args.travelers,
        }),
      ]);
      const nights = nightsBetween(args.checkIn, args.checkOut);
      const stay = stays[0] ?? null;
      const priced = stay ? priceStay(stay) : null;
      const transportOption = transport[0] ?? null;
      const perDay = dailyAllowance(destination.priceBand) * args.travelers;
      const essentials = perDay * nights;
      const estimate: TripEstimate = {
        destinationId: destination.id,
        destinationName: destination.name,
        checkIn: args.checkIn,
        checkOut: args.checkOut,
        nights,
        travelers: args.travelers,
        currency: destination.currency,
        stay: stay ? { id: stay.id, name: stay.name, style: stay.style, nightlyRate: stay.nightlyRate } : null,
        stayTotal: priced ? priced.total : null,
        transport: transportOption
          ? { mode: transportOption.mode, carrier: transportOption.carrier, total: transportOption.total }
          : null,
        transportTotal: transportOption ? transportOption.total : null,
        dailyAllowance: perDay,
        essentialsTotal: essentials,
        total: priced && transportOption ? priced.total + transportOption.total + essentials : null,
        disclaimer: "Planning estimate only — not a quote, not held, and not a reservation.",
      };
      return {
        ok: true as const,
        status: "ok" as const,
        data: { estimates: [estimate], notes: [estimate.disclaimer] },
        summary: `Estimated total ${destination.currency} ${estimate.total ?? "unavailable"}`,
      };
    }) as ToolDefinition["handler"],
  },
];

const BY_NAME = new Map(TOOL_DEFINITIONS.map((tool) => [tool.name, tool]));

/** Only these names are ever executable. Prototype-ish names are not in the Map. */
export const TOOL_ALLOWLIST: ReadonlySet<string> = new Set(TOOL_DEFINITIONS.map((tool) => tool.name));

function jsonSchemaFor(schema: z.ZodTypeAny): Record<string, unknown> {
  try {
    const { $schema: _schema, ...rest } = z.toJSONSchema(schema, {
      io: "input",
      unrepresentable: "any",
    }) as Record<string, unknown>;
    return rest;
  } catch {
    // Refinements that JSON Schema cannot express must never break the model
    // call; validation still happens server-side before any handler runs.
    return { type: "object", additionalProperties: false };
  }
}

export function toolSchemaForModel(): Array<{
  type: "function";
  function: { name: string; description: string; parameters: Record<string, unknown> };
}> {
  return TOOL_DEFINITIONS.map((tool) => ({
    type: "function" as const,
    function: {
      name: tool.name,
      description: tool.description,
      parameters: jsonSchemaFor(tool.schema),
    },
  }));
}

export function isAllowedTool(name: unknown): name is string {
  return typeof name === "string" && BY_NAME.has(name);
}

function fieldErrors(error: z.ZodError): Record<string, string> {
  const fields: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".") || "arguments";
    if (!fields[key]) fields[key] = issue.message;
  }
  return fields;
}

/**
 * Validate then execute one tool call. Unknown tools, bad arguments and
 * provider failures all become structured failures the model can see, never
 * exceptions that escape the agent loop.
 */
export async function executeTool(name: unknown, rawArgs: unknown, ctx: ToolContext): Promise<ToolResult> {
  if (typeof name !== "string" || !TOOL_ALLOWLIST.has(name)) {
    return {
      ok: false,
      status: "rejected",
      error: { code: "tool_not_allowed", message: "That tool is not available. Use only the offered tools." },
      summary: "Blocked a tool outside the allowlist",
    };
  }
  const tool = BY_NAME.get(name);
  if (!tool) {
    return {
      ok: false,
      status: "rejected",
      error: { code: "tool_not_allowed", message: "That tool is not available." },
      summary: "Blocked a tool outside the allowlist",
    };
  }
  const parsed = tool.schema.safeParse(rawArgs);
  if (!parsed.success) {
    return {
      ok: false,
      status: "rejected",
      error: {
        code: "invalid_arguments",
        message: "Arguments did not match the tool schema. Correct them and try once more.",
        fields: fieldErrors(parsed.error),
      },
      summary: "Rejected invalid tool arguments",
    };
  }
  try {
    return await tool.handler(parsed.data as never, ctx);
  } catch (error) {
    if (error instanceof ProviderError) {
      return {
        ok: false,
        status: "failed",
        error: { code: error.code, message: error.message },
        summary: "Provider error while running tool",
      };
    }
    return {
      ok: false,
      status: "failed",
      error: { code: "tool_failed", message: "The tool could not complete that request." },
      summary: "Tool failed",
    };
  }
}

export { ProviderError };

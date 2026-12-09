import type { ChatResponse, SearchResults, ToolTraceEntry, TripBrief } from "../shared/types";
import { LlmError, type LlmClient, type LlmMessage } from "./llm";
import { buildSystemPrompt } from "./prompt";
import { executeTool, toolSchemaForModel } from "./tools";
import type { TravelProvider } from "./providers/types";
import { runHeuristicTurn } from "./planner/heuristic";
import { todayIso } from "./lib/dates";
import { sanitizeText } from "./security";

export interface AgentTurnInput {
  message: string;
  brief: TripBrief;
  history: Array<{ role: "user" | "assistant"; content: string }>;
  provider: TravelProvider;
  llm: LlmClient | null;
  now?: Date;
  maxRounds?: number;
  maxToolCalls?: number;
}

const EMPTY_RESULTS = (): SearchResults => ({
  destinations: [],
  stays: [],
  transport: [],
  estimates: [],
  notes: [],
});

function addUnique<T extends { id: string }>(target: T[], incoming: T[] | undefined): void {
  for (const item of incoming ?? []) {
    if (!target.some((existing) => existing.id === item.id)) target.push(item);
  }
}

function mergeToolData(results: SearchResults, data: Record<string, unknown>): void {
  addUnique(results.destinations, data.destinations as SearchResults["destinations"] | undefined);
  addUnique(results.stays, data.stays as SearchResults["stays"] | undefined);
  addUnique(results.transport, data.transport as SearchResults["transport"] | undefined);
  for (const estimate of (data.estimates as SearchResults["estimates"] | undefined) ?? []) {
    if (!results.estimates.some((existing) => existing.destinationId === estimate.destinationId && existing.checkIn === estimate.checkIn)) {
      results.estimates.push(estimate);
    }
  }
  for (const note of (data.notes as string[] | undefined) ?? []) {
    if (typeof note === "string" && !results.notes.includes(note)) results.notes.push(note.slice(0, 300));
  }
}

function mergeSearchResults(target: SearchResults, incoming: SearchResults): void {
  addUnique(target.destinations, incoming.destinations);
  addUnique(target.stays, incoming.stays);
  addUnique(target.transport, incoming.transport);
  for (const estimate of incoming.estimates) {
    if (!target.estimates.some((existing) => existing.destinationId === estimate.destinationId)) {
      target.estimates.push(estimate);
    }
  }
  for (const note of incoming.notes) {
    if (!target.notes.includes(note)) target.notes.push(note);
  }
}

/** Model text is untrusted: never render it as markup or pass through URLs. */
export function cleanReply(text: string): string {
  return sanitizeText(text, 900)
    .replace(/\[([^\]]+)\]\((?:[^)]+)\)/g, "$1")
    .replace(/https?:\/\/[^\s)]+/gi, "[link removed]")
    .trim();
}

export function groundedSummary(results: SearchResults, brief: TripBrief): string {
  const destination = results.destinations[0];
  if (!destination) {
    return "I couldn't match that place in the demo catalogue. Try a city or state from the destination list, or pick one from the search form.";
  }
  const nights = results.stays[0]?.nights ?? 0;
  const cheapestStay = results.stays[0];
  const cheapestTransport = results.transport[0];
  const sentences = [
    `${destination.name}, ${destination.country}: ${destination.tagline.toLowerCase()}.${nights ? ` ${nights} nights for ${brief.travelers}.` : ""}`,
  ];
  if (cheapestStay) {
    sentences.push(
      `Stays from ₹${cheapestStay.nightlyRate.toLocaleString("en-IN")}/night at ${cheapestStay.name} (${cheapestStay.neighborhood}).`,
    );
  }
  if (cheapestTransport) {
    sentences.push(
      `Cheapest transport is ${cheapestTransport.carrier} at ₹${cheapestTransport.total.toLocaleString("en-IN")}.`,
    );
  }
  sentences.push("Prices are demo data, not live availability. Save an option to compare, then build an itinerary.");
  return sentences.join(" ");
}

function safeErrorMessage(error: unknown): string {
  if (error instanceof LlmError) return error.message;
  return "The model request failed.";
}

export async function runAgentTurn(input: AgentTurnInput): Promise<ChatResponse> {
  const started = Date.now();
  const now = input.now ?? new Date();
  const message = sanitizeText(input.message, 1000);
  const warnings: string[] = [];

  if (input.llm) {
    try {
      return await runLlmTurn({
        ...input,
        message,
        now,
        warnings,
        started,
      });
    } catch (error) {
      warnings.push(safeErrorMessage(error));
      warnings.push("The model endpoint was unavailable, so a local rule-based planner answered using the same validated tools.");
    }
  } else {
    warnings.push("No model endpoint is configured, so a local rule-based planner answered using the same validated tools.");
  }

  const fallback = await runHeuristicTurn({
    message,
    brief: input.brief,
    provider: input.provider,
    now,
  });
  return {
    reply: cleanReply(fallback.reply),
    aiMode: "heuristic",
    model: null,
    toolTrace: fallback.trace,
    results: fallback.results,
    brief: fallback.brief,
    warnings: [...new Set([...warnings, ...fallback.warnings.map((warning) => sanitizeText(warning, 200))])],
    durationMs: Date.now() - started,
  };
}

async function runLlmTurn(
  input: AgentTurnInput & { message: string; now: Date; warnings: string[]; started: number },
): Promise<ChatResponse> {
  const results = EMPTY_RESULTS();
  const trace: ToolTraceEntry[] = [];
  const warnings = input.warnings;
  let brief: TripBrief = { ...input.brief };
  let executed = 0;
  const maxRounds = input.maxRounds ?? 4;
  const maxToolCalls = input.maxToolCalls ?? 6;
  const llm = input.llm!;

  const messages: LlmMessage[] = [
    {
      role: "system",
      content: buildSystemPrompt(brief, todayIso(input.now), input.provider.meta),
    },
  ];
  for (const turn of input.history.slice(-8)) {
    messages.push({ role: turn.role, content: sanitizeText(turn.content, 1500) });
  }
  messages.push({ role: "user", content: input.message });

  const tools = toolSchemaForModel();
  let reply = "";
  let budgetHit = false;

  for (let round = 0; round < maxRounds; round += 1) {
    const response = await llm.chat(messages, tools);
    const calls = response.toolCalls.slice(0, 4).map((call, index) => ({
      ...call,
      id: call.id ?? `call_${round}_${index}`,
    }));
    messages.push({
      role: "assistant",
      content: sanitizeText(response.content, 2000),
      ...(calls.length
        ? {
            tool_calls: calls.map((call) => ({
              id: call.id,
              function: { name: call.name, arguments: call.arguments },
            })),
          }
        : {}),
    });

    if (response.toolCalls.length === 0) {
      reply = response.content;
      break;
    }

    for (const call of calls) {
      if (executed >= maxToolCalls) {
        budgetHit = true;
        break;
      }
      executed += 1;
      const toolStarted = Date.now();
      const result = await executeTool(call.name, call.arguments, { provider: input.provider });
      const safeName = sanitizeText(String(call.name), 60) || "unrecognized";
      trace.push({
        tool: safeName,
        status: result.ok ? "ok" : result.status,
        summary: result.summary,
        durationMs: Date.now() - toolStarted,
      });
      if (result.ok) {
        mergeToolData(results, result.data as Record<string, unknown>);
      } else {
        warnings.push(`${safeName}: ${result.error.message}`);
      }
      messages.push({
        role: "tool",
        tool_name: safeName,
        tool_call_id: call.id,
        content: JSON.stringify(result.ok ? result.data : { error: result.error }).slice(0, 6000),
      });
    }

    if (budgetHit) {
      warnings.push("Tool-call budget reached; further model tool calls were skipped.");
      break;
    }
  }

  if (!brief.destination && results.destinations[0]) {
    brief = { ...brief, destination: results.destinations[0].name };
  }

  let finalReply = cleanReply(reply);
  const successfulCalls = trace.filter((entry) => entry.status === "ok").length;
  let completedLocally = false;

  const recordTrace = (
    tool: string,
    result: Awaited<ReturnType<typeof executeTool>>,
    startedAt: number,
  ) => {
    trace.push({
      tool,
      status: result.ok ? "ok" : result.status,
      summary: result.summary,
      durationMs: Date.now() - startedAt,
    });
    if (!result.ok) warnings.push(`${tool}: ${result.error.message}`);
  };

  // Completion paths keep the demo usable with small local models, without
  // weakening anything: every extra call still goes through the same allowlist
  // and argument validation, and the UI is told it happened.
  if (executed < maxToolCalls && results.stays.length === 0 && results.transport.length === 0) {
    const destination = results.destinations[0];
    if (destination) {
      const stayStarted = Date.now();
      const stayArgs: Record<string, unknown> = {
        destinationId: destination.id,
        checkIn: brief.startDate,
        checkOut: brief.endDate,
        travelers: brief.travelers,
      };
      if (brief.budgetPerNight) stayArgs.maxNightly = brief.budgetPerNight;
      const stays = await executeTool("search_stays", stayArgs, { provider: input.provider });
      recordTrace("search_stays", stays, stayStarted);
      if (stays.ok) mergeToolData(results, stays.data as Record<string, unknown>);

      const transportStarted = Date.now();
      const transportArgs: Record<string, unknown> = {
        destinationId: destination.id,
        date: brief.startDate,
        travelers: brief.travelers,
      };
      if (brief.origin) transportArgs.origin = brief.origin;
      const transport = await executeTool("search_transport", transportArgs, { provider: input.provider });
      recordTrace("search_transport", transport, transportStarted);
      if (transport.ok) mergeToolData(results, transport.data as Record<string, unknown>);

      if (results.stays.length > 0 || results.transport.length > 0) {
        completedLocally = true;
        warnings.push(
          "The model stopped after destination search, so stays and transport were priced with the validated local tool runner.",
        );
      }
    } else if (successfulCalls === 0 && trace.length > 0) {
      const repair = await runHeuristicTurn({
        message: input.message,
        brief,
        provider: input.provider,
        now: input.now,
      });
      const hasRepairData =
        repair.results.destinations.length + repair.results.stays.length + repair.results.transport.length > 0;
      if (hasRepairData) {
        mergeSearchResults(results, repair.results);
        if (!brief.destination && repair.brief.destination) {
          brief = { ...brief, destination: repair.brief.destination };
        }
        warnings.push(
          "The model's tool call was rejected, so the search was completed with the local validated planner.",
        );
        completedLocally = true;
      }
    }
  }

  if (completedLocally) finalReply = cleanReply(groundedSummary(results, brief));

  if (!finalReply) {
    const hasData = results.destinations.length + results.stays.length + results.transport.length > 0;
    finalReply = hasData
      ? groundedSummary(results, brief)
      : "Where would you like to go, and for which dates? I can price stays and transport once I have those.";
  }

  return {
    reply: finalReply,
    aiMode: llm.provider,
    model: llm.model,
    toolTrace: trace,
    results,
    brief,
    warnings: [...new Set(warnings.map((warning) => sanitizeText(warning, 240)))],
    durationMs: Date.now() - input.started,
  };
}

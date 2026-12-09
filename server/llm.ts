import { z } from "zod";
import type { AppConfig } from "./config";

/** Ollama client. Only the configured base URL is contacted; no other network
 *  egress exists in the app. Failures are mapped to safe, non-leaky errors. */

export interface LlmToolCall {
  name: string;
  arguments: unknown;
}

export interface LlmChatResult {
  content: string;
  toolCalls: LlmToolCall[];
}

export type LlmMessage =
  | { role: "system"; content: string }
  | { role: "user"; content: string }
  | { role: "assistant"; content: string; tool_calls?: { function: { name: string; arguments: unknown } }[] }
  | { role: "tool"; content: string; tool_name?: string };

export interface LlmToolSpec {
  type: "function";
  function: { name: string; description: string; parameters: Record<string, unknown> };
}

export interface LlmClient {
  readonly model: string;
  readonly simulated?: boolean;
  chat(messages: LlmMessage[], tools: LlmToolSpec[]): Promise<LlmChatResult>;
  probe(): Promise<{ reachable: boolean; detail: string }>;
}

export class LlmError extends Error {
  constructor(
    readonly code: "timeout" | "unreachable" | "bad_response" | "http_error",
    message: string,
  ) {
    super(message);
    this.name = "LlmError";
  }
}

const toolCallSchema = z.object({
  function: z.object({
    name: z.string().min(1).max(120),
    arguments: z.unknown().optional(),
  }),
});

const chatResponseSchema = z
  .object({
    message: z
      .object({
        content: z.string().optional(),
        tool_calls: z.array(toolCallSchema).optional(),
      })
      .loose(),
  })
  .loose();

const tagsSchema = z
  .object({
    models: z
      .array(z.object({ name: z.string(), model: z.string().optional() }).loose())
      .default([]),
  })
  .loose();

function parseArguments(raw: unknown): unknown {
  if (raw === undefined || raw === null) return {};
  if (typeof raw === "string") {
    if (raw.length > 8000) return { __unparsed: "arguments too large" };
    try {
      return JSON.parse(raw);
    } catch {
      return { __unparsed: raw.slice(0, 500) };
    }
  }
  return raw;
}

export function createOllamaClient(config: Pick<AppConfig, "ollamaBaseUrl" | "ollamaModel" | "ollamaTimeoutMs">): LlmClient {
  const base = config.ollamaBaseUrl;
  const model = config.ollamaModel;

  return {
    model,
    async chat(messages, tools) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), config.ollamaTimeoutMs);
      try {
        const response = await fetch(`${base}/api/chat`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            model,
            messages,
            tools,
            stream: false,
            // A small local context and output cap keep CPU inference quick;
            // tool schemas and a short prompt fit comfortably in 4096 tokens.
            keep_alive: "30m",
            options: { temperature: 0.2, num_ctx: 4096, num_predict: 220 },
          }),
          signal: controller.signal,
        });
        if (!response.ok) {
          throw new LlmError(
            "http_error",
            response.status === 404
              ? "Ollama does not have that model. Pull it first, or change OLLAMA_MODEL."
              : `Ollama returned HTTP ${response.status}.`,
          );
        }
        const parsed = chatResponseSchema.safeParse(await response.json());
        if (!parsed.success) throw new LlmError("bad_response", "Ollama returned an unexpected response shape.");
        const message = parsed.data.message;
        return {
          content: typeof message.content === "string" ? message.content : "",
          toolCalls: (message.tool_calls ?? []).map((call) => ({
            name: call.function.name,
            arguments: parseArguments(call.function.arguments),
          })),
        };
      } catch (error) {
        if (error instanceof LlmError) throw error;
        if (error instanceof Error && error.name === "AbortError") {
          throw new LlmError("timeout", "Ollama did not respond in time.");
        }
        throw new LlmError("unreachable", "Could not reach Ollama.");
      } finally {
        clearTimeout(timer);
      }
    },

    async probe() {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 3000);
      try {
        const response = await fetch(`${base}/api/tags`, { signal: controller.signal });
        if (!response.ok) return { reachable: false, detail: `Ollama responded with HTTP ${response.status}.` };
        const parsed = tagsSchema.safeParse(await response.json());
        if (!parsed.success) return { reachable: true, detail: "Ollama is running but returned an unexpected model list." };
        const names = parsed.data.models.map((entry) => entry.name);
        const present = names.some((name) => name === model || name.split(":")[0] === model.split(":")[0]);
        return {
          reachable: true,
          detail: present
            ? `Model ${model} is available.`
            : `Ollama is running, but ${model} is not pulled. Run: ollama pull ${model}`,
        };
      } catch {
        return { reachable: false, detail: "Ollama is not reachable at the configured base URL." };
      } finally {
        clearTimeout(timer);
      }
    },
  };
}

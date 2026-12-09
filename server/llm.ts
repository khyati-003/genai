import { z } from "zod";
import type { AppConfig } from "./config";

/**
 * Model client. Only the configured base URL is contacted; no other network
 * egress exists in the app. Failures are mapped to safe, non-leaky errors.
 *
 * Two protocols share one interface:
 *  - Ollama native (`/api/chat`, `/api/tags`), local or separately hosted.
 *  - OpenAI-compatible (`/chat/completions`, `/models`), authenticated with a
 *    bearer key. Never point this at an unauthenticated public endpoint.
 */

export interface LlmToolCall {
  name: string;
  arguments: unknown;
  /** Present on OpenAI-compatible responses; generated when absent. */
  id?: string;
}

export interface LlmChatResult {
  content: string;
  toolCalls: LlmToolCall[];
}

export type LlmMessage =
  | { role: "system"; content: string }
  | { role: "user"; content: string }
  | {
      role: "assistant";
      content: string;
      tool_calls?: { id?: string; function: { name: string; arguments: unknown } }[];
    }
  | { role: "tool"; content: string; tool_name?: string; tool_call_id?: string };

export interface LlmToolSpec {
  type: "function";
  function: { name: string; description: string; parameters: Record<string, unknown> };
}

export interface LlmClient {
  readonly provider: "ollama" | "openai";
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
  id: z.string().optional(),
  function: z.object({
    name: z.string().min(1).max(120),
    arguments: z.unknown().optional(),
  }),
});

const ollamaChatSchema = z
  .object({
    message: z
      .object({
        content: z.string().optional(),
        tool_calls: z.array(toolCallSchema).optional(),
      })
      .loose(),
  })
  .loose();

const openAiChatSchema = z
  .object({
    choices: z
      .array(
        z
          .object({
            message: z
              .object({
                content: z.string().nullable().optional(),
                tool_calls: z.array(toolCallSchema).optional(),
              })
              .loose(),
          })
          .loose(),
      )
      .min(1),
  })
  .loose();

const tagsSchema = z
  .object({
    models: z
      .array(z.object({ name: z.string(), model: z.string().optional() }).loose())
      .default([]),
  })
  .loose();

const modelsSchema = z
  .object({
    data: z.array(z.object({ id: z.string() }).loose()).default([]),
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

function authHeaders(apiKey: string | undefined): Record<string, string> {
  return apiKey ? { Authorization: `Bearer ${apiKey}` } : {};
}

type ClientConfig = Pick<AppConfig, "llmProvider" | "llmBaseUrl" | "llmModel" | "llmApiKey" | "llmTimeoutMs">;

export function createLlmClient(config: ClientConfig): LlmClient {
  const base = config.llmBaseUrl.replace(/\/+$/, "");
  const model = config.llmModel;

  if (config.llmProvider === "openai") {
    return {
      provider: "openai",
      model,
      async chat(messages, tools) {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), config.llmTimeoutMs);
        try {
          const response = await fetch(`${base}/chat/completions`, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              ...authHeaders(config.llmApiKey),
            },
            body: JSON.stringify({
              model,
              messages: toOpenAiMessages(messages),
              tools,
              tool_choice: "auto",
              temperature: 0.2,
              max_tokens: 700,
            }),
            signal: controller.signal,
          });
          if (!response.ok) {
            throw new LlmError(
              "http_error",
              response.status === 401 || response.status === 403
                ? "The model endpoint rejected the API key."
                : response.status === 404
                  ? "The model endpoint does not know that model name."
                  : `The model endpoint returned HTTP ${response.status}.`,
            );
          }
          const parsed = openAiChatSchema.safeParse(await response.json());
          if (!parsed.success) throw new LlmError("bad_response", "The model endpoint returned an unexpected response shape.");
          const message = parsed.data.choices[0]!.message;
          return {
            content: typeof message.content === "string" ? message.content : "",
            toolCalls: (message.tool_calls ?? []).map((call, index) => ({
              name: call.function.name,
              arguments: parseArguments(call.function.arguments),
              id: call.id ?? `call_${index}`,
            })),
          };
        } catch (error) {
          if (error instanceof LlmError) throw error;
          if (error instanceof Error && error.name === "AbortError") {
            throw new LlmError("timeout", "The model endpoint did not respond in time.");
          }
          throw new LlmError("unreachable", "Could not reach the model endpoint.");
        } finally {
          clearTimeout(timer);
        }
      },

      async probe() {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 4000);
        try {
          const response = await fetch(`${base}/models`, {
            headers: authHeaders(config.llmApiKey),
            signal: controller.signal,
          });
          if (!response.ok) {
            return {
              reachable: false,
              detail:
                response.status === 401 || response.status === 403
                  ? "The model endpoint rejected the API key."
                  : `The model endpoint responded with HTTP ${response.status}.`,
            };
          }
          const parsed = modelsSchema.safeParse(await response.json());
          if (!parsed.success) return { reachable: true, detail: `Using model ${model}.` };
          const present = parsed.data.data.some((entry) => entry.id === model);
          return {
            reachable: true,
            detail: present
              ? `Model ${model} is available.`
              : `The endpoint is reachable; model ${model} was not in its list.`,
          };
        } catch {
          return { reachable: false, detail: "The model endpoint is not reachable at the configured URL." };
        } finally {
          clearTimeout(timer);
        }
      },
    };
  }

  return {
    provider: "ollama",
    model,
    async chat(messages, tools) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), config.llmTimeoutMs);
      try {
        const response = await fetch(`${base}/api/chat`, {
          method: "POST",
          headers: { "Content-Type": "application/json", ...authHeaders(config.llmApiKey) },
          body: JSON.stringify({
            model,
            messages: toOllamaMessages(messages),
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
              ? "Ollama does not have that model. Pull it first, or change the model name."
              : `Ollama returned HTTP ${response.status}.`,
          );
        }
        const parsed = ollamaChatSchema.safeParse(await response.json());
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
        const response = await fetch(`${base}/api/tags`, {
          headers: authHeaders(config.llmApiKey),
          signal: controller.signal,
        });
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

/** Ollama rejects fields it does not know, so strip the OpenAI call ids. */
function toOllamaMessages(messages: LlmMessage[]): unknown[] {
  return messages.map((message) => {
    if (message.role === "assistant" && message.tool_calls) {
      return {
        role: "assistant",
        content: message.content,
        tool_calls: message.tool_calls.map((call) => ({
          function: { name: call.function.name, arguments: call.function.arguments },
        })),
      };
    }
    if (message.role === "tool") {
      return { role: "tool", content: message.content, tool_name: message.tool_name };
    }
    return message;
  });
}

interface OpenAiMessage {
  role: "system" | "user" | "assistant" | "tool";
  content: string | null;
  tool_calls?: { id: string; type: "function"; function: { name: string; arguments: string } }[];
  tool_call_id?: string;
}

/** OpenAI-compatible endpoints require an id on every tool call and reply. */
function toOpenAiMessages(messages: LlmMessage[]): OpenAiMessage[] {
  return messages.map((message, messageIndex) => {
    if (message.role === "assistant" && message.tool_calls) {
      return {
        role: "assistant",
        content: message.content || null,
        tool_calls: message.tool_calls.map((call, callIndex) => ({
          id: call.id ?? `call_${messageIndex}_${callIndex}`,
          type: "function" as const,
          function: {
            name: call.function.name,
            arguments:
              typeof call.function.arguments === "string"
                ? call.function.arguments
                : JSON.stringify(call.function.arguments ?? {}),
          },
        })),
      };
    }
    if (message.role === "tool") {
      return {
        role: "tool",
        content: message.content,
        tool_call_id: message.tool_call_id ?? "call_unknown",
      };
    }
    return { role: message.role, content: message.content };
  });
}

import { z } from "zod";

/**
 * Environment configuration. Nothing is hard-coded here except safe local
 * defaults; every credential comes from the environment (Bun loads `.env`).
 *
 * Two model setups are supported:
 *  - `ollama` (default): a local or separately hosted Ollama daemon, with an
 *    optional bearer token when it sits behind an auth proxy.
 *  - `openai`: any OpenAI-compatible chat-completions endpoint that needs an
 *    API key. The key is read server-side only.
 */
const optionalUrl = z
  .string()
  .trim()
  .optional()
  .transform((value) => (value ? value : undefined))
  .refine((value) => value === undefined || /^https?:\/\//.test(value), {
    message: "must be an http(s) URL",
  });

const optionalSecret = z
  .string()
  .trim()
  .optional()
  .transform((value) => (value ? value : undefined));

const schema = z.object({
  // A dedicated variable, because dev tooling often exports PORT=0 and that
  // must not silently give the API a random port.
  MERIDIAN_PORT: z.preprocess(
    (value) => (value === "" || value === undefined ? undefined : value),
    z.coerce.number().int().min(1024).max(65535).optional(),
  ),
  PORT: z.string().optional(),
  // Bind address. Loopback by default, because this is a single-user demo.
  // A hosted platform (for example Render) must set this to 0.0.0.0.
  MERIDIAN_HOST: z
    .string()
    .trim()
    .default("127.0.0.1")
    .refine((value) => /^[0-9A-Za-z.:_-]{1,253}$/.test(value), { message: "must be a hostname or IP address" }),
  LLM_PROVIDER: z.enum(["ollama", "openai"]).default("ollama"),
  LLM_BASE_URL: optionalUrl,
  LLM_MODEL: z.string().trim().min(1).max(120).optional(),
  LLM_API_KEY: optionalSecret,
  OLLAMA_BASE_URL: z
    .string()
    .trim()
    .default("http://127.0.0.1:11434")
    .refine((value) => /^https?:\/\//.test(value), { message: "must be an http(s) URL" }),
  OLLAMA_MODEL: z.string().trim().min(1).max(120).default("llama3.2"),
  OLLAMA_API_KEY: optionalSecret,
  OLLAMA_TIMEOUT_MS: z.coerce.number().int().min(2000).max(300_000).default(150_000),
  TRAVEL_API_BASE_URL: optionalUrl,
  TRAVEL_API_KEY: optionalSecret,
  TRAVEL_API_BOOKING_ENABLED: z
    .enum(["true", "false"])
    .default("false")
    .transform((value) => value === "true"),
  LOG_MESSAGE_BODY: z
    .enum(["true", "false"])
    .default("false")
    .transform((value) => value === "true"),
});

export interface AppConfig {
  host: string;
  port: number;
  llmProvider: "ollama" | "openai";
  llmBaseUrl: string;
  llmModel: string;
  llmApiKey?: string;
  llmTimeoutMs: number;
  travelApiBaseUrl?: string;
  travelApiKey?: string;
  travelApiBookingEnabled: boolean;
  logMessageBody: boolean;
}

export function loadConfig(env: Record<string, string | undefined> = process.env): AppConfig {
  const parsed = schema.safeParse(env);
  if (!parsed.success) {
    // Report only field names and messages — never values, which may be secrets.
    const details = parsed.error.issues
      .map((issue) => `${issue.path.join(".") || "env"}: ${issue.message}`)
      .join("; ");
    throw new Error(`Invalid environment configuration — ${details}`);
  }
  const value = parsed.data;

  if (value.LLM_PROVIDER === "openai") {
    // Fail closed and name the missing field. Never echo a configured value.
    const missing = [
      value.LLM_BASE_URL ? null : "LLM_BASE_URL",
      value.LLM_MODEL ? null : "LLM_MODEL",
      value.LLM_API_KEY ? null : "LLM_API_KEY",
    ].filter((field): field is string => field !== null);
    if (missing.length > 0) {
      throw new Error(
        `Invalid environment configuration — ${missing.join(", ")} required when LLM_PROVIDER=openai`,
      );
    }
  }

  const llmProvider = value.LLM_PROVIDER;
  const llmBaseUrl =
    llmProvider === "openai" ? value.LLM_BASE_URL! : value.OLLAMA_BASE_URL.replace(/\/+$/, "");
  const llmModel = value.LLM_MODEL ?? value.OLLAMA_MODEL;
  const llmApiKey = llmProvider === "openai" ? value.LLM_API_KEY : value.OLLAMA_API_KEY;

  return {
    host: value.MERIDIAN_HOST,
    port: resolvePort(value.MERIDIAN_PORT, value.PORT),
    llmProvider,
    llmBaseUrl,
    llmModel,
    llmApiKey,
    llmTimeoutMs: value.OLLAMA_TIMEOUT_MS,
    travelApiBaseUrl: value.TRAVEL_API_BASE_URL?.replace(/\/+$/, ""),
    travelApiKey: value.TRAVEL_API_KEY,
    travelApiBookingEnabled: value.TRAVEL_API_BOOKING_ENABLED,
    logMessageBody: value.LOG_MESSAGE_BODY,
  };
}

function resolvePort(explicit: number | undefined, ambient: string | undefined): number {
  if (explicit !== undefined) return explicit;
  // Only honour PORT when it is a real, explicit port. An ambient PORT=0 (set by
  // some dev tools to request a random port) is ignored in favour of 8787.
  const parsed = ambient === undefined || ambient === "" ? Number.NaN : Number(ambient);
  return Number.isInteger(parsed) && parsed >= 1024 && parsed <= 65535 ? parsed : 8787;
}

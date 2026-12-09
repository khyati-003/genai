import { z } from "zod";

/**
 * Environment configuration. Nothing is hard-coded here except safe local
 * defaults; every credential comes from the environment (Bun loads `.env`).
 */
const optionalUrl = z
  .string()
  .trim()
  .optional()
  .transform((value) => (value ? value : undefined))
  .refine((value) => value === undefined || /^https?:\/\//.test(value), {
    message: "must be an http(s) URL",
  });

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
  OLLAMA_BASE_URL: z
    .string()
    .trim()
    .default("http://127.0.0.1:11434")
    .refine((value) => /^https?:\/\//.test(value), { message: "must be an http(s) URL" }),
  OLLAMA_MODEL: z.string().trim().min(1).max(120).default("llama3.2"),
  OLLAMA_TIMEOUT_MS: z.coerce.number().int().min(2000).max(300_000).default(150_000),
  TRAVEL_API_BASE_URL: optionalUrl,
  TRAVEL_API_KEY: z
    .string()
    .trim()
    .optional()
    .transform((value) => (value ? value : undefined)),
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
  ollamaBaseUrl: string;
  ollamaModel: string;
  ollamaTimeoutMs: number;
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
  return {
    host: value.MERIDIAN_HOST,
    port: resolvePort(value.MERIDIAN_PORT, value.PORT),
    ollamaBaseUrl: value.OLLAMA_BASE_URL.replace(/\/+$/, ""),
    ollamaModel: value.OLLAMA_MODEL,
    ollamaTimeoutMs: value.OLLAMA_TIMEOUT_MS,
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

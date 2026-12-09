import type { ApiError } from "../shared/types";

/**
 * Boundary hygiene helpers: text sanitising, log redaction, cookie handling and
 * same-origin checks. Everything entering the app passes through here.
 */

const CONTROL_AND_BIDI = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2060-\u2064\ufeff]/g;
const TAG_LIKE = /<\/?[a-z][^>]*>/gi;

/** Strips control/bidi characters and caps length. HTML is escaped by React, but
 *  removing tag-like fragments keeps text clean in prompts, logs and mailto-style
 *  contexts without mangling normal punctuation. */
export function sanitizeText(input: unknown, maxLength = 4000): string {
  if (typeof input !== "string") return "";
  return input
    .replace(CONTROL_AND_BIDI, "")
    .replace(TAG_LIKE, " ")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
    .slice(0, maxLength);
}

export function sanitizeSingleLine(input: unknown, maxLength = 200): string {
  return sanitizeText(input, maxLength).replace(/\s+/g, " ").trim();
}

/** Only IANA-style timezone identifiers are accepted, never model-supplied paths. */
export function sanitizeTimezone(input: unknown): string | null {
  if (typeof input !== "string" || input.length > 64) return null;
  if (!/^[A-Za-z_]+\/[A-Za-z0-9_+\-/]+$/.test(input)) return null;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: input });
    return input;
  } catch {
    return null;
  }
}

const REDACT_KEYS = /(email|phone|mobile|card|cvv|cvc|passport|address|name|secret|token|key|authorization|password)/i;
const SENSITIVE_VALUE =
  /(\b[\w.+-]+@[\w-]+\.[\w.]+\b)|(\b(?:\d[ -]*?){13,19}\b)|(\+\d(?:[\d\s().-]{5,}\d))/g;

/** Redacts obvious personal data from log payloads and truncates long strings. */
export function redact(fields: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(fields)) {
    if (REDACT_KEYS.test(key)) {
      out[key] = "[redacted]";
      continue;
    }
    if (typeof value === "string") {
      out[key] = value.replace(SENSITIVE_VALUE, "[redacted]").slice(0, 200);
      continue;
    }
    if (typeof value === "number" || typeof value === "boolean" || value === null) {
      out[key] = value;
      continue;
    }
    out[key] = "[object]";
  }
  return out;
}

export function hashArgs(args: unknown): string {
  const text = JSON.stringify(args ?? null);
  return new Bun.CryptoHasher("sha256").update(text).digest("hex").slice(0, 12);
}

export function parseCookies(header: string | null): Record<string, string> {
  if (!header) return {};
  const out: Record<string, string> = {};
  for (const part of header.split(";")) {
    const index = part.indexOf("=");
    if (index < 0) continue;
    const key = part.slice(0, index).trim();
    const value = part.slice(index + 1).trim();
    if (key) out[key] = decodeURIComponent(value);
  }
  return out;
}

export function sessionCookie(sessionId: string, maxAgeSeconds: number): string {
  const base = `meridian_sid=${encodeURIComponent(sessionId)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAgeSeconds}`;
  // `Secure` is intentionally added only when served over HTTPS (checked by the
  // route), because the local demo runs on http://127.0.0.1.
  return base;
}

/**
 * CSRF defence for state-changing requests: a browser must send an Origin that
 * matches the Host it reached us through. Non-browser clients may omit Origin,
 * but must still send `Content-Type: application/json` (enforced in routes),
 * which HTML forms cannot do.
 */
export function isSameOriginRequest(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return true;
  const host = request.headers.get("host");
  try {
    const parsed = new URL(origin);
    return Boolean(host) && parsed.host === host;
  } catch {
    return false;
  }
}

export const jsonError = (status: number, code: string, message: string, fields?: Record<string, string>) => ({
  status,
  body: { error: { code, message, ...(fields ? { fields } : {}) } } satisfies ApiError,
});

/** Bounded JSON body reader: rejects oversized or non-JSON payloads. */
export async function readJsonBody(
  request: Request,
  limitBytes = 32 * 1024,
): Promise<{ ok: true; value: unknown } | { ok: false; status: number; code: string; message: string }> {
  const contentType = request.headers.get("content-type") ?? "";
  if (!contentType.toLowerCase().includes("application/json")) {
    return { ok: false, status: 415, code: "unsupported_media_type", message: "Send Content-Type: application/json." };
  }
  const declared = Number(request.headers.get("content-length") ?? "0");
  if (Number.isFinite(declared) && declared > limitBytes) {
    return { ok: false, status: 413, code: "payload_too_large", message: "Request body is too large." };
  }
  const text = await request.text();
  if (text.length > limitBytes) {
    return { ok: false, status: 413, code: "payload_too_large", message: "Request body is too large." };
  }
  try {
    return { ok: true, value: JSON.parse(text) };
  } catch {
    return { ok: false, status: 400, code: "invalid_json", message: "Request body must be valid JSON." };
  }
}

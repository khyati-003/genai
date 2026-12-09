import { describe, expect, it } from "bun:test";
import { RateLimiter } from "../server/rateLimit";
import {
  hashArgs,
  isSameOriginRequest,
  parseCookies,
  readJsonBody,
  redact,
  sanitizeSingleLine,
  sanitizeText,
  sanitizeTimezone,
  sessionCookie,
} from "../server/security";

describe("text sanitising", () => {
  it("removes control, bidi and zero-width characters", () => {
    expect(sanitizeText("a\u202Eb\u200Bc\u0007d")).toBe("abcd");
  });

  it("removes tag-like markup while keeping normal punctuation", () => {
    expect(sanitizeText("Hello <script>alert(1)</script> — <3 Lisbon")).toBe("Hello alert(1) — <3 Lisbon");
  });

  it("caps length and normalises whitespace", () => {
    expect(sanitizeText("x".repeat(40), 10)).toHaveLength(10);
    expect(sanitizeSingleLine("  two\n\nlines  ")).toBe("two lines");
    expect(sanitizeText(123 as unknown)).toBe("");
  });

  it("accepts only real IANA timezones", () => {
    expect(sanitizeTimezone("Europe/Lisbon")).toBe("Europe/Lisbon");
    expect(sanitizeTimezone("../../etc/passwd")).toBeNull();
    expect(sanitizeTimezone("Not/AZone")).toBeNull();
    expect(sanitizeTimezone(undefined)).toBeNull();
  });
});

describe("log hygiene", () => {
  it("redacts personal data and credential-shaped fields", () => {
    const result = redact({
      session: "abc",
      email: "ada@example.com",
      apiKey: "sk-live-123",
      note: "call +44 7700 900123 or ada@example.com",
      card: "4242 4242 4242 4242",
      travelers: 2,
    });
    expect(result.session).toBe("abc");
    expect(result.email).toBe("[redacted]");
    expect(result.apiKey).toBe("[redacted]");
    expect(result.card).toBe("[redacted]");
    expect(result.note).toBe("call [redacted] or [redacted]");
    expect(result.travelers).toBe(2);
  });

  it("hashes tool args rather than logging them", () => {
    const hash = hashArgs({ query: "Lisbon", passport: "X1234567" });
    expect(hash).toHaveLength(12);
    expect(hash).not.toContain("passport");
  });
});

describe("cookies and CSRF", () => {
  it("parses cookies and builds an httpOnly, sameSite session cookie", () => {
    expect(parseCookies("a=1; meridian_sid=abc%2Fdef")).toEqual({ a: "1", meridian_sid: "abc/def" });
    const cookie = sessionCookie("abc", 60);
    expect(cookie).toContain("HttpOnly");
    expect(cookie).toContain("SameSite=Lax");
    expect(cookie).toContain("Max-Age=60");
  });

  it("accepts same-origin and non-browser requests, rejects foreign origins", () => {
    const sameOrigin = new Request("http://127.0.0.1:8787/api/chat", {
      method: "POST",
      headers: { origin: "http://127.0.0.1:8787", host: "127.0.0.1:8787" },
    });
    expect(isSameOriginRequest(sameOrigin)).toBe(true);

    const noOrigin = new Request("http://127.0.0.1:8787/api/chat", { method: "POST" });
    expect(isSameOriginRequest(noOrigin)).toBe(true);

    const foreign = new Request("http://127.0.0.1:8787/api/chat", {
      method: "POST",
      headers: { origin: "https://evil.example", host: "127.0.0.1:8787" },
    });
    expect(isSameOriginRequest(foreign)).toBe(false);

    const malformed = new Request("http://127.0.0.1:8787/api/chat", {
      method: "POST",
      headers: { origin: "not a url", host: "127.0.0.1:8787" },
    });
    expect(isSameOriginRequest(malformed)).toBe(false);
  });
});

describe("bounded JSON bodies", () => {
  it("requires application/json", async () => {
    const request = new Request("http://x.test/api", {
      method: "POST",
      headers: { "content-type": "text/plain" },
      body: "{}",
    });
    const result = await readJsonBody(request);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.status).toBe(415);
  });

  it("rejects invalid JSON and oversized payloads", async () => {
    const invalid = new Request("http://x.test/api", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: "{nope",
    });
    const invalidResult = await readJsonBody(invalid);
    expect(invalidResult.ok).toBe(false);
    if (!invalidResult.ok) expect(invalidResult.status).toBe(400);

    const huge = new Request("http://x.test/api", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ data: "x".repeat(2000) }),
    });
    const hugeResult = await readJsonBody(huge, 500);
    expect(hugeResult.ok).toBe(false);
    if (!hugeResult.ok) expect(hugeResult.status).toBe(413);
  });

  it("parses a valid body", async () => {
    const request = new Request("http://x.test/api", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ message: "hi" }),
    });
    const result = await readJsonBody(request);
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.value).toEqual({ message: "hi" });
  });
});

describe("rate limiting", () => {
  it("allows the budget then blocks until the window resets", () => {
    let now = 1_000_000;
    const limiter = new RateLimiter(2, 1000, () => now);
    expect(limiter.check("ip").allowed).toBe(true);
    expect(limiter.check("ip").allowed).toBe(true);
    const blocked = limiter.check("ip");
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBeGreaterThan(0);
    expect(limiter.check("other").allowed).toBe(true);
    now += 1001;
    expect(limiter.check("ip").allowed).toBe(true);
  });
});

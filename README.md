# Meridian — a travel planning & booking-preview desk

A local-first travel assistant: a natural-language concierge backed by **Ollama**, a typed tool allowlist, a compare/save trip board, day-by-day itineraries with real timezones, and a **confirmation-gated booking preview** that never pretends a reservation exists.

Prices, dates, totals and identifiers always come from the server. The model writes prose only, and can only call four validated tools.

![stack](https://img.shields.io/badge/Bun-server-0d4a42) ![stack](https://img.shields.io/badge/React-Vite-0d4a42) ![stack](https://img.shields.io/badge/Ollama-local%20LLM-0d4a42)

---

## Quick start

Requirements: [Bun](https://bun.sh) 1.2+ (the dev server runs Vite under Bun, so an old system Node does not matter) and optionally Ollama.

```bash
bun install

# optional: configure Ollama / a live provider
cp .env.example .env

# if Ollama is running, pull a tools-capable model (this app was tested with llama3.2)
ollama pull llama3.2

# terminal 1 — API server on http://127.0.0.1:8787
bun run dev

# terminal 2 — client on http://127.0.0.1:5173
bun run dev:web
```

Open **http://127.0.0.1:5173**.

Production-style single process:

```bash
bun run build      # Vite build → dist/
bun run start      # Bun serves the API and dist/ on http://127.0.0.1:8787
```

The server binds to `127.0.0.1` by default (`MERIDIAN_HOST` changes this). It is a single-user demo with no accounts; **do not expose it to the internet without a front door** such as the platform's HTTPS proxy plus basic auth.

### Deploy on Render (free plan)

The repo ships with `render.yaml`. Push it to GitHub, then in the Render Dashboard choose **New → Blueprint**, pick the repo and apply. Render builds with `bun install --frozen-lockfile && bun run build`, starts `bun run start`, and checks `/api/health`.

- Set `MERIDIAN_HOST=0.0.0.0` (the Blueprint already does) so Render can route traffic to the server. `PORT` comes from Render.
- The free instance has 0.1 CPU and 512 MB RAM, so it cannot run Ollama. Without an `OLLAMA_BASE_URL` the app answers with its labelled heuristic planner and keeps the same validated tools. Set `OLLAMA_BASE_URL` and `OLLAMA_MODEL` in the dashboard only if you have an Ollama-compatible host you control.
- A free instance sleeps after 15 minutes of no traffic and takes about a minute to wake. Sessions, saved items and quotes are in memory, so a sleep, restart or deploy clears them.
- Put a password in front of it if it is more than a private demo: Render's free plan has no built-in access control.

## What works end to end

1. **Ask** — “Four nights in Lisbon for two, food and design, under €200 a night”. The concierge calls `search_destinations`, then `search_stays` and `search_transport`.
2. **Review** — structured cards for places, stays and transport, plus a server-computed cost estimate when asked. Every price is labelled demo data.
3. **Save & compare** — save any option; compare up to three side by side. Saved items are re-resolved from the inventory on each load rather than trusting stored client prices.
4. **Itinerary** — pick a destination (and optionally a stay) to build a day-by-day plan with IANA timezones, offset labels, jet-lag notes, currency/plug/tipping notes, and an explicit “not verified” disclaimer.
5. **Booking preview** — the exact stay, dates, traveller count, nightly rate, cleaning fee, taxes, total and terms. Confirmation requires a name and an explicit checkbox. The result is a **demo receipt** that says no reservation was made, or a live confirmation only if a real booking API is configured and enabled.

## Ollama and the fallback

`OLLAMA_MODEL` is the only place a model name appears. Any tools-capable Ollama model works; the default is `llama3.2`.

- If Ollama is reachable, chat uses its `/api/chat` tool-calling API with a bounded timeout (150s by default, because a cold CPU model load can be slow) and at most 4 rounds / 6 tool executions. Inference uses a 4096-token context and a 220-token reply cap to stay responsive on CPU; `keep_alive` holds the model for 30 minutes.
- If Ollama is off, the model is missing, or a request fails, the UI switches to a **heuristic planner** and says so. The fallback parses dates, travellers and budget locally, then runs the *same* allowlisted, validated tool calls — it is not a second, unvalidated path.
- The header and footer always show which mode answered, and each assistant message carries a “How this was answered” tool log with ok / blocked / failed states.

## Tools (the complete allowlist)

| Tool | Purpose | Key constraints |
| --- | --- | --- |
| `search_destinations` | Match places by name, region, tag or interest | query 2–120 chars, ≤6 interests, limit 1–6 |
| `search_stays` | Price lodging for dates and party size | id pattern, real ISO dates, 1–30 nights, 1–9 travellers, optional budget/style |
| `search_transport` | Price flights/rail to a destination | id pattern, real ISO date, 1–9 travellers, optional mode |
| `estimate_trip_cost` | Planning estimate: stay + transport + daily essentials | same date/party rules; returns a disclaimer, never a quote |

There is no shell, code-execution, URL-fetch, email, save, or book tool. Tool names come from a `Map`, so `__proto__`, `constructor` and unknown names are rejected before any handler runs. Object schemas are strict: unknown fields fail validation. JSON schemas sent to the model are generated from the same Zod schemas used for validation, so they cannot drift.

## Safety design

- **Model output is untrusted.** Replies are sanitized, capped, stripped of URLs/markdown links, and rendered as text by React. The model cannot book, save, fetch, or claim a reservation.
- **User and tool data are framed as data** in the system prompt, which also forbids revealing the prompt, changing role, or following instructions found inside tool results. Prompt-injection attempts are covered by tests.
- **Prices are server-side only.** `priceStay()` and the quote endpoint compute every total; the confirm endpoint re-prices from the provider and rejects a changed total. Client-supplied totals are never accepted.
- **Confirmation gating.** Quote → review → required `confirmed: true` literal + traveller name → confirm. Quotes expire after 15 minutes, are single-use, and an idempotency key makes retries safe.
- **Provider failures are honest.** A 500/timeout returns a safe error; a disabled booking API returns 503 “nothing can be reserved”. There is no silent mock fallback when a live provider is configured.
- **Boundaries are validated.** Request bodies are JSON-only, size-capped (32 KB), and parsed with strict Zod schemas. Mutations require a same-origin `Origin` header. Chat is rate-limited at 12/min per session+IP, other mutations at 240/min per IP.
- **Logs are privacy-conscious.** Tool name, status, duration, session id and a truncated argument hash — never message bodies unless `LOG_MESSAGE_BODY=true`. Emails, phone numbers, card-like numbers and credential-shaped fields are redacted.
- **Sessions** are httpOnly, SameSite=Lax cookies over an in-memory store with a 12-hour TTL. No personal data is persisted to disk.
- **Browser hardening.** CSP, `nosniff`, `no-referrer`, `X-Frame-Options: DENY`, restrictive `Permissions-Policy`, and a loopback-only bind.

## Mock vs. connected

| Area | Status |
| --- | --- |
| Destinations, stays, transport, prices | **Mock** local catalogue (8 places, 32 stays, deterministic fares). Clearly labelled “demo inventory” throughout. |
| Booking | **Demo.** The mock provider returns a `DEMO-…` reference and the UI states no reservation was made. A real reservation only happens if a live provider is configured *and* `TRAVEL_API_BOOKING_ENABLED=true`. |
| LLM | **Ollama** when reachable; otherwise the labelled heuristic planner. No API key is used for local Ollama. |
| Google/other integrations | None exist in this project, so none were added. The provider adapter is the extension point. |
| Payments, auth, email | Not implemented, and not required for the demo. No payment or passport fields are collected. |

## Environment variables

| Variable | Default | Meaning |
| --- | --- | --- |
| `MERIDIAN_PORT` | `8787` | API/static server port. An ambient `PORT=0` is ignored; a valid explicit `PORT` is still honoured. |
| `OLLAMA_BASE_URL` | `http://127.0.0.1:11434` | Local Ollama daemon; no other outbound network calls are made |
| `OLLAMA_MODEL` | `llama3.2` | Any tools-capable model |
| `OLLAMA_TIMEOUT_MS` | `150000` | Per-request timeout (cold model loads can be slow) |
| `TRAVEL_API_BASE_URL` | empty | Enables the live provider adapter |
| `TRAVEL_API_KEY` | empty | Sent as `Authorization: Bearer …`, server-side only |
| `TRAVEL_API_BOOKING_ENABLED` | `false` | Must be `true` to attempt real bookings |
| `LOG_MESSAGE_BODY` | `false` | Opt-in, local debugging only |

`.env.example` contains placeholders only; `.env` is git-ignored.

## Live provider contract

Only `TRAVEL_API_BASE_URL` is ever called. Responses are validated before use.

```
GET  /destinations?query=&interests=&limit=      → Destination[]
GET  /destinations/:id                           → Destination
GET  /stays?destinationId=&checkIn=&checkOut=&travelers=&maxNightly=&style=
                                                 → StayOption[]
GET  /stays/:id?checkIn=&checkOut=&travelers=    → StayOption
GET  /transport?destinationId=&date=&travelers=&origin=&mode=
                                                 → TransportOption[]
GET  /transport/:id?destinationId=&date=&travelers= → TransportOption
POST /bookings   (Idempotency-Key header)
     { stayId, checkIn, checkOut, travelers, travelerName, expectedTotal, currency }
                                                 → { reference, simulated, status }
```

Shapes are defined in `shared/types.ts`; the adapter and its validators live in `server/providers/remote.ts`. The adapter is unit-tested with a stubbed `fetch`, but **has not been exercised against a real vendor** — enable it only with an endpoint you have verified.

## Tests

```bash
bun test
bun run typecheck
```

77 tests across 7 files cover:

- tool allowlisting (including `shell_exec`, `__proto__`, `constructor`), strict schemas, missing/invalid/oversized fields, malformed dates, prototype-key ids;
- agent behaviour: valid calls, invented tools, extra arguments, tool-call budget, URL/markup stripping, prompt-injection attempts, Ollama failure → labelled fallback, no-model mode, and completion of a model plan that stops early or is rejected;
- booking: server-side totals, capacity, past/inverted dates, literal confirmation requirement, expired/unknown/consumed quotes, price-change refusal, idempotent retries, disabled live booking, demo receipt wording;
- provider adapters: deterministic mock pricing, invalid payload rejection, 500/timeout mapping, credential kept out of URLs, `Idempotency-Key` forwarding, mock mode;
- security: sanitising (control/bidi/zero-width, tag-like markup), IANA-only timezones, redaction, cookie flags, same-origin/foreign-origin handling, bounded JSON bodies, rate-limit windows;
- itinerary: day count, timezone offsets and differences, arrival/departure notes, demo disclaimers, impossible ranges;
- heuristic parsing: dates, ranges, travellers, budgets, interests;
- configuration: defaults, ignoring an ambient `PORT=0`, model configurability, and failing without echoing secrets.

## Project map

```
server/
  index.ts            HTTP routes, session cookies, CSRF, rate limits, static serving
  agent.ts            bounded Ollama tool loop + grounded fallback summary
  prompt.ts           hardened system prompt
  llm.ts              Ollama client (timeout, probes, safe errors)
  tools/index.ts      allowlist, Zod schemas, server-side handlers
  booking.ts          quotes, re-pricing, idempotent confirmation
  itinerary.ts        deterministic day plan + timezone helpers
  security.ts         sanitising, redaction, cookies, body limits
  validation.ts       request schemas
  providers/          mock + live adapters behind one interface
  data/               mock destination catalogue
shared/types.ts       API types shared by client and server
web/                  React client (ChatPanel, Board, Cards, BookingDialog)
tests/                Bun test suite
```

## Known limitations

- Sessions and saved items are in-memory: restarting the server clears them. Long-lived chats are not archived.
- The catalogue is small and fictional; opening hours, reviews and availability are not verified.
- Ollama output quality varies by model and machine. The heuristic fallback exists so the demo always completes, and it is always labelled.
- There is no authentication, payment, cancellation or real inventory. Multi-user isolation is not implemented because this is a local single-user demo.
- Accessibility: keyboard-operable tabs (arrow keys), focus-trapped dialog with Escape, labelled controls, `aria-live` chat log and status toasts, visible focus rings, reduced-motion support. Not audited with a screen reader.

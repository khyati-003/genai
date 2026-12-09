# Meridian — India travel desk

A simple travel-planning demo for trips inside India. A visitor lands on a public home page, signs in with a clearly labelled demo account, and opens a dashboard. There they choose a starting city, destination, dates, travellers, budget and interests. Results open on a dedicated page with demo stays, ticket options, an INR estimate, a day-by-day itinerary, and a confirmation-gated booking preview.

The app never invents live prices or confirms a booking. All inventory is clearly labelled demo data. A real travel API can be connected through one provider adapter (see [Live provider contract](#live-provider-contract)).

![stack](https://img.shields.io/badge/Bun-server-0d4a42) ![stack](https://img.shields.io/badge/React-Vite-0d4a42) ![stack](https://img.shields.io/badge/currency-INR-0d4a42)

---

## What works end to end

1. **Landing** — `/` explains the trip planner and the safety rules, with **Plan a trip**, **Log in** and **Sign up** actions.
2. **Demo account** — `/login` and `/signup` use in-memory demo accounts. Passwords are hashed with Argon2id. There is no email check, password reset or database, and the page says so. **Continue with the demo account** works without a password.
3. **Plan** — the protected dashboard at `/app` takes a starting city (Delhi, Mumbai, Bengaluru and others), a destination, dates, travellers, an optional nightly budget and optional interests. Press **Plan my trip**.
4. **Results** — a dedicated page at `/app/trips/:id` repeats the submitted details, then shows stays, labelled **ticket options** (flights and trains in ₹ INR), a server-computed estimate and an itinerary. **Edit trip details** returns to the dashboard.
5. **Trips** — every plan is kept in the session and listed on the dashboard. Opening one re-runs the demo inventory with current rates. Trips are lost on restart.
6. **Save** — save a stay, a transport option or an itinerary. Saved items are re-priced from the catalogue on reload, not trusted from the client.
7. **Booking preview** — shows the exact stay, dates, travellers, nightly rate, fee, taxes, total and terms. Confirmation needs a name and an explicit checkbox. The result is a **demo receipt** that says no reservation was made, unless a live booking API is configured and enabled.
8. **Ask** *(optional)* — a collapsible assistant answers questions with the same validated tools. With no model endpoint it uses a labelled rule-based planner.

The catalogue covers 24 places across 20 states and union territories, including Rajasthan, Kerala, Goa, Maharashtra, Delhi (NCT), Uttar Pradesh, Uttarakhand, Himachal Pradesh, Ladakh, Karnataka, Punjab, West Bengal, Tamil Nadu, Puducherry, Gujarat, Jammu and Kashmir, Sikkim, Meghalaya, Odisha, and the Andaman and Nicobar Islands. Place names use standard English spellings; all times are IST (`Asia/Kolkata`) and all prices are INR.

## Which integrations exist

| Area | Status |
| --- | --- |
| Destinations, stays, transport, prices | **Demo** local catalogue in `server/data/destinations.ts`. 24 places, 72 stays, deterministic demo fares. |
| Booking | **Demo.** The mock provider returns a `DEMO-…` reference; the UI says no reservation was made. |
| LLM | **Ollama** when reachable, or an authenticated OpenAI-compatible endpoint when configured. Otherwise the labelled rule-based planner. |
| Google Maps, payments, email, auth | **Not configured.** No such integration exists in this project, so none was added. |

## Quick start

Requirements: [Bun](https://bun.sh) 1.2+ and, optionally, Ollama.

```bash
bun install
cp .env.example .env      # optional
bun run dev               # API on http://127.0.0.1:8787
bun run dev:web           # client on http://127.0.0.1:5173
```

Open **http://127.0.0.1:5173** for development. For a production-style single process:

```bash
bun run build
bun run start             # http://127.0.0.1:8787
```

## Model setup: local and production are different

### Local Ollama

```bash
ollama pull llama3.2      # or another tool-calling model
ollama serve              # usually already running
```

`.env` defaults:

```env
LLM_PROVIDER=ollama
OLLAMA_BASE_URL=http://127.0.0.1:11434
OLLAMA_MODEL=llama3.2
```

The model name and endpoint are configuration, not code. The header shows whether a model is connected.

### Render (or any host)

**An Ollama instance on your own computer is not reachable from Render.** `127.0.0.1` inside a Render container points at the container itself. A free Render instance also cannot host Ollama.

Choose one:

- **No model (default, free).** Do not set Ollama variables. The app answers with the labelled rule-based planner. This is honest and fully usable.
- **A hosted Ollama you control**, reachable over HTTPS, ideally behind an auth proxy. Set `OLLAMA_BASE_URL` and `OLLAMA_MODEL`. If the proxy needs a bearer token, set `OLLAMA_API_KEY` as a Render secret.
- **A hosted OpenAI-compatible endpoint** (for example a model API you already pay for). Set these as Render secrets:

```env
LLM_PROVIDER=openai
LLM_BASE_URL=https://your-endpoint.example/v1
LLM_MODEL=your-model-name
LLM_API_KEY=<set in Render's secret settings, never in Git>
```

Never expose an unauthenticated model endpoint to the public internet. Keys are read server-side only; the client never receives them. If `LLM_PROVIDER=openai` is set without a URL, model or key, the server refuses to start and names the missing variable (it never prints the value).

## Deploy on Render

The repo includes `render.yaml` for a free web service named `genai`:

- Build: `bun install --frozen-lockfile && bun run build`
- Start: `bun run start`
- Health check: `/api/health`
- `MERIDIAN_HOST=0.0.0.0` so Render can route traffic. `PORT` comes from Render.

Push the repo, then use **New → Blueprint** in Render, or deploy the existing service from the latest commit.

Free-plan limits: 0.1 CPU / 512 MB, sleep after 15 minutes idle (~1 minute to wake), and in-memory sessions. Saved options, itineraries and quotes are lost on restart or deploy. There is no built-in access control on the free plan.

## Environment variables

| Variable | Default | Meaning |
| --- | --- | --- |
| `MERIDIAN_PORT` | `8787` | API/static port. An ambient `PORT=0` is ignored; a valid `PORT` is honoured. |
| `MERIDIAN_HOST` | `127.0.0.1` | Bind address. Use `0.0.0.0` on Render. |
| `LLM_PROVIDER` | `ollama` | `ollama` or `openai`. |
| `LLM_MODEL` | falls back to `OLLAMA_MODEL` | Model name for either provider. |
| `LLM_BASE_URL` | empty | Required for `openai`; an http(s) base URL. |
| `LLM_API_KEY` | empty | Required for `openai`; sent as a bearer token, server-side only. |
| `OLLAMA_BASE_URL` | `http://127.0.0.1:11434` | Local or hosted Ollama daemon. |
| `OLLAMA_MODEL` | `llama3.2` | Any tools-capable Ollama model. |
| `OLLAMA_API_KEY` | empty | Optional bearer token for an Ollama auth proxy. |
| `OLLAMA_TIMEOUT_MS` | `150000` | Per-request model timeout. |
| `TRAVEL_API_BASE_URL` | empty | Enables the live provider adapter. |
| `TRAVEL_API_KEY` | empty | Bearer token for the live provider. |
| `TRAVEL_API_BOOKING_ENABLED` | `false` | Must be `true` to attempt a real booking. |
| `LOG_MESSAGE_BODY` | `false` | Opt-in local debugging only. |

`.env.example` has placeholders only. `.env` is git-ignored.

## Honesty and safety rules

- **Prices come from the server.** The model writes prose only. It cannot book, save, fetch or claim a reservation.
- **Pages are protected.** Planning, trips, chat, saved options, itineraries and booking routes require a signed-in session. Health, the session probe, destinations and the auth routes are public.
- **Demo auth is not production-secure.** Passwords are Argon2id hashes in memory. There is no database, email verification or password reset. Say so in the demo.
- **Demo data is labelled** on the page, in the assistant header, in tool notes and in the receipt.
- **Confirmation is explicit.** A quote must be reviewed, then a name and checkbox are required. Quotes expire after 15 minutes and are single-use; an idempotency key makes retries safe.
- **Model output is untrusted.** Replies are sanitised, capped and rendered as text. URLs and markup are stripped.
- **Provider failures are visible.** A broken endpoint shows an error; it never silently becomes fake live data.
- **No secrets in the client.** API keys stay in environment variables or Render's secret settings.

## Tests and checks

```bash
bun run typecheck
bun test
bun run build
```

Tests across 8 files cover the tool allowlist and strict schemas, the absence of booking or payment tools, agent tool calling and fallback, form planning with preferences, demo accounts and password checks, booking gating and re-pricing, mock and remote provider adapters, text sanitising and timezones, itinerary generation, and configuration including the hosted-model provider. The exact count is printed by `bun test`.

A short record of this review pass is in [`REVIEW-NOTES.md`](REVIEW-NOTES.md).

## Project map

```
server/
  index.ts            HTTP routes, sessions, CSRF, rate limits, static serving
  plan.ts             deterministic trip plan for the main form
  agent.ts            bounded model tool loop + grounded fallback summary
  prompt.ts           hardened system prompt
  llm.ts              Ollama + OpenAI-compatible clients
  tools/index.ts      allowlist, Zod schemas, server-side handlers
  booking.ts          quotes, re-pricing, idempotent confirmation
  itinerary.ts        day plan, IST offsets, practical notes
  providers/          mock + live adapters behind one interface
  data/               India demo catalogue
shared/types.ts       API types shared by client and server
web/                  React client (search form, Board, cards, booking dialog, assistant)
tests/                Bun test suite
```

## Live provider contract

Only `TRAVEL_API_BASE_URL` is called, and responses are validated before use.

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

Shapes are in `shared/types.ts`; the adapter is in `server/providers/remote.ts`. The adapter is unit-tested with a stubbed `fetch` but has **not** been run against a real vendor. Enable it only with an endpoint you have verified.

## Known limitations

- Demo catalogue only: opening hours, ratings and availability are not verified or live.
- Sessions and saved items are in memory, so a restart or Render sleep clears them.
- No accounts, payments, cancellation or real inventory. Booking previews are demos.
- Localisation: the project has no translation layer, so the interface is in English only. No machine-translated Hindi was added.
- Accessibility: labelled controls, keyboard-operable tabs and dialog, visible focus, `aria-live` status messages and reduced-motion support. Not audited with a screen reader.

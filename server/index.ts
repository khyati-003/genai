import path from "node:path";
import type {
  AuthResponse,
  BookingQuote,
  FavoriteKind,
  HealthStatus,
  PlanResponse,
  SavedItem,
  SessionState,
  TripSummary,
} from "../shared/types";
import { AuthError, authStore } from "./auth";
import { loadConfig } from "./config";
import { runAgentTurn } from "./agent";
import { BookingError, confirmBooking, createQuote } from "./booking";
import { buildItinerary } from "./itinerary";
import { isIsoDate, nightsBetween } from "./lib/dates";
import { createLlmClient } from "./llm";
import { buildPlan, planRequestSchema } from "./plan";
import { priceStay } from "./pricing";
import { createProvider } from "./providers";
import { ProviderError, type TravelProvider } from "./providers/types";
import { RateLimiter } from "./rateLimit";
import {
  isSameOriginRequest,
  jsonError,
  parseCookies,
  readJsonBody,
  redact,
  sanitizeSingleLine,
  sanitizeTimezone,
  sanitizeText,
  sessionCookie,
  hashArgs,
} from "./security";
import { SessionStore, capList, type Session } from "./store";
import {
  chatRequestSchema,
  confirmRequestSchema,
  favoriteRequestSchema,
  firstFieldErrors,
  itineraryRequestSchema,
  loginRequestSchema,
  quoteRequestSchema,
  signupRequestSchema,
} from "./validation";

const config = loadConfig();
const provider = createProvider(config);
const llm = createLlmClient(config);
const sessions = new SessionStore();
const chatLimiter = new RateLimiter(12, 60_000);
const authLimiter = new RateLimiter(10, 60_000);
const apiLimiter = new RateLimiter(240, 60_000);
const AUTH_NOTE =
  "Demo account only. Accounts and trips live in memory and are lost when the server restarts. Do not reuse a real password.";
const DIST_DIR = path.resolve(process.cwd(), "dist");

function logEvent(event: string, fields: Record<string, unknown> = {}): void {
  console.log(JSON.stringify({ level: "info", event, at: new Date().toISOString(), ...redact(fields) }));
}

function securityHeaders(extra: Record<string, string> = {}): Headers {
  const headers = new Headers({
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "no-referrer",
    "X-Frame-Options": "DENY",
    "Permissions-Policy": "geolocation=(), camera=(), microphone=()",
    ...extra,
  });
  return headers;
}

interface RequestContext {
  session: Session;
  ip: string;
  isNew: boolean;
}

function requestContext(request: Request, server: Bun.Server<unknown>): RequestContext {
  const cookies = parseCookies(request.headers.get("cookie"));
  const existingId = cookies["meridian_sid"];
  const session = sessions.getOrCreate(existingId);
  const ip = server.requestIP(request)?.address ?? "local";
  return { session, ip, isNew: session.id !== existingId };
}

function withSessionHeaders(ctx: RequestContext, headers: Headers): Headers {
  if (ctx.isNew) headers.append("Set-Cookie", sessionCookie(ctx.session.id, 12 * 60 * 60));
  return headers;
}

function jsonResponse(body: unknown, status: number, headers: Headers): Response {
  headers.set("Content-Type", "application/json; charset=utf-8");
  headers.set("Cache-Control", "no-store");
  return new Response(JSON.stringify(body), { status, headers });
}

function money(currency: string, amount: number): string {
  try {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency,
      maximumFractionDigits: 0,
    }).format(amount);
  } catch {
    return `${currency} ${amount}`;
  }
}

const ALLOWED_QUERY_KEYS: Record<FavoriteKind, string[]> = {
  destination: [],
  stay: ["checkIn", "checkOut", "travelers"],
  transport: ["destinationId", "date", "travelers", "origin"],
};

class HttpError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly fields?: Record<string, string>,
  ) {
    super(message);
  }
}

interface ResolvedQuery {
  checkIn: string;
  checkOut: string;
  travelers: number;
  destinationId?: string;
  date: string;
  origin?: string;
}

function resolveQuery(kind: FavoriteKind, raw: Record<string, string | number>): ResolvedQuery {
  for (const key of Object.keys(raw)) {
    if (!ALLOWED_QUERY_KEYS[kind].includes(key)) {
      throw new HttpError(400, "invalid_query", `Unexpected field for a saved ${kind}.`);
    }
  }
  const str = (value: unknown): string => (typeof value === "string" ? sanitizeSingleLine(value, 80) : "");
  const num = (value: unknown): number => (typeof value === "number" && Number.isFinite(value) ? value : 0);

  const checkIn = str(raw.checkIn);
  const checkOut = str(raw.checkOut);
  const travelers = num(raw.travelers);
  const date = str(raw.date) || checkIn;
  if (kind !== "destination") {
    if (!isIsoDate(checkIn) || !isIsoDate(checkOut)) {
      throw new HttpError(400, "invalid_dates", "Saved options need valid check-in and check-out dates.");
    }
    const nights = nightsBetween(checkIn, checkOut);
    if (nights <= 0 || nights > 30) {
      throw new HttpError(400, "invalid_dates", "Trip length must be between 1 and 30 nights.");
    }
  }
  if (kind !== "destination" && (!Number.isInteger(travelers) || travelers < 1 || travelers > 9)) {
    throw new HttpError(400, "invalid_travelers", "Traveller count must be between 1 and 9.");
  }
  const destinationId = str(raw.destinationId);
  if (kind === "transport" && !/^[a-z0-9-]{2,40}$/i.test(destinationId)) {
    throw new HttpError(400, "invalid_destination", "Saved transport options need a destination.");
  }
  const origin = str(raw.origin);
  return {
    checkIn,
    checkOut,
    travelers,
    date,
    ...(destinationId ? { destinationId } : {}),
    ...(origin ? { origin } : {}),
  };
}

async function resolveSavedItem(
  travelProvider: TravelProvider,
  kind: FavoriteKind,
  refId: string,
  rawQuery: Record<string, string | number>,
): Promise<SavedItem> {
  const query = resolveQuery(kind, rawQuery);
  const base = {
    id: crypto.randomUUID(),
    kind,
    refId,
    addedAt: new Date().toISOString(),
    query: { ...rawQuery },
  };

  if (kind === "destination") {
    const destination = await travelProvider.getDestination(refId);
    if (!destination) throw new HttpError(404, "not_found", "That destination is not in the inventory.");
    return {
      ...base,
      title: destination.name,
      subtitle: `${destination.country} · ${destination.region}`,
      priceLabel: `From ${money(destination.currency, destination.fromNightly)} / night`,
      meta: {
        Timezone: destination.timezone,
        "Best months": destination.bestMonths.join(", "),
        "Price band": destination.priceBand,
        "Local currency": destination.practical.currency,
        "Ideal trip": "3–5 nights",
      },
    };
  }

  if (kind === "stay") {
    const stay = await travelProvider.getStay(refId, {
      checkIn: query.checkIn,
      checkOut: query.checkOut,
      travelers: query.travelers,
    });
    if (!stay) throw new HttpError(404, "not_found", "That stay is not available for those dates.");
    if (stay.maxGuests < query.travelers) {
      throw new HttpError(409, "over_capacity", `${stay.name} sleeps up to ${stay.maxGuests}.`);
    }
    const priced = priceStay(stay);
    return {
      ...base,
      title: stay.name,
      subtitle: `${stay.destinationName} · ${stay.neighborhood} · ${stay.style}`,
      priceLabel: `${money(stay.currency, stay.nightlyRate)} / night`,
      meta: {
        Nights: stay.nights,
        Travelers: query.travelers,
        Rating: `${stay.rating.toFixed(1)} / 5`,
        Sleeps: stay.maxGuests,
        "Trip total": money(stay.currency, priced.total),
        Cancellation: stay.cancellation,
      },
    };
  }

  const transport = await travelProvider.getTransport(refId, {
    destinationId: query.destinationId!,
    date: query.date,
    travelers: query.travelers,
    ...(query.origin ? { origin: query.origin } : {}),
  });
  if (!transport) throw new HttpError(404, "not_found", "That transport option is not available for that date.");
  const hours = Math.floor(transport.durationMinutes / 60);
  const minutes = transport.durationMinutes % 60;
  return {
    ...base,
    title: `${transport.carrier} to ${transport.destinationName}`,
    subtitle: `${transport.mode === "flight" ? "Flight" : "Rail"} · ${dayAndTime(query.date, transport.departLocal)}`,
    priceLabel: `${money(transport.currency ?? "USD", transport.total)} total`,
    meta: {
      Date: transport.date,
      Departure: transport.departLocal,
      Duration: `${hours}h ${String(minutes).padStart(2, "0")}m`,
      Stops: transport.stops,
      Travelers: transport.travelers,
      "Carbon estimate": `${transport.carbonKg} kg`,
    },
  };
}

function dayAndTime(date: string, time: string): string {
  return `${date} at ${time}`;
}

async function handleChat(request: Request, ctx: RequestContext, headers: Headers): Promise<Response> {
  const limit = chatLimiter.check(`${ctx.ip}:${ctx.session.id}`);
  if (!limit.allowed) {
    headers.set("Retry-After", String(limit.retryAfterSeconds));
    const error = jsonError(429, "rate_limited", "Too many planning requests. Wait a moment and try again.");
    return jsonResponse(error.body, error.status, headers);
  }

  const body = await readJsonBody(request);
  if (!body.ok) return jsonResponse({ error: { code: body.code, message: body.message } }, body.status, headers);

  const parsed = chatRequestSchema.safeParse(body.value);
  if (!parsed.success) {
    const error = jsonError(400, "invalid_request", "Some fields need attention.", firstFieldErrors(parsed.error));
    return jsonResponse(error.body, error.status, headers);
  }

  ctx.session.brief = parsed.data.brief;
  const result = await runAgentTurn({
    message: parsed.data.message,
    brief: parsed.data.brief,
    history: parsed.data.history,
    provider,
    llm,
  });

  logEvent("chat.turn", {
    session: ctx.session.id,
    aiMode: result.aiMode,
    model: result.model,
    tools: result.toolTrace.map((entry) => `${entry.tool}:${entry.status}`).join(","),
    durationMs: result.durationMs,
    ...(config.logMessageBody ? { message: sanitizeText(parsed.data.message, 400) } : { messageHash: hashArgs(parsed.data.message) }),
  });
  if (result.warnings.length) logEvent("chat.warnings", { session: ctx.session.id, count: result.warnings.length });

  return jsonResponse(result, 200, headers);
}

async function handleApi(request: Request, url: URL, server: Bun.Server<unknown>): Promise<Response> {
  const ctx = requestContext(request, server);
  const headers = withSessionHeaders(ctx, securityHeaders());
  const method = request.method;
  const pathname = url.pathname;

  if (method !== "GET" && method !== "HEAD") {
    if (!isSameOriginRequest(request)) {
      const error = jsonError(403, "cross_origin_blocked", "Requests must come from this application's origin.");
      return jsonResponse(error.body, error.status, headers);
    }
    const limit = apiLimiter.check(ctx.ip);
    if (!limit.allowed) {
      headers.set("Retry-After", String(limit.retryAfterSeconds));
      return jsonResponse({ error: { code: "rate_limited", message: "Too many requests." } }, 429, headers);
    }
  }

  try {
    if (method === "GET" && pathname === "/api/health") {
      const health = await getHealth();
      return jsonResponse(health, 200, headers);
    }

    if (method === "GET" && pathname === "/api/session") {
      const state: SessionState = {
        auth: ctx.session.authUser,
        brief: ctx.session.brief,
        trips: ctx.session.trips,
        saved: ctx.session.saved,
        itineraries: ctx.session.itineraries,
        bookings: ctx.session.bookings,
      };
      return jsonResponse(state, 200, headers);
    }

    if (method === "POST" && (pathname === "/api/auth/signup" || pathname === "/api/auth/login" || pathname === "/api/auth/demo")) {
      const authLimit = authLimiter.check(ctx.ip);
      if (!authLimit.allowed) {
        headers.set("Retry-After", String(authLimit.retryAfterSeconds));
        const error = jsonError(429, "rate_limited", "Too many sign-in attempts. Wait a minute and try again.");
        return jsonResponse(error.body, error.status, headers);
      }

      if (pathname === "/api/auth/demo") {
        ctx.session.authUser = authStore.demoUser();
        logEvent("auth.demo", { session: ctx.session.id, user: ctx.session.authUser.id });
        const response: AuthResponse = { user: ctx.session.authUser, note: AUTH_NOTE };
        return jsonResponse(response, 200, headers);
      }

      const body = await readJsonBody(request);
      if (!body.ok) return jsonResponse({ error: { code: body.code, message: body.message } }, body.status, headers);
      const schema = pathname === "/api/auth/signup" ? signupRequestSchema : loginRequestSchema;
      const parsed = schema.safeParse(body.value);
      if (!parsed.success) {
        const error = jsonError(400, "invalid_request", "Check the highlighted fields.", firstFieldErrors(parsed.error));
        return jsonResponse(error.body, error.status, headers);
      }

      try {
        const user =
          pathname === "/api/auth/signup"
            ? await authStore.signUp(parsed.data as { name: string; email: string; password: string })
            : await authStore.login(parsed.data as { email: string; password: string });
        ctx.session.authUser = user;
        logEvent(pathname === "/api/auth/signup" ? "auth.signup" : "auth.login", {
          session: ctx.session.id,
          user: user.id,
        });
        const response: AuthResponse = { user, note: AUTH_NOTE };
        return jsonResponse(response, pathname === "/api/auth/signup" ? 201 : 200, headers);
      } catch (error) {
        if (error instanceof AuthError) {
          const body = jsonError(error.status, error.code, error.message);
          return jsonResponse(body.body, body.status, headers);
        }
        throw error;
      }
    }

    if (method === "POST" && pathname === "/api/auth/logout") {
      const userId = ctx.session.authUser?.id;
      ctx.session.authUser = null;
      ctx.session.trips = [];
      ctx.session.tripRequests.clear();
      ctx.session.saved = [];
      ctx.session.itineraries = [];
      ctx.session.bookings = [];
      ctx.session.quotes.clear();
      logEvent("auth.logout", { session: ctx.session.id, user: userId ?? null });
      return jsonResponse({ ok: true }, 200, headers);
    }

    // Everything below needs an account. Health, session, destinations and the
    // auth routes above stay public.
    const PUBLIC_PATHS = new Set(["/api/destinations"]);
    if (!ctx.session.authUser && !PUBLIC_PATHS.has(pathname)) {
      const error = jsonError(401, "auth_required", "Sign in to plan a trip or open your saved trips.");
      return jsonResponse(error.body, error.status, headers);
    }

    if (method === "GET" && pathname === "/api/destinations") {
      const destinations = await provider.searchDestinations({ query: "", limit: 30 });
      return jsonResponse({ destinations }, 200, headers);
    }

    if (method === "POST" && pathname === "/api/plan") {
      const body = await readJsonBody(request);
      if (!body.ok) return jsonResponse({ error: { code: body.code, message: body.message } }, body.status, headers);
      const parsed = planRequestSchema.safeParse(body.value);
      if (!parsed.success) {
        const error = jsonError(400, "invalid_request", "Trip details need attention.", firstFieldErrors(parsed.error));
        return jsonResponse(error.body, error.status, headers);
      }
      const plan = await buildPlan(parsed.data, provider);
      if (!plan) {
        const error = jsonError(404, "not_found", "That destination is not in the demo catalogue.");
        return jsonResponse(error.body, error.status, headers);
      }
      ctx.session.brief = plan.brief;
      const tripId = crypto.randomUUID();
      const summary: TripSummary = {
        id: tripId,
        destinationId: plan.destination.id,
        destinationName: plan.destination.name,
        state: plan.destination.state,
        origin: parsed.data.origin,
        startDate: parsed.data.startDate,
        endDate: parsed.data.endDate,
        nights: nightsBetween(parsed.data.startDate, parsed.data.endDate),
        travelers: parsed.data.travelers,
        budgetPerNight: parsed.data.budgetPerNight ?? null,
        interests: parsed.data.interests,
        currency: plan.destination.currency,
        estimateTotal: plan.estimate?.total ?? null,
        createdAt: new Date().toISOString(),
      };
      ctx.session.trips = capList([summary, ...ctx.session.trips], 20);
      ctx.session.tripRequests.set(tripId, parsed.data);
      while (ctx.session.tripRequests.size > 20) {
        const oldest = ctx.session.tripRequests.keys().next().value;
        if (oldest === undefined) break;
        ctx.session.tripRequests.delete(oldest);
      }
      logEvent("trip.plan", {
        session: ctx.session.id,
        destination: plan.destination.id,
        nights: nightsBetween(parsed.data.startDate, parsed.data.endDate),
        travelers: parsed.data.travelers,
      });
      const response: PlanResponse = {
        tripId,
        destination: plan.destination,
        stays: plan.stays,
        transport: plan.transport,
        estimate: plan.estimate,
        brief: plan.brief,
        notes: plan.notes,
      };
      return jsonResponse(response, 200, headers);
    }

    if (method === "GET" && pathname === "/api/trips") {
      return jsonResponse({ trips: ctx.session.trips }, 200, headers);
    }

    if (method === "GET" && pathname.startsWith("/api/trips/")) {
      const tripId = pathname.slice("/api/trips/".length);
      if (!/^[a-f0-9-]{36}$/i.test(tripId)) {
        const error = jsonError(404, "not_found", "That trip is not in this session.");
        return jsonResponse(error.body, error.status, headers);
      }
      const request = ctx.session.tripRequests.get(tripId);
      const plan = request ? await buildPlan(request as never, provider) : null;
      if (!request || !plan) {
        const error = jsonError(404, "not_found", "That trip is not in this session. Plan it again from the dashboard.");
        return jsonResponse(error.body, error.status, headers);
      }
      const response: PlanResponse = {
        tripId,
        destination: plan.destination,
        stays: plan.stays,
        transport: plan.transport,
        estimate: plan.estimate,
        brief: plan.brief,
        notes: plan.notes,
      };
      return jsonResponse(response, 200, headers);
    }

    if (method === "POST" && pathname === "/api/chat") {
      return await handleChat(request, ctx, headers);
    }

    if (method === "POST" && pathname === "/api/favorites") {
      const body = await readJsonBody(request);
      if (!body.ok) return jsonResponse({ error: { code: body.code, message: body.message } }, body.status, headers);
      const parsed = favoriteRequestSchema.safeParse(body.value);
      if (!parsed.success) {
        const error = jsonError(400, "invalid_request", "Saved option is invalid.", firstFieldErrors(parsed.error));
        return jsonResponse(error.body, error.status, headers);
      }
      const existing = ctx.session.saved.find(
        (item) =>
          item.kind === parsed.data.kind &&
          item.refId === parsed.data.refId &&
          JSON.stringify(item.query) === JSON.stringify(parsed.data.query),
      );
      if (existing) return jsonResponse({ saved: existing, items: ctx.session.saved }, 200, headers);

      const item = await resolveSavedItem(provider, parsed.data.kind, parsed.data.refId, parsed.data.query);
      ctx.session.saved = capList([item, ...ctx.session.saved], 40);
      logEvent("favorites.add", { session: ctx.session.id, kind: item.kind, refId: item.refId });
      return jsonResponse({ saved: item, items: ctx.session.saved }, 201, headers);
    }

    if (method === "DELETE" && pathname.startsWith("/api/favorites/")) {
      const id = pathname.slice("/api/favorites/".length);
      if (!/^[a-f0-9-]{36}$/i.test(id)) {
        const error = jsonError(400, "invalid_id", "Unknown saved option.");
        return jsonResponse(error.body, error.status, headers);
      }
      const before = ctx.session.saved.length;
      ctx.session.saved = ctx.session.saved.filter((item) => item.id !== id);
      return jsonResponse({ removed: ctx.session.saved.length < before, items: ctx.session.saved }, 200, headers);
    }

    if (method === "POST" && pathname === "/api/itinerary") {
      const body = await readJsonBody(request);
      if (!body.ok) return jsonResponse({ error: { code: body.code, message: body.message } }, body.status, headers);
      const parsed = itineraryRequestSchema.safeParse(body.value);
      if (!parsed.success) {
        const error = jsonError(400, "invalid_request", "Itinerary details are invalid.", firstFieldErrors(parsed.error));
        return jsonResponse(error.body, error.status, headers);
      }
      const destination = await provider.getDestination(parsed.data.destinationId);
      if (!destination) {
        const error = jsonError(404, "not_found", "That destination is not in the inventory.");
        return jsonResponse(error.body, error.status, headers);
      }
      const notes: string[] = [];
      let stay: { id: string; name: string; neighborhood: string; nightlyRate: number } | null = null;
      let stayTotal: number | null = null;
      if (parsed.data.stayId) {
        const stayOption = await provider.getStay(parsed.data.stayId, {
          checkIn: parsed.data.checkIn,
          checkOut: parsed.data.checkOut,
          travelers: parsed.data.travelers,
        });
        if (stayOption) {
          stay = {
            id: stayOption.id,
            name: stayOption.name,
            neighborhood: stayOption.neighborhood,
            nightlyRate: stayOption.nightlyRate,
          };
          stayTotal = priceStay(stayOption).total;
        } else {
          notes.push("The selected stay could not be re-priced, so the itinerary shows destination plans only.");
        }
      }
      const itinerary = buildItinerary({
        destinationId: parsed.data.destinationId,
        checkIn: parsed.data.checkIn,
        checkOut: parsed.data.checkOut,
        travelers: parsed.data.travelers,
        stay,
        estimatedStayTotal: stayTotal,
        originTimezone: sanitizeTimezone(parsed.data.originTimezone),
      });
      if (!itinerary) {
        const error = jsonError(400, "invalid_request", "Could not build an itinerary for those dates.");
        return jsonResponse(error.body, error.status, headers);
      }
      itinerary.notes.push(...notes);
      ctx.session.itineraries = capList(
        [itinerary, ...ctx.session.itineraries.filter((item) => item.id !== itinerary.id)],
        10,
      );
      return jsonResponse({ itinerary, items: ctx.session.itineraries }, 200, headers);
    }

    if (method === "POST" && pathname === "/api/bookings/preview") {
      const body = await readJsonBody(request);
      if (!body.ok) return jsonResponse({ error: { code: body.code, message: body.message } }, body.status, headers);
      const parsed = quoteRequestSchema.safeParse(body.value);
      if (!parsed.success) {
        const error = jsonError(400, "invalid_request", "Booking preview details are invalid.", firstFieldErrors(parsed.error));
        return jsonResponse(error.body, error.status, headers);
      }
      const quote: BookingQuote = await createQuote(ctx.session, parsed.data, { provider });
      logEvent("booking.preview", {
        session: ctx.session.id,
        stay: quote.stayId,
        nights: quote.nights,
        travelers: quote.travelers,
        total: quote.total,
      });
      return jsonResponse({ quote }, 201, headers);
    }

    if (method === "POST" && pathname === "/api/bookings/confirm") {
      const body = await readJsonBody(request);
      if (!body.ok) return jsonResponse({ error: { code: body.code, message: body.message } }, body.status, headers);
      const parsed = confirmRequestSchema.safeParse(body.value);
      if (!parsed.success) {
        const error = jsonError(
          400,
          "confirmation_required",
          "Confirming requires an explicit confirmation, a quote and a traveller name.",
          firstFieldErrors(parsed.error),
        );
        return jsonResponse(error.body, error.status, headers);
      }
      const receipt = await confirmBooking(ctx.session, parsed.data, { provider });
      logEvent("booking.confirmed", {
        session: ctx.session.id,
        reference: receipt.reference,
        simulated: receipt.simulated,
        total: receipt.total,
      });
      return jsonResponse({ receipt, bookings: ctx.session.bookings }, 201, headers);
    }

    const error = jsonError(404, "not_found", "No such API route.");
    return jsonResponse(error.body, error.status, headers);
  } catch (error) {
    if (error instanceof BookingError) {
      const body = jsonError(error.status, error.code, error.message, error.fields);
      return jsonResponse(body.body, body.status, headers);
    }
    if (error instanceof HttpError) {
      const body = jsonError(error.status, error.code, error.message, error.fields);
      return jsonResponse(body.body, body.status, headers);
    }
    if (error instanceof ProviderError) {
      const status = error.retryable ? 502 : 400;
      const body = jsonError(status, error.code, error.message);
      return jsonResponse(body.body, body.status, headers);
    }
    logEvent("api.error", { route: pathname, type: error instanceof Error ? error.name : "unknown" });
    const body = jsonError(500, "internal_error", "Something went wrong on the server. Please try again.");
    return jsonResponse(body.body, body.status, headers);
  }
}

let healthCache: { at: number; value: HealthStatus } | null = null;

async function getHealth(): Promise<HealthStatus> {
  if (healthCache && Date.now() - healthCache.at < 15_000) return healthCache.value;
  const probe = await llm.probe();
  const value: HealthStatus = {
    ok: true,
    llm: {
      provider: config.llmProvider,
      reachable: probe.reachable,
      model: config.llmModel,
      detail: probe.detail,
    },
    provider: { id: provider.meta.id, label: provider.meta.label, simulated: provider.meta.simulated },
    time: new Date().toISOString(),
  };
  healthCache = { at: Date.now(), value };
  return value;
}

async function serveStatic(url: URL): Promise<Response> {
  let pathname: string;
  try {
    pathname = decodeURIComponent(url.pathname);
  } catch {
    return new Response("Bad request", { status: 400 });
  }
  if (pathname === "/") pathname = "/index.html";
  const resolved = path.resolve(DIST_DIR, `.${pathname}`);
  if (!resolved.startsWith(DIST_DIR + path.sep) && resolved !== path.join(DIST_DIR, "index.html")) {
    return new Response("Forbidden", { status: 403 });
  }

  let file = Bun.file(resolved);
  if (!(await file.exists())) {
    if (pathname.startsWith("/assets/") || path.extname(pathname)) {
      return new Response("Not found", { status: 404 });
    }
    file = Bun.file(path.join(DIST_DIR, "index.html"));
    if (!(await file.exists())) {
      return new Response(
        `<!doctype html><html><body style="font-family:system-ui;padding:2rem;max-width:38rem">
        <h1>Meridian API is running</h1>
        <p>The API server is on ${config.host}:${config.port}. The client is not built yet.</p>
        <p>Development: run <code>bun run dev:web</code> and open <code>http://127.0.0.1:5173</code>.</p>
        <p>Production: run <code>bun run build</code>, then restart this server and open <code>http://127.0.0.1:${config.port}</code>.</p>
        </body></html>`,
        { status: 200, headers: { "Content-Type": "text/html; charset=utf-8" } },
      );
    }
  }

  const headers = securityHeaders({
    "Content-Type": file.type || "application/octet-stream",
    "Cache-Control": pathname.startsWith("/assets/")
      ? "public, max-age=31536000, immutable"
      : "no-cache",
    "Content-Security-Policy":
      "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
  });
  return new Response(file, { headers });
}

const server = Bun.serve({
  hostname: config.host,
  port: config.port,
  idleTimeout: 240,
  async fetch(request, bunServer) {
    const url = new URL(request.url);
    if (url.pathname.startsWith("/api/")) {
      return handleApi(request, url, bunServer);
    }
    if (request.method !== "GET" && request.method !== "HEAD") {
      return new Response("Method not allowed", { status: 405 });
    }
    return serveStatic(url);
  },
});

logEvent("server.started", {
  port: server.port,
  provider: provider.meta.id,
  simulated: provider.meta.simulated,
  model: config.llmModel,
  llmProvider: config.llmProvider,
  llmBaseUrl: config.llmBaseUrl,
  builtClient: await Bun.file(path.join(DIST_DIR, "index.html")).exists(),
});

export { server, provider, sessions };

import type {
  AuthResponse,
  BookingQuote,
  BookingReceipt,
  ChatResponse,
  Destination,
  FavoriteKind,
  HealthStatus,
  Itinerary,
  PlanResponse,
  SavedItem,
  SessionState,
  TripBrief,
  TripSummary,
} from "../shared/types";

export class ApiError extends Error {
  constructor(
    message: string,
    readonly code: string,
    readonly status: number,
    readonly fields?: Record<string, string>,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

type Query = Record<string, string | number>;

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(path, {
      credentials: "same-origin",
      ...init,
      headers: {
        ...(init?.body ? { "Content-Type": "application/json" } : {}),
        ...(init?.headers ?? {}),
      },
    });
  } catch {
    throw new ApiError("Could not reach the server. Check that it is running.", "network", 0);
  }
  const text = await response.text();
  let payload: unknown = null;
  try {
    payload = text ? JSON.parse(text) : null;
  } catch {
    payload = null;
  }
  if (!response.ok) {
    const error = (payload as { error?: { code?: string; message?: string; fields?: Record<string, string> } } | null)
      ?.error;
    throw new ApiError(
      error?.message ?? `Request failed (HTTP ${response.status}).`,
      error?.code ?? "request_failed",
      response.status,
      error?.fields,
    );
  }
  return payload as T;
}

const post = <T>(path: string, body: unknown) =>
  call<T>(path, { method: "POST", body: JSON.stringify(body) });

export const api = {
  health: () => call<HealthStatus>("/api/health"),
  session: () => call<SessionState>("/api/session"),
  destinations: () => call<{ destinations: Destination[] }>("/api/destinations"),
  plan: (input: {
    origin: string;
    destinationId: string;
    startDate: string;
    endDate: string;
    travelers: number;
    budgetPerNight?: number;
    interests?: string[];
  }) => post<PlanResponse>("/api/plan", input),
  trip: (id: string) => call<PlanResponse>(`/api/trips/${encodeURIComponent(id)}`),
  trips: () => call<{ trips: TripSummary[] }>("/api/trips"),
  auth: {
    signup: (input: { name: string; email: string; password: string }) =>
      post<AuthResponse>("/api/auth/signup", input),
    login: (input: { email: string; password: string }) => post<AuthResponse>("/api/auth/login", input),
    demo: () => post<AuthResponse>("/api/auth/demo", {}),
    logout: () => post<{ ok: boolean }>("/api/auth/logout", {}),
  },
  chat: (input: { message: string; brief: TripBrief; history: Array<{ role: "user" | "assistant"; content: string }> }) =>
    post<ChatResponse>("/api/chat", input),
  saveFavorite: (kind: FavoriteKind, refId: string, query: Query) =>
    post<{ saved: SavedItem; items: SavedItem[] }>("/api/favorites", { kind, refId, query }),
  removeFavorite: (id: string) =>
    call<{ removed: boolean; items: SavedItem[] }>(`/api/favorites/${encodeURIComponent(id)}`, { method: "DELETE" }),
  itinerary: (input: {
    destinationId: string;
    checkIn: string;
    checkOut: string;
    travelers: number;
    stayId?: string;
    originTimezone?: string;
  }) => post<{ itinerary: Itinerary; items: Itinerary[] }>("/api/itinerary", input),
  bookingPreview: (input: { stayId: string; checkIn: string; checkOut: string; travelers: number }) =>
    post<{ quote: BookingQuote }>("/api/bookings/preview", input),
  bookingConfirm: (input: {
    quoteId: string;
    confirmed: true;
    idempotencyKey: string;
    travelerName: string;
  }) => post<{ receipt: BookingReceipt; bookings: BookingReceipt[] }>("/api/bookings/confirm", input),
};

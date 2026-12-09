import type {
  AuthUser,
  BookingQuote,
  BookingReceipt,
  Itinerary,
  PlanRequest,
  SavedItem,
  SessionState,
  TripBrief,
} from "../shared/types";
import { addDays, todayIso } from "./lib/dates";

export interface Session extends SessionState {
  id: string;
  createdAt: number;
  expiresAt: number;
  quotes: Map<string, BookingQuote>;
  consumedQuotes: Set<string>;
  idempotency: Map<string, BookingReceipt>;
  authUser: AuthUser | null;
  /** Trip requests kept so a planned trip can be reopened with fresh demo prices. */
  tripRequests: Map<string, PlanRequest>;
}

/** Defaults for a new conversation: a 4-night trip three weeks out. */
export function defaultBrief(now: Date = new Date()): TripBrief {
  const start = addDays(todayIso(now), 21);
  return {
    origin: "",
    destination: "",
    startDate: start,
    endDate: addDays(start, 4),
    travelers: 2,
    budgetPerNight: null,
    interests: [],
  };
}

export const SESSION_TTL_MS = 12 * 60 * 60 * 1000;

export class SessionStore {
  private readonly sessions = new Map<string, Session>();
  private lastSweep = 0;

  constructor(
    private readonly ttlMs: number = SESSION_TTL_MS,
    private readonly now: () => number = Date.now,
  ) {}

  create(): Session {
    const now = this.now();
    const session: Session = {
      id: crypto.randomUUID(),
      createdAt: now,
      expiresAt: now + this.ttlMs,
      auth: null,
      brief: defaultBrief(new Date(now)),
      trips: [],
      saved: [],
      itineraries: [],
      bookings: [],
      quotes: new Map(),
      consumedQuotes: new Set(),
      idempotency: new Map(),
      authUser: null,
      tripRequests: new Map(),
    };
    this.sessions.set(session.id, session);
    return session;
  }

  get(id: string): Session | null {
    const session = this.sessions.get(id);
    if (!session) return null;
    if (session.expiresAt <= this.now()) {
      this.sessions.delete(id);
      return null;
    }
    return session;
  }

  getOrCreate(id: string | undefined): Session {
    if (id) {
      const existing = this.get(id);
      if (existing) {
        existing.expiresAt = this.now() + this.ttlMs;
        return existing;
      }
    }
    return this.create();
  }

  prune(): void {
    const now = this.now();
    if (now - this.lastSweep < 60_000) return;
    this.lastSweep = now;
    for (const [id, session] of this.sessions) {
      if (session.expiresAt <= now) this.sessions.delete(id);
    }
  }

  size(): number {
    return this.sessions.size;
  }
}

/** Keeps only the most recent N entries of a list. */
export function capList<T>(list: T[], max: number): T[] {
  return list.length > max ? list.slice(0, max) : list;
}

export type { SavedItem, Itinerary };

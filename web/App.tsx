import { useEffect, useRef, useState } from "react";
import type {
  BookingReceipt,
  ChatResponse,
  Destination,
  FavoriteKind,
  HealthStatus,
  Itinerary,
  SearchResults,
  SessionState,
  StayOption,
  TripBrief,
} from "../shared/types";
import { ApiError, api } from "./api";
import { addDays, localTimezone } from "./format";
import { Board } from "./components/Board";
import { BookingDialog } from "./components/BookingDialog";
import { ChatPanel, type ChatMessage } from "./components/ChatPanel";

const PROMPTS = [
  "Four nights in Lisbon for two, food and design, under €200 a night",
  "Somewhere warm in March with good markets",
  "Train or flight to Ljubljana for 3 nights in May",
  "What would five nights in Kyoto cost for two?",
];

const LOADING_STEPS = [
  "Reading the trip brief",
  "Searching the demo inventory",
  "Pricing stays and transport",
  "Grounding the summary in tool output",
];

function initialBrief(): TripBrief {
  const start = addDays(new Date().toISOString().slice(0, 10), 21);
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

type Toast = { text: string; tone: "ok" | "error" } | null;

export function App() {
  const [booting, setBooting] = useState(true);
  const [bootError, setBootError] = useState<string | null>(null);
  const [retryKey, setRetryKey] = useState(0);
  const [session, setSession] = useState<SessionState | null>(null);
  const [brief, setBrief] = useState<TripBrief>(initialBrief);
  const [health, setHealth] = useState<HealthStatus | null>(null);
  const [showcase, setShowcase] = useState<Destination[]>([]);
  const [results, setResults] = useState<SearchResults | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [loadingStatus, setLoadingStatus] = useState(LOADING_STEPS[0]!);
  const [savingKey, setSavingKey] = useState<string | null>(null);
  const [bookingStay, setBookingStay] = useState<StayOption | null>(null);
  const [toast, setToast] = useState<Toast>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const messagesRef = useRef<ChatMessage[]>([]);

  messagesRef.current = messages;

  useEffect(() => {
    let cancelled = false;
    setBooting(true);
    setBootError(null);
    (async () => {
      try {
        const [healthResponse, sessionResponse, destinationResponse] = await Promise.all([
          api.health(),
          api.session(),
          api.destinations(),
        ]);
        if (cancelled) return;
        setHealth(healthResponse);
        setSession(sessionResponse);
        setBrief(sessionResponse.brief);
        setShowcase(destinationResponse.destinations);
      } catch (error) {
        if (!cancelled) setBootError(error instanceof ApiError ? error.message : "Could not open the travel desk.");
      } finally {
        if (!cancelled) setBooting(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [retryKey]);

  useEffect(() => {
    if (!toast) return;
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 5200);
    return () => {
      if (toastTimer.current) clearTimeout(toastTimer.current);
    };
  }, [toast]);

  const notify = (text: string, tone: "ok" | "error" = "ok") => setToast({ text, tone });

  const updateBrief = (next: TripBrief) => {
    setBrief(next);
    setSession((current) => (current ? { ...current, brief: next } : current));
  };

  const sendMessage = async (text: string) => {
    const message = text.trim();
    if (!message || sending) return;
    const userMessage: ChatMessage = { id: crypto.randomUUID(), role: "user", text: message };
    setMessages((current) => [...current, userMessage]);
    setSending(true);
    setLoadingStatus(LOADING_STEPS[0]!);

    let step = 0;
    const interval = setInterval(() => {
      step = (step + 1) % LOADING_STEPS.length;
      setLoadingStatus(LOADING_STEPS[step]!);
    }, 2200);

    const history = messagesRef.current
      .filter((item) => item.role === "user" || item.role === "assistant")
      .slice(-6)
      .map((item) => ({ role: item.role as "user" | "assistant", content: item.text }));

    try {
      const response: ChatResponse = await api.chat({ message, brief, history });
      setResults(response.results);
      setBrief(response.brief);
      setSession((current) => (current ? { ...current, brief: response.brief } : current));
      setMessages((current) => [
        ...current,
        {
          id: crypto.randomUUID(),
          role: "assistant",
          text: response.reply,
          aiMode: response.aiMode,
          model: response.model,
          trace: response.toolTrace,
          warnings: response.warnings,
        },
      ]);
    } catch (error) {
      const detail =
        error instanceof ApiError
          ? error.message
          : "The request failed before a plan was produced. Nothing was booked.";
      setMessages((current) => [
        ...current,
        {
          id: crypto.randomUUID(),
          role: "error",
          text: detail,
        },
      ]);
    } finally {
      clearInterval(interval);
      setSending(false);
    }
  };

  const saveFavorite = async (kind: FavoriteKind, refId: string, query: Record<string, string | number>) => {
    const key = `${kind}:${refId}`;
    setSavingKey(key);
    try {
      const response = await api.saveFavorite(kind, refId, query);
      setSession((current) => (current ? { ...current, saved: response.items } : current));
      notify("Saved to your shortlist");
    } catch (error) {
      notify(error instanceof ApiError ? error.message : "Could not save that option.", "error");
    } finally {
      setSavingKey(null);
    }
  };

  const removeFavorite = async (id: string) => {
    try {
      const response = await api.removeFavorite(id);
      setSession((current) => (current ? { ...current, saved: response.items } : current));
    } catch (error) {
      notify(error instanceof ApiError ? error.message : "Could not remove that option.", "error");
    }
  };

  const buildItinerary = async (destinationId: string, stayId?: string): Promise<Itinerary | null> => {
    try {
      const response = await api.itinerary({
        destinationId,
        checkIn: brief.startDate,
        checkOut: brief.endDate,
        travelers: brief.travelers,
        ...(stayId ? { stayId } : {}),
        ...(localTimezone() ? { originTimezone: localTimezone()! } : {}),
      });
      setSession((current) => (current ? { ...current, itineraries: response.items } : current));
      notify("Itinerary ready");
      return response.itinerary;
    } catch (error) {
      notify(error instanceof ApiError ? error.message : "Could not build an itinerary.", "error");
      return null;
    }
  };

  const onConfirmed = (receipt: BookingReceipt, bookings: SessionState["bookings"]) => {
    setSession((current) => (current ? { ...current, bookings } : current));
    setToast({ text: receipt.disclosure, tone: "ok" });
  };

  if (booting) {
    return (
      <div className="boot" role="status" aria-live="polite">
        <div className="boot__card">
          <span className="brand__mark" aria-hidden="true">
            M
          </span>
          <p className="eyebrow">Meridian</p>
          <h1>Opening the travel desk</h1>
          <div className="boot__lines" aria-hidden="true">
            <span />
            <span />
            <span />
          </div>
          <p className="muted">Checking Ollama, session and demo inventory…</p>
        </div>
      </div>
    );
  }

  if (bootError || !session) {
    return (
      <div className="boot">
        <div className="boot__card boot__card--error" role="alert">
          <p className="eyebrow">Connection</p>
          <h1>The desk is not reachable</h1>
          <p>{bootError ?? "The session could not be loaded."}</p>
          <p className="muted">Start the API with <code>bun run dev</code>, then retry.</p>
          <button type="button" className="button button--primary" onClick={() => setRetryKey((value) => value + 1)}>
            Try again
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="app">
      <a className="skip-link" href="#board-heading">
        Skip to trip board
      </a>

      <header className="site-head">
        <div className="brand">
          <span className="brand__mark" aria-hidden="true">
            M
          </span>
          <div>
            <p className="eyebrow">Travel desk</p>
            <h1>Meridian</h1>
          </div>
        </div>
        <p className="site-head__tagline">
          Discover, compare and plan with an AI concierge that can only use validated tools — and cannot book anything.
        </p>
        <div className="site-head__status">
          <span
            className={`badge ${health?.ollama.reachable ? "badge--ok" : "badge--warn"}`}
            title={health?.ollama.detail ?? "Checking Ollama"}
          >
            {health?.ollama.reachable ? `Ollama · ${health.ollama.model}` : "Heuristic fallback"}
          </span>
          <span className="badge badge--quiet" title={health?.provider.label}>
            {health?.provider.simulated ? "Demo inventory" : "Live provider"}
          </span>
        </div>
      </header>

      <main className="layout">
        <ChatPanel
          messages={messages}
          draft={draft}
          onDraftChange={setDraft}
          onSend={(text) => void sendMessage(text)}
          sending={sending}
          loadingStatus={loadingStatus}
          health={health}
          prompts={PROMPTS}
        />
        <Board
          session={session}
          results={results}
          brief={brief}
          showcase={showcase}
          onBriefChange={updateBrief}
          onSend={(text) => void sendMessage(text)}
          onSave={(kind, refId, query) => void saveFavorite(kind, refId, query)}
          onRemove={(id) => void removeFavorite(id)}
          savingKey={savingKey}
          onBuildItinerary={buildItinerary}
          onOpenBooking={setBookingStay}
        />
      </main>

      <footer className="site-foot">
        <p>
          Demo build. Properties, carriers, prices and availability are simulated. Booking previews create no
          reservation and collect no payment or passport data.
        </p>
        <p className="muted">
          {health?.provider.label ?? "Demo provider"} · AI:{" "}
          {health?.ollama.reachable ? `Ollama (${health.ollama.model})` : "local heuristic fallback"} ·{" "}
          {health?.ollama.reachable ? health.ollama.detail : "Start Ollama for full natural-language planning"}
        </p>
      </footer>

      {bookingStay && (
        <BookingDialog
          stay={bookingStay}
          brief={brief}
          onClose={() => setBookingStay(null)}
          onConfirmed={onConfirmed}
        />
      )}

      {toast && (
        <div className={`toast toast--${toast.tone}`} role="status" aria-live="polite">
          {toast.text}
        </div>
      )}
    </div>
  );
}

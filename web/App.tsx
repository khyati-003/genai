import { useEffect, useRef, useState, type FormEvent } from "react";
import { INTEREST_OPTIONS } from "../shared/types";
import type {
  BookingReceipt,
  ChatResponse,
  Destination,
  FavoriteKind,
  HealthStatus,
  Itinerary,
  SessionState,
  TripBrief,
} from "../shared/types";
import { ApiError, api } from "./api";
import { addDays, dateRange, localTimezone, money, nightsBetween, todayIso } from "./format";
import { ChatPanel, type ChatMessage } from "./components/ChatPanel";
import { Landing } from "./pages/Landing";
import { AuthPage } from "./pages/AuthPage";
import { TripResults } from "./pages/TripResults";
import { navigate, usePath } from "./router";

export const ORIGIN_CITIES = [
  "Delhi",
  "Mumbai",
  "Bengaluru",
  "Chennai",
  "Kolkata",
  "Hyderabad",
  "Ahmedabad",
  "Pune",
  "Jaipur",
  "Kochi",
  "Lucknow",
  "Chandigarh",
];

const PROMPTS = [
  "Compare a beach trip in Goa with a hill trip in Munnar",
  "What should I pack for Leh in June?",
  "Is three nights enough for Udaipur?",
];

const LOADING_STEPS = [
  "Reading your trip details",
  "Checking demo stays",
  "Pricing flights and trains",
  "Adding a cost estimate",
];

function initialBrief(): TripBrief {
  const start = addDays(todayIso(), 21);
  return {
    origin: "Delhi",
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
  const [destinations, setDestinations] = useState<Destination[]>([]);
  const [destinationQuery, setDestinationQuery] = useState("");
  const [planning, setPlanning] = useState(false);
  const [planError, setPlanError] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [loadingStatus, setLoadingStatus] = useState(LOADING_STEPS[0]!);
  const [savingKey, setSavingKey] = useState<string | null>(null);
  const [toast, setToast] = useState<Toast>(null);
  const path = usePath();
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const messagesRef = useRef<ChatMessage[]>([]);
  const destinationInput = useRef<HTMLInputElement>(null);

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
        // A new session has no origin; keep the form's sensible default.
        setBrief({ ...sessionResponse.brief, origin: sessionResponse.brief.origin || "Delhi" });
        setDestinations(destinationResponse.destinations);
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

  const findDestination = (text: string): Destination | undefined => {
    const value = text.trim().toLowerCase();
    if (!value) return undefined;
    return destinations.find(
      (item) => item.name.toLowerCase() === value || `${item.name}, ${item.state}`.toLowerCase() === value,
    );
  };

  const planTrip = async (chosen?: Destination) => {
    if (planning) return;
    const destination = chosen ?? findDestination(destinationQuery);
    if (!destination) {
      setPlanError("Choose a destination from the list.");
      destinationInput.current?.focus();
      return;
    }
    if (nightsBetween(brief.startDate, brief.endDate) <= 0) {
      setPlanError("Check-out must be after check-in.");
      return;
    }
    setPlanning(true);
    setPlanError(null);
    let step = 0;
    setLoadingStatus(LOADING_STEPS[0]!);
    const interval = setInterval(() => {
      step = (step + 1) % LOADING_STEPS.length;
      setLoadingStatus(LOADING_STEPS[step]!);
    }, 1400);
    try {
      const response = await api.plan({
        origin: brief.origin,
        destinationId: destination.id,
        startDate: brief.startDate,
        endDate: brief.endDate,
        travelers: brief.travelers,
        ...(brief.budgetPerNight ? { budgetPerNight: brief.budgetPerNight } : {}),
        ...(brief.interests.length > 0 ? { interests: brief.interests } : {}),
      });
      setBrief(response.brief);
      setSession((current) =>
        current
          ? {
              ...current,
              brief: response.brief,
              trips: [
                {
                  id: response.tripId,
                  destinationId: response.destination.id,
                  destinationName: response.destination.name,
                  state: response.destination.state,
                  origin: response.brief.origin,
                  startDate: response.brief.startDate,
                  endDate: response.brief.endDate,
                  nights: nightsBetween(response.brief.startDate, response.brief.endDate),
                  travelers: response.brief.travelers,
                  budgetPerNight: response.brief.budgetPerNight,
                  interests: response.brief.interests,
                  currency: response.destination.currency,
                  estimateTotal: response.estimate?.total ?? null,
                  createdAt: new Date().toISOString(),
                },
                ...current.trips,
              ],
            }
          : current,
      );
      navigate(`/app/trips/${response.tripId}`);
    } catch (error) {
      setPlanError(
        error instanceof ApiError
          ? error.message
          : "The plan could not be built. Check the dates and try again.",
      );
    } finally {
      clearInterval(interval);
      setPlanning(false);
    }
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
          : "The request failed before a reply was produced. Nothing was booked.";
      setMessages((current) => [...current, { id: crypto.randomUUID(), role: "error", text: detail }]);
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

  const afterAuth = async () => {
    const fresh = await api.session();
    setSession(fresh);
    setBrief({ ...fresh.brief, origin: fresh.brief.origin || "Delhi" });
    navigate("/app");
  };

  const logOut = async () => {
    try {
      await api.auth.logout();
    } catch {
      // The local session is refreshed below either way.
    }
    try {
      setSession(await api.session());
    } catch {
      setSession((current) => (current ? { ...current, auth: null, trips: [] } : current));
    }
    navigate("/");
  };

  const submitSearch = (event: FormEvent) => {
    event.preventDefault();
    void planTrip();
  };

  if (booting) {
    return (
      <div className="boot" role="status" aria-live="polite">
        <div className="boot__card">
          <span className="brand__mark" aria-hidden="true">
            M
          </span>
          <p className="eyebrow">Meridian</p>
          <h1>Opening the India travel desk</h1>
          <div className="boot__lines" aria-hidden="true">
            <span />
            <span />
            <span />
          </div>
          <p className="muted">Loading destinations and demo inventory…</p>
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
          <p className="muted">
            Start the server with <code>bun run dev</code>, then try again.
          </p>
          <button type="button" className="button button--primary" onClick={() => setRetryKey((value) => value + 1)}>
            Try again
          </button>
        </div>
      </div>
    );
  }

  if (path === "/" || path === "") {
    return (
      <Landing
        signedIn={Boolean(session.auth)}
        userName={session.auth?.name}
        health={health}
        onPlan={() => navigate(session.auth ? "/app" : "/login")}
        onLogin={() => navigate("/login")}
        onSignup={() => navigate("/signup")}
        onDashboard={() => navigate("/app")}
      />
    );
  }

  if (path === "/login" || path === "/signup") {
    return (
      <AuthPage
        mode={path === "/signup" ? "signup" : "login"}
        message={planError}
        onAuthenticated={afterAuth}
        onSwitch={() => navigate(path === "/signup" ? "/login" : "/signup")}
        onHome={() => navigate("/")}
      />
    );
  }

  if (!session.auth) {
    return (
      <AuthPage
        mode="login"
        message="Sign in to open the dashboard and plan a trip."
        onAuthenticated={afterAuth}
        onSwitch={() => navigate("/signup")}
        onHome={() => navigate("/")}
      />
    );
  }

  const tripMatch = path.match(/^\/app\/trips\/([a-f0-9-]{36})$/i);
  if (tripMatch) {
    return (
      <TripResults
        tripId={tripMatch[1]!}
        session={session}
        health={health}
        onBack={() => navigate("/app")}
        onSave={(kind, refId, query) => void saveFavorite(kind, refId, query)}
        onRemove={(id) => void removeFavorite(id)}
        savingKey={savingKey}
        onBuildItinerary={buildItinerary}
        onConfirmed={onConfirmed}
      />
    );
  }

  if (path !== "/app" && path !== "/app/") {
    return (
      <Landing
        signedIn
        userName={session.auth.name}
        health={health}
        onPlan={() => navigate("/app")}
        onLogin={() => navigate("/app")}
        onSignup={() => navigate("/app")}
        onDashboard={() => navigate("/app")}
      />
    );
  }

  const tripNights = nightsBetween(brief.startDate, brief.endDate);
  const aiReady = health?.llm.reachable ?? false;
  const aiLabel = aiReady
    ? `AI connected · ${health?.llm.model ?? ""}`.trim()
    : "AI not connected · demo planner";

  return (
    <div className="app">
      <header className="site-head">
        <div className="brand">
          <span className="brand__mark" aria-hidden="true">
            M
          </span>
          <div>
            <p className="eyebrow">India travel desk</p>
            <h1>Meridian</h1>
          </div>
        </div>
        <p className="site-head__tagline">
          Plan a trip across India in one place: choose a route and dates, then review stays, ticket options and an
          itinerary.
        </p>
        <div className="site-head__status">
          <span className="badge badge--warn">Demo data</span>
          <span
            className={`badge ${aiReady ? "badge--ok" : "badge--quiet"}`}
            title={health?.llm.detail ?? "Checking the model endpoint"}
          >
            {aiLabel}
          </span>
          <span className="site-head__user">{session.auth.name}</span>
          <button type="button" className="link-button" onClick={() => void logOut()}>
            Log out
          </button>
        </div>
      </header>

      <main>
        <section className="planner" aria-labelledby="planner-heading">
          <div className="planner__intro">
            <p className="eyebrow">Start here</p>
            <h2 id="planner-heading">Where do you want to go?</h2>
            <p className="planner__lead">
              Enter your route, dates, travellers and budget. Your results open on their own page, with stays, ticket
              options and a cost estimate.
            </p>
          </div>

          <form className="search-form" onSubmit={submitSearch} noValidate>
            <div className="search-form__grid">
              <div className="field">
                <label htmlFor="from-city">Starting from</label>
                <select
                  id="from-city"
                  value={brief.origin}
                  onChange={(event) => updateBrief({ ...brief, origin: event.target.value })}
                >
                  {ORIGIN_CITIES.map((city) => (
                    <option key={city} value={city}>
                      {city}
                    </option>
                  ))}
                </select>
              </div>

              <div className="field field--wide">
                <label htmlFor="to-city">Going to</label>
                <input
                  id="to-city"
                  ref={destinationInput}
                  type="text"
                  list="destination-options"
                  value={destinationQuery}
                  onChange={(event) => setDestinationQuery(event.target.value)}
                  placeholder="Search a city or state"
                  autoComplete="off"
                  aria-describedby="to-city-help"
                />
                <datalist id="destination-options">
                  {destinations.map((destination) => (
                    <option key={destination.id} value={`${destination.name}, ${destination.state}`}>
                      {destination.state}
                    </option>
                  ))}
                </datalist>
                <span id="to-city-help" className="field__help">
                  Type to search {destinations.length} places.
                </span>
              </div>

              <div className="field">
                <label htmlFor="start-date">Check-in</label>
                <input
                  id="start-date"
                  type="date"
                  value={brief.startDate}
                  min={todayIso()}
                  onChange={(event) => {
                    const startDate = event.target.value;
                    if (!startDate) return;
                    updateBrief({
                      ...brief,
                      startDate,
                      endDate:
                        nightsBetween(startDate, brief.endDate) > 0
                          ? brief.endDate
                          : addDays(startDate, Math.max(tripNights, 1)),
                    });
                  }}
                />
              </div>

              <div className="field">
                <label htmlFor="end-date">Check-out</label>
                <input
                  id="end-date"
                  type="date"
                  value={brief.endDate}
                  min={addDays(brief.startDate, 1)}
                  onChange={(event) => {
                    const endDate = event.target.value;
                    if (endDate && nightsBetween(brief.startDate, endDate) > 0) {
                      updateBrief({ ...brief, endDate });
                    }
                  }}
                />
              </div>

              <div className="field">
                <label htmlFor="travelers">Travellers</label>
                <select
                  id="travelers"
                  value={brief.travelers}
                  onChange={(event) => updateBrief({ ...brief, travelers: Number(event.target.value) })}
                >
                  {[1, 2, 3, 4, 5, 6].map((count) => (
                    <option key={count} value={count}>
                      {count} {count === 1 ? "traveller" : "travellers"}
                    </option>
                  ))}
                </select>
              </div>

              <div className="field">
                <label htmlFor="budget">Budget per night (optional)</label>
                <input
                  id="budget"
                  type="number"
                  min={500}
                  step={500}
                  placeholder="Any"
                  inputMode="numeric"
                  value={brief.budgetPerNight ?? ""}
                  onChange={(event) => {
                    const value = event.target.value;
                    updateBrief({ ...brief, budgetPerNight: value ? Math.max(500, Number(value)) : null });
                  }}
                />
              </div>

              <fieldset className="field field--full preferences">
                <legend>What do you enjoy? (optional)</legend>
                <div className="preference-chips">
                  {INTEREST_OPTIONS.map((interest) => {
                    const active = brief.interests.includes(interest);
                    return (
                      <button
                        key={interest}
                        type="button"
                        className={`chip chip--small${active ? " chip--active" : ""}`}
                        aria-pressed={active}
                        onClick={() => {
                          const interests = active
                            ? brief.interests.filter((item) => item !== interest)
                            : [...brief.interests, interest].slice(0, 6);
                          updateBrief({ ...brief, interests });
                        }}
                      >
                        {interest}
                      </button>
                    );
                  })}
                </div>
                <span className="field__help">
                  Used to show matching demo highlights. Prices do not change.
                </span>
              </fieldset>
            </div>

            {planError && (
              <p className="notice notice--error" role="alert">
                {planError}
              </p>
            )}

            <div className="search-form__foot">
              <p className="fineprint">
                {tripNights > 0
                  ? `${tripNights} night${tripNights === 1 ? "" : "s"} · all prices in ₹ (INR) · demo inventory`
                  : "Choose a check-out date after check-in."}
              </p>
              <button type="submit" className="button button--primary button--large" disabled={planning}>
                {planning ? "Planning…" : "Plan my trip"}
              </button>
            </div>
          </form>
        </section>

        <div className="dashboard-status" aria-live="polite" aria-busy={planning}>
          {planning && <PlanLoading status={loadingStatus} />}
        </div>

        <section className="dashboard-panel" aria-labelledby="trips-heading">
          <div className="section-head">
            <h3 id="trips-heading">Your trips</h3>
            <span className="section-head__rule" aria-hidden="true" />
            <span className="muted">{session.trips.length} saved in this session</span>
          </div>
          {session.trips.length === 0 ? (
            <div className="empty">
              <p className="eyebrow">No trips yet</p>
              <h4>Plan your first trip</h4>
              <p>Fill the form above. A planned trip is kept here until the server restarts.</p>
            </div>
          ) : (
            <ul className="trip-list">
              {session.trips.map((trip) => (
                <li key={trip.id}>
                  <button
                    type="button"
                    className="trip-list__item"
                    onClick={() => navigate(`/app/trips/${trip.id}`)}
                  >
                    <span className="trip-list__main">
                      <strong>{trip.destinationName}</strong>
                      <span className="muted">
                        {trip.state} · {dateRange(trip.startDate, trip.endDate)} · {trip.travelers} traveller
                        {trip.travelers === 1 ? "" : "s"}
                      </span>
                    </span>
                    <span className="trip-list__side">
                      {trip.estimateTotal ? <strong>{money(trip.currency, trip.estimateTotal)}</strong> : null}
                      <span className="link-button">Open results →</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="dashboard-panel ticket-panel" aria-labelledby="tickets-heading">
          <div>
            <p className="eyebrow">Ticket options</p>
            <h3 id="tickets-heading">Flights and trains, in one place</h3>
            <p>
              Open a planned trip to review sample flight and train options with times and ₹ fares. These are demo
              estimates, not live seats. Meridian cannot issue a ticket.
            </p>
          </div>
          <button
            type="button"
            className="button button--quiet"
            disabled={session.trips.length === 0}
            onClick={() => {
              const latest = session.trips[0];
              if (latest) navigate(`/app/trips/${latest.id}`);
            }}
          >
            {session.trips.length > 0 ? "Review ticket options" : "Plan a trip first"}
          </button>
        </section>

        <section className="start-panel" aria-labelledby="popular-heading">
          <div className="section-head">
            <h3 id="popular-heading">Popular places in the demo catalogue</h3>
            <span className="section-head__rule" aria-hidden="true" />
            <span className="muted">{destinations.length} places</span>
          </div>
          <div className="tiles">
            {destinations.slice(0, 8).map((destination) => (
              <button
                key={destination.id}
                type="button"
                className="tile"
                onClick={() => {
                  setDestinationQuery(`${destination.name}, ${destination.state}`);
                  void planTrip(destination);
                }}
              >
                <span className="tile__name">{destination.name}</span>
                <span className="tile__place">{destination.state}</span>
                <span className="tile__tagline">{destination.tagline}</span>
                <span className="tile__price">from ₹{destination.fromNightly.toLocaleString("en-IN")} / night</span>
              </button>
            ))}
          </div>
          <p className="fineprint">
            Prices and availability are sample data. Choose a place to plan it straight away, or fill the form yourself.
          </p>
        </section>

        <section id="assistant-panel" className="assistant" aria-labelledby="assistant-heading">
          <details id="assistant-details" className="assistant__details">
            <summary>
              <span>
                <strong id="assistant-heading">Need help? Ask the AI planner</strong>
                <span className="assistant__hint">Optional. Answers use the same demo inventory and the same tools.</span>
              </span>
            </summary>
            {!aiReady && (
              <p className="notice notice--info" role="status">
                No AI model is connected to this deployment. Questions are answered by a labelled rule-based planner
                using the same demo inventory. The trip form works without AI.
              </p>
            )}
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
          </details>
        </section>
      </main>

      <footer className="site-foot">
        <p>
          Demo build. Places are real; stays, carriers, prices and availability are simulated. No payment is taken and
          no reservation is made.
        </p>
        <p className="muted">
          Prices in ₹ (INR) · times in IST · {health?.provider.label ?? "Demo inventory"} ·{" "}
          {aiReady ? `AI: ${health?.llm.model}` : "AI: not connected"}
        </p>
      </footer>

      {toast && (
        <div className={`toast toast--${toast.tone}`} role="status" aria-live="polite">
          {toast.text}
        </div>
      )}
    </div>
  );
}

function PlanLoading({ status }: { status: string }) {
  return (
    <div className="plan-loading" role="status" aria-live="polite">
      <p className="eyebrow">Building your plan</p>
      <p className="plan-loading__status">{status}…</p>
      <div className="plan-loading__lines" aria-hidden="true">
        <span />
        <span />
        <span />
      </div>
    </div>
  );
}

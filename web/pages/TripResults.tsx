import { useEffect, useState } from "react";
import type {
  BookingReceipt,
  FavoriteKind,
  HealthStatus,
  Itinerary,
  PlanResponse,
  SessionState,
  StayOption,
} from "../../shared/types";
import { ApiError, api } from "../api";
import { dateRange, money, nightsBetween } from "../format";
import { Board } from "../components/Board";
import { BookingDialog } from "../components/BookingDialog";

interface TripResultsProps {
  tripId: string;
  session: SessionState;
  health: HealthStatus | null;
  onBack: () => void;
  onSave: (kind: FavoriteKind, refId: string, query: Record<string, string | number>) => void;
  onRemove: (id: string) => void;
  savingKey: string | null;
  onBuildItinerary: (destinationId: string, stayId?: string) => Promise<Itinerary | null>;
  onConfirmed: (receipt: BookingReceipt, bookings: SessionState["bookings"]) => void;
}

export function TripResults({
  tripId,
  session,
  health,
  onBack,
  onSave,
  onRemove,
  savingKey,
  onBuildItinerary,
  onConfirmed,
}: TripResultsProps) {
  const [plan, setPlan] = useState<PlanResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [bookingStay, setBookingStay] = useState<StayOption | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    api
      .trip(tripId)
      .then((response) => {
        if (!cancelled) setPlan(response);
      })
      .catch((caught: unknown) => {
        if (cancelled) return;
        setError(
          caught instanceof ApiError
            ? caught.message
            : "The trip results could not be loaded. Go back and plan the trip again.",
        );
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [tripId]);

  const nights = plan ? nightsBetween(plan.brief.startDate, plan.brief.endDate) : 0;

  return (
    <div className="app results-app">
      <header className="site-head site-head--compact">
        <button type="button" className="brand brand--link" onClick={onBack}>
          <span className="brand__mark" aria-hidden="true">
            M
          </span>
          <div>
            <p className="eyebrow">India travel desk</p>
            <h1>Meridian</h1>
          </div>
        </button>
        <button type="button" className="button button--quiet" onClick={onBack}>
          ← Back to dashboard
        </button>
      </header>

      <main className="results-page">
        {loading && (
          <div className="plan-loading" role="status" aria-live="polite">
            <p className="eyebrow">Loading your trip</p>
            <p className="plan-loading__status">Pricing demo stays and ticket options…</p>
            <div className="plan-loading__lines" aria-hidden="true">
              <span />
              <span />
              <span />
            </div>
          </div>
        )}

        {!loading && error && (
          <section className="empty empty--page" role="alert">
            <p className="eyebrow">Trip results</p>
            <h2>We could not open this trip</h2>
            <p>{error}</p>
            <button type="button" className="button button--primary" onClick={onBack}>
              Back to the planner
            </button>
          </section>
        )}

        {!loading && plan && (
          <>
            <section className="result-summary" aria-labelledby="results-heading">
              <div>
                <p className="eyebrow">Trip results · demo inventory</p>
                <h2 id="results-heading">{plan.destination.name}</h2>
                <p className="result-summary__meta">
                  {plan.destination.state}, India · {dateRange(plan.brief.startDate, plan.brief.endDate)} ·{" "}
                  {plan.brief.travelers} traveller{plan.brief.travelers === 1 ? "" : "s"}
                </p>
              </div>
              <div className="result-summary__actions">
                <span className="badge badge--warn">Sample results</span>
                <button type="button" className="button button--quiet" onClick={onBack}>
                  Edit trip details
                </button>
              </div>
            </section>

            <section className="your-details" aria-labelledby="details-heading">
              <div className="section-head">
                <h3 id="details-heading">Your trip details</h3>
                <span className="section-head__rule" aria-hidden="true" />
                <span className="muted">from your form</span>
              </div>
              <dl className="detail-grid">
                <div>
                  <dt>Starting from</dt>
                  <dd>{plan.brief.origin || "Not set"}</dd>
                </div>
                <div>
                  <dt>Going to</dt>
                  <dd>
                    {plan.destination.name}, {plan.destination.state}
                  </dd>
                </div>
                <div>
                  <dt>Dates</dt>
                  <dd>
                    {dateRange(plan.brief.startDate, plan.brief.endDate)} · {nights} night{nights === 1 ? "" : "s"}
                  </dd>
                </div>
                <div>
                  <dt>Travellers</dt>
                  <dd>{plan.brief.travelers}</dd>
                </div>
                <div>
                  <dt>Budget per night</dt>
                  <dd>{plan.brief.budgetPerNight ? money("INR", plan.brief.budgetPerNight) : "No limit set"}</dd>
                </div>
                <div>
                  <dt>Preferences</dt>
                  <dd>{plan.brief.interests.length > 0 ? plan.brief.interests.join(", ") : "None chosen"}</dd>
                </div>
              </dl>
            </section>

            <p className="result-disclaimer">
              <span className="badge badge--warn">Demo data</span> Your details above are exactly what you submitted.
              Everything below is a sample recommendation from the local demo catalogue, not live availability.
            </p>

            <Board
              plan={plan}
              session={session}
              onSave={onSave}
              onRemove={onRemove}
              savingKey={savingKey}
              onBuildItinerary={onBuildItinerary}
              onOpenBooking={setBookingStay}
              onEditTrip={onBack}
            />

            <section className="next-steps" aria-labelledby="next-heading">
              <div>
                <p className="eyebrow">Next step</p>
                <h3 id="next-heading">Change something, or save an option</h3>
                <p>
                  Edit the trip details to search again, or save a stay and ticket option to compare them. A booking
                  preview never creates a reservation in this demo.
                </p>
              </div>
              <div className="next-steps__actions">
                <button type="button" className="button button--primary" onClick={onBack}>
                  Edit trip details
                </button>
                <a className="button button--quiet" href="#transport-heading">
                  Review ticket options
                </a>
              </div>
            </section>

            <p className="fineprint">
              Model status:{" "}
              {health?.llm.reachable ? `${health.llm.model} is connected` : "no model connected, rule-based planner only"}.
              Results come from the demo inventory.
            </p>
          </>
        )}
      </main>

      {bookingStay && plan && (
        <BookingDialog
          stay={bookingStay}
          brief={plan.brief}
          onClose={() => setBookingStay(null)}
          onConfirmed={onConfirmed}
        />
      )}
    </div>
  );
}

import { useState } from "react";
import type { FavoriteKind, Itinerary, PlanResponse, SavedItem, SessionState, StayOption } from "../../shared/types";
import { dateLabel, dateRange, money, nightsBetween, nightsLabel } from "../format";
import { EstimateCard, StayCard, TransportCard } from "./Cards";

interface BoardProps {
  plan: PlanResponse;
  session: SessionState;
  onSave: (kind: FavoriteKind, refId: string, query: Record<string, string | number>) => void;
  onRemove: (id: string) => void;
  savingKey: string | null;
  onBuildItinerary: (destinationId: string, stayId?: string) => Promise<Itinerary | null>;
  onOpenBooking: (stay: StayOption) => void;
  onAsk?: (text: string) => void;
  onEditTrip: () => void;
}

export function Board({
  plan,
  session,
  onSave,
  onRemove,
  savingKey,
  onBuildItinerary,
  onOpenBooking,
  onAsk,
  onEditTrip,
}: BoardProps) {
  const [stayId, setStayId] = useState("");
  const [building, setBuilding] = useState(false);
  const [buildError, setBuildError] = useState<string | null>(null);
  const [selectedItineraryId, setSelectedItineraryId] = useState<string | null>(null);

  const { destination, stays, transport, estimate, brief } = plan;
  const nights = nightsBetween(brief.startDate, brief.endDate);
  const savedIds = new Set(session.saved.map((item) => `${item.kind}:${item.refId}`));
  const itineraries = session.itineraries.filter((item) => item.destinationId === destination.id);
  const selectedItinerary =
    itineraries.find((item) => item.id === selectedItineraryId) ?? itineraries[0] ?? null;

  const saveAction = (kind: FavoriteKind, refId: string, query: Record<string, string | number>) => ({
    saved: savedIds.has(`${kind}:${refId}`),
    saving: savingKey === `${kind}:${refId}`,
    onSave: () => onSave(kind, refId, query),
  });

  const build = async (chosenStayId?: string) => {
    setBuilding(true);
    setBuildError(null);
    const itinerary = await onBuildItinerary(destination.id, chosenStayId || stayId || undefined);
    setBuilding(false);
    if (itinerary) setSelectedItineraryId(itinerary.id);
    else setBuildError("Could not build the itinerary. Check the dates and try again.");
  };

  return (
    <div className="board">
      <header className="trip-head">
        <div>
          <p className="eyebrow">
            {destination.state} · India
          </p>
          <h2>{destination.name}</h2>
          <p className="trip-head__meta">
            {dateRange(brief.startDate, brief.endDate)} · {nightsLabel(nights, brief.travelers)}
            {brief.origin ? ` · from ${brief.origin}` : ""}
          </p>
        </div>
        <div className="trip-head__actions">
          <span className="badge badge--warn">Demo prices</span>
          <button type="button" className="button button--quiet" onClick={onEditTrip}>
            Edit trip
          </button>
        </div>
      </header>

      <p className="trip-head__intro">
        {destination.tagline}. {destination.description}
      </p>

      <ul className="trip-facts" aria-label="Place facts">
        <li>
          <span className="muted">Best months</span> {destination.bestMonths.join(", ")}
        </li>
        <li>
          <span className="muted">Weather</span> {destination.climateNote}
        </li>
        <li>
          <span className="muted">Time</span> {destination.timezoneLabel}
        </li>
      </ul>

      {brief.interests.length > 0 &&
        (() => {
          const matched = destination.highlights
            .filter((highlight) => brief.interests.includes(highlight.category))
            .slice(0, 3);
          return (
            <div className="trip-preferences">
              <p className="fineprint">
                You chose <strong>{brief.interests.join(", ")}</strong>.
              </p>
              {matched.length > 0 ? (
                <div className="tags" aria-label="Matching demo highlights">
                  {matched.map((highlight) => (
                    <span key={highlight.title} className="tag">
                      {highlight.title}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="fineprint">
                  No demo highlight is tagged with those preferences yet. Your prices are unchanged.
                </p>
              )}
            </div>
          );
        })()}

      {estimate && <EstimateCard estimate={estimate} />}

      {stays.length === 0 ? (
        <div className="empty">
          <p className="eyebrow">Stays</p>
          <h3>No stays match these filters</h3>
          <p>
            Try a higher nightly budget, fewer travellers, or different dates. This catalogue is small by design.
          </p>
        </div>
      ) : (
        <section aria-labelledby="stays-heading">
          <div className="section-head">
            <h3 id="stays-heading">Where to stay</h3>
            <span className="section-head__rule" aria-hidden="true" />
            <span className="muted">
              {stays.length} option{stays.length === 1 ? "" : "s"}
            </span>
          </div>
          <div className="cards">
            {stays.map((stay) => (
              <StayCard
                key={stay.id}
                stay={stay}
                travelers={brief.travelers}
                action={saveAction("stay", stay.id, {
                  checkIn: stay.checkIn,
                  checkOut: stay.checkOut,
                  travelers: brief.travelers,
                })}
                onBook={() => onOpenBooking(stay)}
                onPlan={() => {
                  setStayId(stay.id);
                  void build(stay.id);
                }}
              />
            ))}
          </div>
        </section>
      )}

      {transport.length > 0 && (
        <section aria-labelledby="transport-heading">
          <div className="section-head">
            <h3 id="transport-heading">Ticket options</h3>
            <span className="section-head__rule" aria-hidden="true" />
            <span className="muted">demo fares · not bookable</span>
          </div>
          <p className="fineprint">
            Sample flight and train options for your dates. These are not real seats or live prices, and Meridian cannot
            issue a ticket.
          </p>
          <div className="cards cards--two">
            {transport.map((option) => (
              <TransportCard
                key={option.id}
                option={option}
                action={saveAction("transport", option.id, {
                  destinationId: option.destinationId,
                  date: option.date,
                  travelers: option.travelers,
                  origin: option.originLabel,
                })}
              />
            ))}
          </div>
        </section>
      )}

      <section aria-labelledby="itinerary-heading" className="itinerary">
        <div className="section-head">
          <h3 id="itinerary-heading">Day-by-day itinerary</h3>
          <span className="section-head__rule" aria-hidden="true" />
          {onAsk && (
            <button
              type="button"
              className="link-button"
              onClick={() => onAsk(`Tell me more about ${destination.name}.`)}
            >
              Ask a question
            </button>
          )}
        </div>

        <form
          className="itinerary__form"
          onSubmit={(event) => {
            event.preventDefault();
            void build();
          }}
        >
          <div className="field">
            <label htmlFor="itinerary-stay">Add a stay (optional)</label>
            <select id="itinerary-stay" value={stayId} onChange={(event) => setStayId(event.target.value)}>
              <option value="">No stay selected</option>
              {stays.map((stay) => (
                <option key={stay.id} value={stay.id}>
                  {stay.name} · {money(stay.currency, stay.nightlyRate)}/night
                </option>
              ))}
            </select>
          </div>
          <button type="submit" className="button button--primary" disabled={building}>
            {building ? "Building…" : selectedItinerary ? "Rebuild itinerary" : "Build itinerary"}
          </button>
        </form>

        {buildError && (
          <p className="notice notice--error" role="alert">
            {buildError}
          </p>
        )}

        {!selectedItinerary && !building && (
          <p className="fineprint">
            A simple plan for {nightsLabel(nights, brief.travelers)}, with local times and practical notes.
          </p>
        )}

        {selectedItinerary && (
          <article className="itinerary__doc" aria-labelledby="itinerary-title">
            <header className="itinerary__head">
              <div>
                <p className="eyebrow">Itinerary · {selectedItinerary.timezoneLabel}</p>
                <h3 id="itinerary-title">{selectedItinerary.destinationName}</h3>
                <p className="muted">
                  {dateRange(selectedItinerary.checkIn, selectedItinerary.checkOut)} ·{" "}
                  {nightsLabel(selectedItinerary.nights, selectedItinerary.travelers)}
                </p>
              </div>
              <div className="itinerary__clocks">
                <span className="badge badge--quiet">IST</span>
              </div>
            </header>

            {selectedItinerary.stay && (
              <p className="itinerary__stay">
                Staying at <strong>{selectedItinerary.stay.name}</strong>, {selectedItinerary.stay.neighborhood} ·{" "}
                {money(selectedItinerary.currency, selectedItinerary.stay.nightlyRate)}/night
                {selectedItinerary.estimatedStayTotal
                  ? ` · ${money(selectedItinerary.currency, selectedItinerary.estimatedStayTotal)} estimated total`
                  : ""}
              </p>
            )}

            <ol className="days">
              {selectedItinerary.days.map((day) => (
                <li key={day.date} className="day">
                  <div className="day__date">
                    <span className="day__weekday">{day.weekday}</span>
                    <strong>{dateLabel(day.date, selectedItinerary.timezone)}</strong>
                    <span className="muted">{day.localOffset}</span>
                  </div>
                  <div className="day__body">
                    {day.items.map((item) => (
                      <div key={`${day.date}-${item.slot}`} className="day__slot">
                        <span className="day__label">{item.slot}</span>
                        <div>
                          <h4>{item.title}</h4>
                          <p>{item.detail}</p>
                        </div>
                      </div>
                    ))}
                    {day.note && <p className="day__note">{day.note}</p>}
                  </div>
                </li>
              ))}
            </ol>

            <div className="itinerary__notes">
              <h4>Good to know</h4>
              <ul>
                {selectedItinerary.notes.map((note) => (
                  <li key={note}>{note}</li>
                ))}
              </ul>
            </div>
          </article>
        )}

        {itineraries.length > 1 && (
          <div className="itinerary__history">
            <p className="eyebrow">Saved plans</p>
            <ul>
              {itineraries.map((itinerary) => (
                <li key={itinerary.id}>
                  <button
                    type="button"
                    className={`chip chip--small ${selectedItinerary?.id === itinerary.id ? "chip--active" : ""}`}
                    onClick={() => setSelectedItineraryId(itinerary.id)}
                  >
                    {dateLabel(itinerary.checkIn)} · {itinerary.nights} nights
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      {session.saved.length > 0 && (
        <section aria-labelledby="saved-heading" className="saved">
          <div className="section-head">
            <h3 id="saved-heading">Saved options</h3>
            <span className="section-head__rule" aria-hidden="true" />
            <span className="muted">{session.saved.length}</span>
          </div>
          <ul className="saved__list">
            {session.saved.map((item) => (
              <li key={item.id} className="saved__item">
                <div className="saved__main">
                  <p className="eyebrow">
                    {item.kind === "stay" ? "Stay" : item.kind === "transport" ? "Transport" : "Place"}
                  </p>
                  <h4>{item.title}</h4>
                  <p className="muted">{item.subtitle}</p>
                </div>
                <div className="saved__side">
                  <strong>{item.priceLabel}</strong>
                  <button type="button" className="link-button" onClick={() => onRemove(item.id)}>
                    Remove
                  </button>
                </div>
              </li>
            ))}
          </ul>
          <CompareDetails items={session.saved} />
        </section>
      )}
    </div>
  );
}

function CompareDetails({ items }: { items: SavedItem[] }) {
  if (items.length < 2) {
    return <p className="fineprint">Save two or more options to compare them side by side.</p>;
  }
  const chosen = items.slice(0, 3);
  const keys = [...new Set(chosen.flatMap((item) => Object.keys(item.meta)))];
  return (
    <details className="compare__details">
      <summary>Compare the first {chosen.length} saved options</summary>
      <div className="compare__scroll">
        <table>
          <caption className="sr-only">Comparison of saved travel options</caption>
          <thead>
            <tr>
              <th scope="col">Field</th>
              {chosen.map((item) => (
                <th key={item.id} scope="col">
                  {item.title}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            <tr>
              <th scope="row">Price shown</th>
              {chosen.map((item) => (
                <td key={item.id} className="compare__price">
                  {item.priceLabel}
                </td>
              ))}
            </tr>
            {keys.map((key) => (
              <tr key={key}>
                <th scope="row">{key}</th>
                {chosen.map((item) => (
                  <td key={item.id}>{item.meta[key] !== undefined ? String(item.meta[key]) : "—"}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}

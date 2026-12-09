import type { Destination, StayOption, TransportOption } from "../../shared/types";
import { dateLabel, durationLabel, money, nightsLabel } from "../format";

interface SaveAction {
  saved: boolean;
  saving: boolean;
  onSave: () => void;
}

function monogram(name: string): string {
  return name
    .replace(/[^A-Za-z]/g, "")
    .slice(0, 2)
    .toUpperCase();
}

export function DestinationCard({
  destination,
  action,
  onAsk,
  onPlan,
  travelers,
}: {
  destination: Destination;
  action: SaveAction;
  onAsk: () => void;
  onPlan: () => void;
  travelers: number;
}) {
  return (
    <article className="card card--destination" aria-labelledby={`dest-${destination.id}`}>
      <div className="card__top">
        <span className={`monogram monogram--${destination.region.split(" ")[0]?.toLowerCase() ?? "world"}`} aria-hidden="true">
          {monogram(destination.name)}
        </span>
        <div className="card__title">
          <p className="eyebrow">
            {destination.region} · {destination.bestMonths.slice(0, 3).join(" / ")}
          </p>
          <h3 id={`dest-${destination.id}`}>
            {destination.name} <span className="muted">· {destination.country}</span>
          </h3>
          <p className="card__tagline">{destination.tagline}</p>
        </div>
        <div className="card__price">
          <span className="muted">stays from</span>
          <strong>{money(destination.currency, destination.fromNightly)}</strong>
          <span className="muted">/ night</span>
        </div>
      </div>

      <p className="card__body">{destination.description}</p>

      <div className="tags" aria-label="Tags">
        {destination.tags.slice(0, 5).map((tag) => (
          <span key={tag} className="tag">
            {tag}
          </span>
        ))}
      </div>

      <ul className="highlights">
        {destination.highlights.slice(0, 3).map((highlight) => (
          <li key={highlight.title}>
            <span className="highlights__cat">{highlight.category}</span>
            <span className="highlights__title">{highlight.title}</span>
            <span className="highlights__blurb">{highlight.blurb}</span>
          </li>
        ))}
      </ul>

      <div className="card__facts">
        <span>Timezone {destination.timezone}</span>
        <span>{destination.climateNote}</span>
      </div>

      <div className="card__actions">
        <button type="button" className="button button--ghost" onClick={onAsk}>
          Ask about {destination.name}
        </button>
        <button type="button" className="button button--ghost" onClick={onPlan}>
          Plan {travelers === 1 ? "a solo trip" : `for ${travelers}`}
        </button>
        <button
          type="button"
          className={`button ${action.saved ? "button--saved" : "button--quiet"}`}
          onClick={action.onSave}
          disabled={action.saving || action.saved}
          aria-pressed={action.saved}
        >
          {action.saved ? "Saved" : action.saving ? "Saving…" : "Save"}
        </button>
      </div>
    </article>
  );
}

export function StayCard({
  stay,
  travelers,
  action,
  onBook,
  onPlan,
}: {
  stay: StayOption;
  travelers: number;
  action: SaveAction;
  onBook: () => void;
  onPlan: () => void;
}) {
  return (
    <article className="card card--stay" aria-labelledby={`stay-${stay.id}`}>
      <div className="card__top">
        <div className="card__title">
          <p className="eyebrow">
            {stay.style} · {stay.neighborhood}
          </p>
          <h3 id={`stay-${stay.id}`}>{stay.name}</h3>
          <p className="card__tagline">
            <span aria-hidden="true">★</span> {stay.rating.toFixed(1)} <span className="muted">({stay.reviewCount} demo reviews)</span>
          </p>
        </div>
        <div className="card__price">
          <strong>{money(stay.currency, stay.nightlyRate)}</strong>
          <span className="muted">/ night</span>
        </div>
      </div>

      <ul className="perks">
        {stay.perks.map((perk) => (
          <li key={perk}>{perk}</li>
        ))}
      </ul>

      <div className="card__facts">
        <span>{nightsLabel(stay.nights, travelers)}</span>
        <span>Sleeps {stay.maxGuests}</span>
        <span>{stay.cancellation}</span>
      </div>

      <div className="card__actions">
        <button type="button" className="button button--primary" onClick={onBook}>
          Review booking
        </button>
        <button type="button" className="button button--ghost" onClick={onPlan}>
          Use in itinerary
        </button>
        <button
          type="button"
          className={`button ${action.saved ? "button--saved" : "button--quiet"}`}
          onClick={action.onSave}
          disabled={action.saving || action.saved}
          aria-pressed={action.saved}
        >
          {action.saved ? "Saved" : action.saving ? "Saving…" : "Save"}
        </button>
      </div>
    </article>
  );
}

export function TransportCard({
  option,
  action,
}: {
  option: TransportOption;
  action: SaveAction;
}) {
  return (
    <article className="card card--transport" aria-labelledby={`tr-${option.id}`}>
      <div className="card__top">
        <span className="mode-badge" aria-hidden="true">
          {option.mode === "flight" ? "FLY" : "RAIL"}
        </span>
        <div className="card__title">
          <p className="eyebrow">
            {option.mode} · {dateLabel(option.date)}
          </p>
          <h3 id={`tr-${option.id}`}>{option.carrier}</h3>
          <p className="card__tagline">{option.service}</p>
        </div>
        <div className="card__price">
          <strong>{money(option.currency, option.total)}</strong>
          <span className="muted">total</span>
        </div>
      </div>

      <div className="route">
        <div>
          <strong>{option.departLocal}</strong>
          <span>{option.originLabel}</span>
        </div>
        <div className="route__line" aria-hidden="true">
          <span />
          <em>{durationLabel(option.durationMinutes)}</em>
          <span />
        </div>
        <div>
          <strong>{option.arriveLocal}</strong>
          <span>{option.destinationLabel}</span>
        </div>
      </div>

      <div className="card__facts">
        <span>{option.stops === 0 ? "Direct" : `${option.stops} stop${option.stops === 1 ? "" : "s"}`}</span>
        <span>{option.travelers} traveller{option.travelers === 1 ? "" : "s"}</span>
        <span>≈ {option.carbonKg} kg CO2e</span>
      </div>
      <p className="fineprint">{option.note}</p>

      <div className="card__actions">
        <button
          type="button"
          className={`button ${action.saved ? "button--saved" : "button--quiet"}`}
          onClick={action.onSave}
          disabled={action.saving || action.saved}
          aria-pressed={action.saved}
        >
          {action.saved ? "Saved" : action.saving ? "Saving…" : "Save to compare"}
        </button>
      </div>
    </article>
  );
}

export function EstimateCard({ estimate }: { estimate: import("../../shared/types").TripEstimate }) {
  return (
    <article className="estimate" aria-label={`Cost estimate for ${estimate.destinationName}`}>
      <div className="estimate__head">
        <div>
          <p className="eyebrow">Planning estimate</p>
          <h3>
            {estimate.destinationName} · {nightsLabel(estimate.nights, estimate.travelers)}
          </h3>
        </div>
        <strong>{money(estimate.currency, estimate.total)}</strong>
      </div>
      <dl className="estimate__grid">
        <div>
          <dt>Stay{estimate.stay ? ` · ${estimate.stay.name}` : ""}</dt>
          <dd>{money(estimate.currency, estimate.stayTotal)}</dd>
        </div>
        <div>
          <dt>Transport{estimate.transport ? ` · ${estimate.transport.carrier}` : ""}</dt>
          <dd>{money(estimate.currency, estimate.transportTotal)}</dd>
        </div>
        <div>
          <dt>Daily essentials ({money(estimate.currency, estimate.dailyAllowance)} × {estimate.nights})</dt>
          <dd>{money(estimate.currency, estimate.essentialsTotal)}</dd>
        </div>
      </dl>
      <p className="fineprint">{estimate.disclaimer}</p>
    </article>
  );
}

import { useEffect, useMemo, useState, type KeyboardEvent } from "react";
import type {
  Destination,
  FavoriteKind,
  Itinerary,
  SavedItem,
  SearchResults,
  SessionState,
  StayOption,
  TripBrief,
} from "../../shared/types";
import { addDays, dateLabel, dateRange, money, nightsBetween, nightsLabel } from "../format";
import { DestinationCard, EstimateCard, StayCard, TransportCard } from "./Cards";

type TabId = "options" | "saved" | "compare" | "itinerary";

const TABS: Array<{ id: TabId; label: string }> = [
  { id: "options", label: "Options" },
  { id: "saved", label: "Saved" },
  { id: "compare", label: "Compare" },
  { id: "itinerary", label: "Itinerary" },
];

const KIND_LABEL: Record<FavoriteKind, string> = {
  destination: "Place",
  stay: "Stay",
  transport: "Transport",
};

interface BoardProps {
  session: SessionState;
  results: SearchResults | null;
  brief: TripBrief;
  showcase: Destination[];
  onBriefChange: (brief: TripBrief) => void;
  onSend: (text: string) => void;
  onSave: (kind: FavoriteKind, refId: string, query: Record<string, string | number>) => void;
  onRemove: (id: string) => void;
  savingKey: string | null;
  onBuildItinerary: (destinationId: string, stayId?: string) => Promise<Itinerary | null>;
  onOpenBooking: (stay: StayOption) => void;
}

export function Board({
  session,
  results,
  brief,
  showcase,
  onBriefChange,
  onSend,
  onSave,
  onRemove,
  savingKey,
  onBuildItinerary,
  onOpenBooking,
}: BoardProps) {
  const [tab, setTab] = useState<TabId>("options");
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [selectedItineraryId, setSelectedItineraryId] = useState<string | null>(null);
  const [itineraryDestination, setItineraryDestination] = useState("");
  const [itineraryStay, setItineraryStay] = useState("");
  const [building, setBuilding] = useState(false);
  const [buildError, setBuildError] = useState<string | null>(null);

  const nights = nightsBetween(brief.startDate, brief.endDate);
  const optionCount =
    (results?.destinations.length ?? 0) + (results?.stays.length ?? 0) + (results?.transport.length ?? 0);

  const savedForCompare = session.saved.filter((item) => compareIds.includes(item.id));

  useEffect(() => {
    setCompareIds((current) => current.filter((id) => session.saved.some((item) => item.id === id)));
  }, [session.saved]);

  const destinationOptions = useMemo(() => {
    const map = new Map<string, string>();
    results?.destinations.forEach((destination) => map.set(destination.id, destination.name));
    session.saved
      .filter((item) => item.kind === "destination")
      .forEach((item) => map.set(item.refId, item.title));
    session.itineraries.forEach((itinerary) => map.set(itinerary.destinationId, itinerary.destinationName));
    showcase.forEach((destination) => map.set(destination.id, destination.name));
    return [...map.entries()];
  }, [results, session.saved, session.itineraries, showcase]);

  useEffect(() => {
    if (!itineraryDestination && destinationOptions[0]) setItineraryDestination(destinationOptions[0][0]);
  }, [destinationOptions, itineraryDestination]);

  const staysForDestination = (results?.stays ?? []).filter((stay) => stay.destinationId === itineraryDestination);
  const selectedItinerary =
    session.itineraries.find((itinerary) => itinerary.id === selectedItineraryId) ?? session.itineraries[0] ?? null;

  const build = async () => {
    if (!itineraryDestination) return;
    setBuilding(true);
    setBuildError(null);
    const itinerary = await onBuildItinerary(itineraryDestination, itineraryStay || undefined);
    setBuilding(false);
    if (itinerary) {
      setSelectedItineraryId(itinerary.id);
    } else {
      setBuildError("Could not build an itinerary. Check the dates and try again.");
    }
  };

  const planFrom = async (destinationId: string, stayId?: string) => {
    setTab("itinerary");
    setItineraryDestination(destinationId);
    setItineraryStay(stayId ?? "");
    setBuilding(true);
    setBuildError(null);
    const itinerary = await onBuildItinerary(destinationId, stayId);
    setBuilding(false);
    if (itinerary) setSelectedItineraryId(itinerary.id);
    else setBuildError("Could not build an itinerary. Check the dates and try again.");
  };

  const onTabKey = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
    event.preventDefault();
    const nextIndex = event.key === "ArrowRight" ? (index + 1) % TABS.length : (index - 1 + TABS.length) % TABS.length;
    setTab(TABS[nextIndex]!.id);
    document.getElementById(`tab-${TABS[nextIndex]!.id}`)?.focus();
  };

  const savedIds = new Set(session.saved.map((item) => `${item.kind}:${item.refId}`));

  const saveAction = (kind: FavoriteKind, refId: string, query: Record<string, string | number>) => ({
    saved: savedIds.has(`${kind}:${refId}`),
    saving: savingKey === `${kind}:${refId}`,
    onSave: () => onSave(kind, refId, query),
  });

  return (
    <section className="board" aria-labelledby="board-heading">
      <header className="board__head">
        <div>
          <p className="eyebrow">Trip board</p>
          <h2 id="board-heading">
            {brief.destination || "Shape the trip"}
            <span className="muted"> · {nights} night{nights === 1 ? "" : "s"}</span>
          </h2>
        </div>
        <div className="board__status">
          <span className="badge badge--quiet">Demo inventory</span>
          <span className="badge badge--quiet">{session.bookings.length} demo booking{session.bookings.length === 1 ? "" : "s"}</span>
        </div>
      </header>

      <div className="brief" aria-label="Trip brief">
        <div className="brief__field">
          <label htmlFor="brief-start">Check-in</label>
          <input
            id="brief-start"
            type="date"
            value={brief.startDate}
            onChange={(event) => {
              const startDate = event.target.value;
              if (!startDate) return;
              onBriefChange({
                ...brief,
                startDate,
                endDate: nightsBetween(startDate, brief.endDate) > 0 ? brief.endDate : addDays(startDate, Math.max(nights, 1)),
              });
            }}
          />
        </div>
        <div className="brief__field">
          <label htmlFor="brief-end">Check-out</label>
          <input
            id="brief-end"
            type="date"
            value={brief.endDate}
            min={addDays(brief.startDate, 1)}
            onChange={(event) => {
              const endDate = event.target.value;
              if (endDate && nightsBetween(brief.startDate, endDate) > 0) onBriefChange({ ...brief, endDate });
            }}
          />
        </div>
        <div className="brief__field brief__field--narrow">
          <label htmlFor="brief-travelers">Travellers</label>
          <select
            id="brief-travelers"
            value={brief.travelers}
            onChange={(event) => onBriefChange({ ...brief, travelers: Number(event.target.value) })}
          >
            {[1, 2, 3, 4, 5, 6].map((count) => (
              <option key={count} value={count}>
                {count}
              </option>
            ))}
          </select>
        </div>
        <div className="brief__field brief__field--narrow">
          <label htmlFor="brief-budget">Budget / night</label>
          <input
            id="brief-budget"
            type="number"
            min={20}
            step={10}
            placeholder="Any"
            value={brief.budgetPerNight ?? ""}
            onChange={(event) => {
              const value = event.target.value;
              onBriefChange({ ...brief, budgetPerNight: value ? Math.max(20, Number(value)) : null });
            }}
          />
        </div>
        <p className="brief__note">
          Edits apply to the next search, itinerary and booking preview. Nothing is booked from here.
        </p>
      </div>

      <div className="tabs" role="tablist" aria-label="Trip board views">
        {TABS.map((entry, index) => (
          <button
            key={entry.id}
            id={`tab-${entry.id}`}
            role="tab"
            type="button"
            aria-selected={tab === entry.id}
            {...(tab === entry.id ? { "aria-controls": `panel-${entry.id}` } : {})}
            tabIndex={tab === entry.id ? 0 : -1}
            className="tab"
            onClick={() => setTab(entry.id)}
            onKeyDown={(event) => onTabKey(event, index)}
          >
            {entry.label}
            {entry.id === "options" && optionCount > 0 && <span className="tab__count">{optionCount}</span>}
            {entry.id === "saved" && session.saved.length > 0 && <span className="tab__count">{session.saved.length}</span>}
            {entry.id === "compare" && compareIds.length > 0 && <span className="tab__count">{compareIds.length}</span>}
          </button>
        ))}
      </div>

      <div className="board__panel" id={`panel-${tab}`} role="tabpanel" aria-labelledby={`tab-${tab}`} tabIndex={0}>
        {tab === "options" && (
          <OptionsView
            results={results}
            showcase={showcase}
            brief={brief}
            savedIds={savedIds}
            savingKey={savingKey}
            saveAction={saveAction}
            onSend={onSend}
            onPlan={planFrom}
            onOpenBooking={onOpenBooking}
          />
        )}

        {tab === "saved" && (
          <SavedView
            saved={session.saved}
            compareIds={compareIds}
            onToggleCompare={(id) =>
              setCompareIds((current) =>
                current.includes(id) ? current.filter((value) => value !== id) : current.length >= 3 ? current : [...current, id],
              )
            }
            onRemove={onRemove}
            onCompare={() => setTab("compare")}
            onBrowse={() => setTab("options")}
          />
        )}

        {tab === "compare" && (
          <CompareView items={savedForCompare} onRemove={(id) => setCompareIds((current) => current.filter((value) => value !== id))} onBrowse={() => setTab("saved")} />
        )}

        {tab === "itinerary" && (
          <ItineraryView
            brief={brief}
            itineraries={session.itineraries}
            destinationOptions={destinationOptions}
            destination={itineraryDestination}
            stayId={itineraryStay}
            stays={staysForDestination}
            selected={selectedItinerary}
            building={building}
            error={buildError}
            onDestination={(value) => {
              setItineraryDestination(value);
              setItineraryStay("");
            }}
            onStay={setItineraryStay}
            onBuild={() => void build()}
            onSelect={setSelectedItineraryId}
            onPlan={planFrom}
          />
        )}
      </div>
    </section>
  );
}

function OptionsView({
  results,
  showcase,
  brief,
  savedIds,
  savingKey,
  saveAction,
  onSend,
  onPlan,
  onOpenBooking,
}: {
  results: SearchResults | null;
  showcase: Destination[];
  brief: TripBrief;
  savedIds: Set<string>;
  savingKey: string | null;
  saveAction: (kind: FavoriteKind, refId: string, query: Record<string, string | number>) => {
    saved: boolean;
    saving: boolean;
    onSave: () => void;
  };
  onSend: (text: string) => void;
  onPlan: (destinationId: string, stayId?: string) => Promise<void>;
  onOpenBooking: (stay: StayOption) => void;
}) {
  if (!results) {
    return (
      <div className="empty">
        <div className="empty__intro">
          <p className="eyebrow">Start here</p>
          <h3>A small, deliberate catalogue</h3>
          <p>
            Ask the concierge for a place and dates, or start from one of these. Every option is demo inventory with
            clear labels — never a live availability claim.
          </p>
        </div>
        <div className="tiles">
          {showcase.map((destination) => (
            <button
              key={destination.id}
              type="button"
              className="tile"
              onClick={() => onSend(`Plan ${brief.travelers === 1 ? "a solo trip" : `a trip for ${brief.travelers}`} to ${destination.name} from ${brief.startDate} to ${brief.endDate}`)}
            >
              <span className="tile__name">{destination.name}</span>
              <span className="tile__place">{destination.country}</span>
              <span className="tile__tagline">{destination.tagline}</span>
              <span className="tile__price">
                from {money(destination.currency, destination.fromNightly)} / night
              </span>
            </button>
          ))}
        </div>
        <p className="fineprint">Tiles start a conversation. Nothing is saved or booked until you choose it.</p>
      </div>
    );
  }

  const total = results.destinations.length + results.stays.length + results.transport.length + results.estimates.length;
  if (total === 0) {
    return (
      <div className="empty">
        <p className="eyebrow">No match</p>
        <h3>Nothing came back for that brief</h3>
        <p>Try a different destination, a wider date range, or clear the nightly budget. The catalogue is small by design.</p>
        <button type="button" className="button button--quiet" onClick={() => onSend("Show me somewhere warm with good food")}>
          Ask for a suggestion
        </button>
      </div>
    );
  }

  return (
    <div className="results">
      {results.notes.length > 0 && (
        <ul className="notes" aria-label="Data notes">
          {results.notes.map((note) => (
            <li key={note}>{note}</li>
          ))}
        </ul>
      )}

      {results.estimates.map((estimate) => (
        <EstimateCard key={`${estimate.destinationId}-${estimate.checkIn}`} estimate={estimate} />
      ))}

      {results.destinations.length > 0 && (
        <section aria-labelledby="results-destinations">
          <div className="section-head">
            <h3 id="results-destinations">Places</h3>
            <span className="section-head__rule" aria-hidden="true" />
            <span className="muted">01</span>
          </div>
          <div className="cards">
            {results.destinations.map((destination) => (
              <DestinationCard
                key={destination.id}
                destination={destination}
                travelers={brief.travelers}
                action={saveAction("destination", destination.id, {})}
                onAsk={() => onSend(`Tell me more about ${destination.name} and what is worth doing there.`)}
                onPlan={() => void onPlan(destination.id)}
              />
            ))}
          </div>
        </section>
      )}

      {results.stays.length > 0 && (
        <section aria-labelledby="results-stays">
          <div className="section-head">
            <h3 id="results-stays">Stays</h3>
            <span className="section-head__rule" aria-hidden="true" />
            <span className="muted">02</span>
          </div>
          <div className="cards">
            {results.stays.map((stay) => (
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
                onPlan={() => void onPlan(stay.destinationId, stay.id)}
              />
            ))}
          </div>
        </section>
      )}

      {results.transport.length > 0 && (
        <section aria-labelledby="results-transport">
          <div className="section-head">
            <h3 id="results-transport">Getting there</h3>
            <span className="section-head__rule" aria-hidden="true" />
            <span className="muted">03</span>
          </div>
          <div className="cards">
            {results.transport.map((option) => (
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

      <p className="fineprint">
        {savedIds.size > 0 ? `${savedIds.size} option${savedIds.size === 1 ? "" : "s"} saved.` : "Nothing saved yet."}{" "}
        {savingKey ? "Saving…" : "Save two or more options to compare them."}
      </p>
    </div>
  );
}

function SavedView({
  saved,
  compareIds,
  onToggleCompare,
  onRemove,
  onCompare,
  onBrowse,
}: {
  saved: SavedItem[];
  compareIds: string[];
  onToggleCompare: (id: string) => void;
  onRemove: (id: string) => void;
  onCompare: () => void;
  onBrowse: () => void;
}) {
  if (saved.length === 0) {
    return (
      <div className="empty">
        <p className="eyebrow">Saved</p>
        <h3>No shortlist yet</h3>
        <p>Save places, stays and transport from the options board. Saved items are re-priced from the inventory each time you reload.</p>
        <button type="button" className="button button--quiet" onClick={onBrowse}>
          Browse options
        </button>
      </div>
    );
  }

  const grouped: Array<[FavoriteKind, SavedItem[]]> = (["destination", "stay", "transport"] as FavoriteKind[]).map(
    (kind) => [kind, saved.filter((item) => item.kind === kind)],
  );

  return (
    <div className="saved">
      <div className="saved__bar">
        <p className="muted">
          {saved.length} saved · select up to 3 to compare
        </p>
        <button type="button" className="button button--quiet" onClick={onCompare} disabled={compareIds.length < 2}>
          Compare {compareIds.length >= 2 ? `(${compareIds.length})` : ""}
        </button>
      </div>

      {grouped.map(([kind, items]) =>
        items.length === 0 ? null : (
          <section key={kind} aria-labelledby={`saved-${kind}`}>
            <div className="section-head">
              <h3 id={`saved-${kind}`}>{kind === "destination" ? "Places" : kind === "stay" ? "Stays" : "Getting there"}</h3>
              <span className="section-head__rule" aria-hidden="true" />
              <span className="muted">{items.length}</span>
            </div>
            <ul className="saved__list">
              {items.map((item) => {
                const selected = compareIds.includes(item.id);
                return (
                  <li key={item.id} className={`saved__item ${selected ? "saved__item--selected" : ""}`}>
                    <label className="saved__check">
                      <input
                        type="checkbox"
                        checked={selected}
                        disabled={!selected && compareIds.length >= 3}
                        onChange={() => onToggleCompare(item.id)}
                      />
                      <span className="sr-only">Select {item.title} for comparison</span>
                    </label>
                    <div className="saved__main">
                      <p className="eyebrow">
                        {KIND_LABEL[item.kind]} · saved {dateLabel(item.addedAt.slice(0, 10))}
                      </p>
                      <h4>{item.title}</h4>
                      <p className="muted">{item.subtitle}</p>
                      <dl className="saved__meta">
                        {Object.entries(item.meta)
                          .slice(0, 3)
                          .map(([key, value]) => (
                            <div key={key}>
                              <dt>{key}</dt>
                              <dd>{String(value)}</dd>
                            </div>
                          ))}
                      </dl>
                    </div>
                    <div className="saved__side">
                      <strong>{item.priceLabel}</strong>
                      <button type="button" className="link-button" onClick={() => onRemove(item.id)}>
                        Remove
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        ),
      )}
    </div>
  );
}

function CompareView({
  items,
  onRemove,
  onBrowse,
}: {
  items: SavedItem[];
  onRemove: (id: string) => void;
  onBrowse: () => void;
}) {
  if (items.length < 2) {
    return (
      <div className="empty">
        <p className="eyebrow">Compare</p>
        <h3>Select two or three saved options</h3>
        <p>Comparison uses the same fields for every item, so mismatched kinds are still honest about what they do and do not include.</p>
        <button type="button" className="button button--quiet" onClick={onBrowse}>
          Go to saved options
        </button>
      </div>
    );
  }

  const keys = [...new Set(items.flatMap((item) => Object.keys(item.meta)))];

  return (
    <div className="compare">
      <div className="compare__scroll">
        <table>
          <caption className="sr-only">Comparison of saved travel options</caption>
          <thead>
            <tr>
              <th scope="col">
                <span className="muted">Field</span>
              </th>
              {items.map((item) => (
                <th key={item.id} scope="col">
                  <span className="eyebrow">{KIND_LABEL[item.kind]}</span>
                  {item.title}
                  <button type="button" className="link-button" onClick={() => onRemove(item.id)}>
                    Remove from comparison
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            <tr>
              <th scope="row">Location</th>
              {items.map((item) => (
                <td key={item.id}>{item.subtitle}</td>
              ))}
            </tr>
            <tr>
              <th scope="row">Price shown</th>
              {items.map((item) => (
                <td key={item.id} className="compare__price">
                  {item.priceLabel}
                </td>
              ))}
            </tr>
            {keys.map((key) => (
              <tr key={key}>
                <th scope="row">{key}</th>
                {items.map((item) => (
                  <td key={item.id}>{item.meta[key] !== undefined ? String(item.meta[key]) : "—"}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="fineprint">
        Saved prices are re-read from the inventory on every load. A quote is only fixed when you open a booking preview.
      </p>
    </div>
  );
}

function ItineraryView({
  brief,
  itineraries,
  destinationOptions,
  destination,
  stayId,
  stays,
  selected,
  building,
  error,
  onDestination,
  onStay,
  onBuild,
  onSelect,
  onPlan,
}: {
  brief: TripBrief;
  itineraries: Itinerary[];
  destinationOptions: Array<[string, string]>;
  destination: string;
  stayId: string;
  stays: StayOption[];
  selected: Itinerary | null;
  building: boolean;
  error: string | null;
  onDestination: (value: string) => void;
  onStay: (value: string) => void;
  onBuild: () => void;
  onSelect: (id: string) => void;
  onPlan: (destinationId: string, stayId?: string) => Promise<void>;
}) {
  return (
    <div className="itinerary">
      <form
        className="itinerary__form"
        onSubmit={(event) => {
          event.preventDefault();
          onBuild();
        }}
      >
        <div className="brief__field">
          <label htmlFor="itinerary-destination">Destination</label>
          <select
            id="itinerary-destination"
            value={destination}
            onChange={(event) => onDestination(event.target.value)}
          >
            {destinationOptions.length === 0 && <option value="">Search for a destination first</option>}
            {destinationOptions.map(([id, name]) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
        </div>
        <div className="brief__field">
          <label htmlFor="itinerary-stay">Stay (optional)</label>
          <select id="itinerary-stay" value={stayId} onChange={(event) => onStay(event.target.value)}>
            <option value="">No stay selected</option>
            {stays.map((stay) => (
              <option key={stay.id} value={stay.id}>
                {stay.name} · {money(stay.currency, stay.nightlyRate)}/night
              </option>
            ))}
          </select>
        </div>
        <button type="submit" className="button button--primary" disabled={building || !destination}>
          {building ? "Building…" : "Build itinerary"}
        </button>
      </form>
      <p className="fineprint">
        {dateRange(brief.startDate, brief.endDate)} · {nightsLabel(nightsBetween(brief.startDate, brief.endDate), brief.travelers)}
        {stays.length === 0 && " · Run a stay search to attach a property."}
      </p>

      {error && (
        <p className="notice notice--error" role="alert">
          {error}
        </p>
      )}

      {!selected && !building && (
        <div className="empty">
          <p className="eyebrow">Itinerary</p>
          <h3>Build a day-by-day plan</h3>
          <p>Pick a destination and, optionally, a stay. The plan is generated from the catalogue with local timezones and practical notes.</p>
        </div>
      )}

      {selected && (
        <article className="itinerary__doc" aria-labelledby="itinerary-title">
          <header className="itinerary__head">
            <div>
              <p className="eyebrow">Itinerary · {selected.timezoneLabel}</p>
              <h3 id="itinerary-title">{selected.destinationName}</h3>
              <p className="muted">
                {dateRange(selected.checkIn, selected.checkOut, selected.timezone)} · {selected.nights} nights ·{" "}
                {selected.travelers} traveller{selected.travelers === 1 ? "" : "s"}
              </p>
            </div>
            <div className="itinerary__clocks">
              <span className="badge badge--quiet">{selected.timezone}</span>
              {selected.timeDifference && <span className="muted">{selected.timeDifference}</span>}
            </div>
          </header>

          {selected.stay && (
            <p className="itinerary__stay">
              Staying at <strong>{selected.stay.name}</strong>, {selected.stay.neighborhood} ·{" "}
              {money(selected.currency, selected.stay.nightlyRate)}/night
              {selected.estimatedStayTotal ? ` · ${money(selected.currency, selected.estimatedStayTotal)} estimated total` : ""}
              <button type="button" className="link-button" onClick={() => void onPlan(selected.destinationId, selected.stay!.id)}>
                Refresh plan
              </button>
            </p>
          )}

          <ol className="days">
            {selected.days.map((day) => (
              <li key={day.date} className="day">
                <div className="day__date">
                  <span className="day__weekday">{day.weekday}</span>
                  <strong>{dateLabel(day.date, selected.timezone)}</strong>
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
            <h4>Practical notes</h4>
            <ul>
              {selected.notes.map((note) => (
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
                  className={`chip chip--small ${selected?.id === itinerary.id ? "chip--active" : ""}`}
                  onClick={() => onSelect(itinerary.id)}
                >
                  {itinerary.destinationName} · {dateLabel(itinerary.checkIn)}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

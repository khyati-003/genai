import { useEffect, useId, useRef, useState } from "react";
import type { BookingQuote, BookingReceipt, StayOption, TripBrief } from "../../shared/types";
import { ApiError, api } from "../api";
import { dateLabel, dateRange, money, nightsLabel, relativeTime } from "../format";

interface BookingDialogProps {
  stay: StayOption;
  brief: TripBrief;
  onClose: () => void;
  onConfirmed: (receipt: BookingReceipt, bookings: BookingReceipt[]) => void;
}

export function BookingDialog({ stay, brief, onClose, onConfirmed }: BookingDialogProps) {
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const [quote, setQuote] = useState<BookingQuote | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [acknowledged, setAcknowledged] = useState(false);
  const [name, setName] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [confirmError, setConfirmError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<BookingReceipt | null>(null);
  const idempotencyKey = useRef(
    typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `key-${Date.now()}`,
  );

  const loadQuote = async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const response = await api.bookingPreview({
        stayId: stay.id,
        checkIn: stay.checkIn,
        checkOut: stay.checkOut,
        travelers: brief.travelers,
      });
      setQuote(response.quote);
    } catch (error) {
      setLoadError(error instanceof ApiError ? error.message : "Could not build a booking preview.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadQuote();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stay.id]);

  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
        return;
      }
      if (event.key !== "Tab" || !panelRef.current) return;
      const focusable = panelRef.current.querySelectorAll<HTMLElement>(
        'button:not([disabled]), input:not([disabled]), [href], select, textarea, [tabindex]:not([tabindex="-1"])',
      );
      if (focusable.length === 0) return;
      const first = focusable[0]!;
      const last = focusable[focusable.length - 1]!;
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      document.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  const confirm = async () => {
    if (!quote || !acknowledged || name.trim().length < 2) return;
    setConfirming(true);
    setConfirmError(null);
    try {
      const response = await api.bookingConfirm({
        quoteId: quote.quoteId,
        confirmed: true,
        idempotencyKey: idempotencyKey.current,
        travelerName: name.trim(),
      });
      setReceipt(response.receipt);
      onConfirmed(response.receipt, response.bookings);
    } catch (error) {
      setConfirmError(error instanceof ApiError ? error.message : "The booking could not be confirmed.");
    } finally {
      setConfirming(false);
    }
  };

  return (
    <div
      className="dialog-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        className="dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        ref={panelRef}
        onMouseDown={(event) => event.stopPropagation()}
      >
        <header className="dialog__head">
          <div>
            <p className="eyebrow">{receipt ? "Outcome" : "Booking preview"}</p>
            <h2 id={titleId}>{receipt ? "Demo booking recorded" : stay.name}</h2>
            <p className="muted">
              {stay.destinationName} · {stay.neighborhood}
            </p>
          </div>
          <button type="button" className="icon-button" onClick={onClose} ref={closeRef} aria-label="Close booking preview">
            ✕
          </button>
        </header>

        <div className="dialog__body">
          {receipt ? (
            <div className="receipt" role="status">
              <p className="receipt__disclosure">{receipt.disclosure}</p>
              <dl className="receipt__grid">
                <div>
                  <dt>Reference</dt>
                  <dd>
                    <code>{receipt.reference}</code>
                  </dd>
                </div>
                <div>
                  <dt>Stay</dt>
                  <dd>{receipt.stayName}</dd>
                </div>
                <div>
                  <dt>Dates</dt>
                  <dd>{dateRange(receipt.checkIn, receipt.checkOut)}</dd>
                </div>
                <div>
                  <dt>Travellers</dt>
                  <dd>{receipt.travelers}</dd>
                </div>
                <div>
                  <dt>Nights</dt>
                  <dd>{receipt.nights}</dd>
                </div>
                <div>
                  <dt>Total shown</dt>
                  <dd>{money(receipt.currency, receipt.total)}</dd>
                </div>
              </dl>
              <p className="fineprint">
                Keep this screen for your records. No payment details were collected. Nothing was held with the property.
              </p>
              <button type="button" className="button button--primary" onClick={onClose}>
                Back to the trip
              </button>
            </div>
          ) : loading ? (
            <div className="dialog__loading" aria-live="polite">
              <span className="typing" aria-hidden="true">
                <i />
                <i />
                <i />
              </span>
              <p>Pricing your stay and assembling the terms…</p>
            </div>
          ) : loadError ? (
            <div className="notice notice--error" role="alert">
              <p>{loadError}</p>
              <button type="button" className="button button--quiet" onClick={() => void loadQuote()}>
                Try again
              </button>
            </div>
          ) : quote ? (
            <>
              <section className="dialog__section" aria-labelledby="quote-details">
                <h3 id="quote-details">What you are reviewing</h3>
                <dl className="summary-grid">
                  <div>
                    <dt>Stay</dt>
                    <dd>{quote.stayName}</dd>
                  </div>
                  <div>
                    <dt>Dates</dt>
                    <dd>{dateRange(quote.checkIn, quote.checkOut)}</dd>
                  </div>
                  <div>
                    <dt>Duration</dt>
                    <dd>{nightsLabel(quote.nights, quote.travelers)}</dd>
                  </div>
                  <div>
                    <dt>Arrival day</dt>
                    <dd>{dateLabel(quote.checkIn, stay.destinationTimezone, true)}</dd>
                  </div>
                </dl>
              </section>

              <section className="dialog__section" aria-labelledby="quote-price">
                <h3 id="quote-price">Price breakdown</h3>
                <table className="price-table">
                  <tbody>
                    <tr>
                      <th scope="row">
                        {money(quote.currency, quote.nightlyRate)} × {quote.nights} nights
                      </th>
                      <td>{money(quote.currency, quote.subtotal)}</td>
                    </tr>
                    <tr>
                      <th scope="row">Cleaning fee</th>
                      <td>{money(quote.currency, quote.cleaningFee)}</td>
                    </tr>
                    <tr>
                      <th scope="row">Estimated taxes</th>
                      <td>{money(quote.currency, quote.taxes)}</td>
                    </tr>
                    <tr className="price-table__total">
                      <th scope="row">Total</th>
                      <td>{money(quote.currency, quote.total)}</td>
                    </tr>
                  </tbody>
                </table>
                <p className="fineprint">
                  Quote {quote.quoteId.slice(0, 8)} · expires {relativeTime(quote.expiresAt)} · calculated server-side.
                </p>
              </section>

              <section className="dialog__section" aria-labelledby="quote-terms">
                <h3 id="quote-terms">Terms</h3>
                <ul className="terms">
                  {quote.terms.map((term) => (
                    <li key={term}>{term}</li>
                  ))}
                </ul>
                <p className={`badge ${quote.simulated ? "badge--warn" : "badge--ok"}`}>
                  {quote.simulated ? "Demo provider · no real reservation" : "Live provider booking"}
                </p>
              </section>

              <section className="dialog__section dialog__section--confirm" aria-labelledby="quote-confirm">
                <h3 id="quote-confirm">Your confirmation</h3>
                <label className="field">
                  <span>Lead traveller name</span>
                  <input
                    type="text"
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    maxLength={80}
                    autoComplete="name"
                    placeholder="Name for the booking record"
                  />
                </label>
                <label className="checkbox">
                  <input
                    type="checkbox"
                    checked={acknowledged}
                    onChange={(event) => setAcknowledged(event.target.checked)}
                  />
                  <span>
                    I have reviewed the stay, dates, travellers, total ({money(quote.currency, quote.total)}) and terms
                    above. I understand this is a {quote.simulated ? "demo booking that creates no real reservation" : "confirmed booking request"}.
                  </span>
                </label>
                {confirmError && (
                  <p className="notice notice--error" role="alert">
                    {confirmError}
                  </p>
                )}
                <button
                  type="button"
                  className="button button--primary button--wide"
                  onClick={() => void confirm()}
                  disabled={!acknowledged || name.trim().length < 2 || confirming}
                >
                  {confirming ? "Confirming…" : quote.simulated ? "Confirm demo booking" : "Confirm booking"}
                </button>
                <p className="fineprint">
                  No card or payment details are requested. Confirmation is sent once, from this device, with an
                  idempotency key so a retry cannot double-book.
                </p>
              </section>
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}

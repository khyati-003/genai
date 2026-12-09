import type { HealthStatus } from "../../shared/types";

interface LandingProps {
  signedIn: boolean;
  userName?: string;
  health: HealthStatus | null;
  onPlan: () => void;
  onLogin: () => void;
  onSignup: () => void;
  onDashboard: () => void;
}

export function Landing({ signedIn, userName, health, onPlan, onLogin, onSignup, onDashboard }: LandingProps) {
  const aiLabel = health?.llm.reachable ? `AI connected · ${health.llm.model}` : "Demo planner · no model needed";

  return (
    <div className="site">
      <header className="public-head">
        <a className="brand brand--link" href="/" onClick={(event) => event.preventDefault()}>
          <span className="brand__mark" aria-hidden="true">
            M
          </span>
          <div>
            <p className="eyebrow">India travel desk</p>
            <h1>Meridian</h1>
          </div>
        </a>
        <nav className="public-nav" aria-label="Account">
          {signedIn ? (
            <>
              <span className="public-nav__user">Signed in as {userName}</span>
              <button type="button" className="button button--primary" onClick={onDashboard}>
                Open dashboard
              </button>
            </>
          ) : (
            <>
              <button type="button" className="button button--quiet" onClick={onLogin}>
                Log in
              </button>
              <button type="button" className="button button--primary" onClick={onSignup}>
                Sign up
              </button>
            </>
          )}
        </nav>
      </header>

      <main className="landing">
        <section className="hero" aria-labelledby="hero-heading">
          <div className="hero__copy">
            <p className="eyebrow">Plan · Compare · Confirm</p>
            <h2 id="hero-heading">A calmer way to plan a trip across India.</h2>
            <p className="hero__lead">
              Meridian helps you choose a route, compare sample stays, flights and trains in ₹, and build a day-by-day
              plan. A safety-first assistant can use four read-only tools. It cannot book or pay for you.
            </p>
            <div className="hero__actions">
              <button type="button" className="button button--primary button--large" onClick={onPlan}>
                Plan a trip
              </button>
              {!signedIn && (
                <button type="button" className="button button--quiet button--large" onClick={onLogin}>
                  Log in
                </button>
              )}
            </div>
            <p className="hero__note">
              <span className="badge badge--warn">Demo data</span> Stays, fares and availability are sample data. No
              payment is taken and no reservation is made.
            </p>
          </div>

          <aside className="hero__card" aria-label="How Meridian works">
            <div className="hero__card-head">
              <span className="badge badge--ok">{aiLabel}</span>
              <span className="badge badge--quiet">Allow-listed tools</span>
            </div>
            <ol className="hero__steps">
              <li>
                <span>1</span>
                <div>
                  <strong>Enter your trip</strong>
                  <p>Origin, destination, dates, travellers, budget and what you enjoy.</p>
                </div>
              </li>
              <li>
                <span>2</span>
                <div>
                  <strong>Review demo options</strong>
                  <p>Stays and ticket options with an INR estimate, clearly marked as sample data.</p>
                </div>
              </li>
              <li>
                <span>3</span>
                <div>
                  <strong>Confirm only if you mean it</strong>
                  <p>The booking preview needs a name and an explicit checkbox. A demo receipt is not a reservation.</p>
                </div>
              </li>
            </ol>
          </aside>
        </section>

        <section className="feature-grid" aria-labelledby="features-heading">
          <h2 id="features-heading" className="sr-only">
            What Meridian can help with
          </h2>
          <article className="feature">
            <p className="eyebrow">Plan</p>
            <h3>One form, one clear result</h3>
            <p>Choose from 24 places across 20 Indian states and union territories. Prices are shown in ₹ INR and times in IST.</p>
          </article>
          <article className="feature">
            <p className="eyebrow">Tickets</p>
            <h3>Compare flights and trains</h3>
            <p>See sample ticket options with departure and arrival times. Fares are estimates, not live seats or prices.</p>
          </article>
          <article className="feature">
            <p className="eyebrow">Safety</p>
            <h3>Tools with a short leash</h3>
            <p>The assistant may only search destinations, stays and transport, or estimate cost. Every argument is checked again on the server.</p>
          </article>
        </section>

        <section className="safety-strip" aria-labelledby="safety-heading">
          <div>
            <h2 id="safety-heading">Built for an honest demo</h2>
            <p>
              The model writes words, never prices. Demo data is labelled on every screen. Accounts and trips are kept in
              memory for this review build only.
            </p>
          </div>
          <button type="button" className="button button--primary" onClick={signedIn ? onDashboard : onSignup}>
            {signedIn ? "Open your dashboard" : "Create a demo account"}
          </button>
        </section>
      </main>

      <footer className="public-foot">
        <p>Demo build. Places are real; stays, carriers, prices and availability are simulated.</p>
        <p className="muted">Prices in ₹ (INR) · times in IST · demo accounts are not production-secure</p>
      </footer>
    </div>
  );
}

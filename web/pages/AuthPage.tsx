import { useState, type FormEvent } from "react";
import { ApiError, api } from "../api";

interface AuthPageProps {
  mode: "login" | "signup";
  message?: string | null;
  onAuthenticated: () => Promise<void>;
  onSwitch: () => void;
  onHome: () => void;
}

export function AuthPage({ mode, message, onAuthenticated, onSwitch, onHome }: AuthPageProps) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fields, setFields] = useState<Record<string, string>>({});

  const isSignup = mode === "signup";

  const run = async (action: () => Promise<unknown>) => {
    setSubmitting(true);
    setError(null);
    setFields({});
    try {
      await action();
      await onAuthenticated();
    } catch (caught) {
      if (caught instanceof ApiError) {
        setError(caught.message);
        setFields(caught.fields ?? {});
      } else {
        setError("Sign-in could not complete. Check the server and try again.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    void run(() =>
      isSignup ? api.auth.signup({ name, email, password }) : api.auth.login({ email, password }),
    );
  };

  return (
    <div className="auth-page">
      <aside className="auth-aside">
        <button type="button" className="brand brand--link brand--inverse" onClick={onHome}>
          <span className="brand__mark" aria-hidden="true">
            M
          </span>
          <div>
            <p className="eyebrow">India travel desk</p>
            <h1>Meridian</h1>
          </div>
        </button>
        <div>
          <p className="eyebrow">Review build</p>
          <h2>Plan a trip with the safety rules switched on.</h2>
          <ul className="auth-points">
            <li>Four read-only tools, checked on the server.</li>
            <li>Prices come from the inventory, not the model.</li>
            <li>Booking needs an explicit confirmation first.</li>
          </ul>
        </div>
        <p className="auth-aside__note">Demo accounts are not production-secure. Do not use a real password.</p>
      </aside>

      <main className="auth-main">
        <div className="auth-card">
          <p className="eyebrow">{isSignup ? "Create an account" : "Welcome back"}</p>
          <h2>{isSignup ? "Start planning" : "Log in to Meridian"}</h2>
          <p className="auth-card__lead">
            {isSignup
              ? "Use any name and email. Accounts are stored in memory for this demo only."
              : "Use the demo account, or an account you created in this session."}
          </p>

          {message && (
            <p className="notice notice--info" role="status">
              {message}
            </p>
          )}

          {error && (
            <p className="notice notice--error" role="alert">
              {error}
            </p>
          )}

          <form className="auth-form" onSubmit={submit} noValidate>
            {isSignup && (
              <div className="field">
                <label htmlFor="auth-name">Your name</label>
                <input
                  id="auth-name"
                  name="name"
                  type="text"
                  autoComplete="name"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  aria-invalid={Boolean(fields.name)}
                  aria-describedby={fields.name ? "auth-name-error" : undefined}
                  required
                />
                {fields.name && (
                  <span id="auth-name-error" className="field__error">
                    {fields.name}
                  </span>
                )}
              </div>
            )}

            <div className="field">
              <label htmlFor="auth-email">Email</label>
              <input
                id="auth-email"
                name="email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                aria-invalid={Boolean(fields.email)}
                aria-describedby={fields.email ? "auth-email-error" : undefined}
                required
              />
              {fields.email && (
                <span id="auth-email-error" className="field__error">
                  {fields.email}
                </span>
              )}
            </div>

            <div className="field">
              <label htmlFor="auth-password">Password</label>
              <input
                id="auth-password"
                name="password"
                type="password"
                autoComplete={isSignup ? "new-password" : "current-password"}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                aria-invalid={Boolean(fields.password)}
                aria-describedby={isSignup ? "auth-password-help" : undefined}
                minLength={isSignup ? 8 : undefined}
                required
              />
              {isSignup ? (
                <span id="auth-password-help" className="field__help">
                  At least 8 characters. Stored only as an Argon2id hash, in memory.
                </span>
              ) : fields.password ? (
                <span className="field__error">{fields.password}</span>
              ) : null}
            </div>

            <button type="submit" className="button button--primary button--large" disabled={submitting}>
              {submitting ? "Please wait…" : isSignup ? "Create demo account" : "Log in"}
            </button>
          </form>

          {!isSignup && (
            <button
              type="button"
              className="button button--quiet button--large auth-demo"
              disabled={submitting}
              onClick={() => void run(() => api.auth.demo())}
            >
              Continue with the demo account
            </button>
          )}

          <p className="auth-switch">
            {isSignup ? (
              <>
                Already have a demo account?{" "}
                <button type="button" className="link-button" onClick={onSwitch}>
                  Log in
                </button>
              </>
            ) : (
              <>
                New here?{" "}
                <button type="button" className="link-button" onClick={onSwitch}>
                  Create a demo account
                </button>
              </>
            )}
          </p>

          <p className="fineprint auth-disclaimer">
            Demo authentication: no email checks, no password reset and no persistent database. Everything resets when
            the server restarts. This is not production-secure.
          </p>
        </div>
      </main>
    </div>
  );
}

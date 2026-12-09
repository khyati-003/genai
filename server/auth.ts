import type { AuthUser } from "../shared/types";

/**
 * Demo accounts. This is NOT production authentication.
 *
 * Passwords are hashed with Argon2id through Bun.password and are never stored
 * or logged in plain text. Users live in memory only, so every account is lost
 * on restart. There is no email verification, password reset, OAuth provider or
 * persistent database. The UI and the API both label these accounts as demo.
 */

export class AuthError extends Error {
  constructor(
    readonly code: string,
    readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = "AuthError";
  }
}

interface StoredUser {
  user: AuthUser;
  passwordHash: string;
}

export const MAX_DEMO_USERS = 200;

export class AuthStore {
  private readonly users = new Map<string, StoredUser>();

  constructor(private readonly now: () => Date = () => new Date()) {}

  private makeUser(name: string, email: string): AuthUser {
    return {
      id: crypto.randomUUID(),
      name,
      email,
      demo: true,
      createdAt: this.now().toISOString(),
    };
  }

  async signUp(input: { name: string; email: string; password: string }): Promise<AuthUser> {
    const email = input.email.trim().toLowerCase();
    if (this.users.has(email)) {
      throw new AuthError("email_in_use", 409, "An account with that email already exists in this demo.");
    }
    if (this.users.size >= MAX_DEMO_USERS) {
      throw new AuthError("signup_closed", 503, "This demo has reached its account limit. Use the demo account.");
    }
    const passwordHash = await Bun.password.hash(input.password, { algorithm: "argon2id" });
    const user = this.makeUser(input.name.trim(), email);
    this.users.set(email, { user, passwordHash });
    return user;
  }

  async login(input: { email: string; password: string }): Promise<AuthUser> {
    const email = input.email.trim().toLowerCase();
    const stored = this.users.get(email);
    // Verify against a dummy hash when the email is unknown, so the response
    // time does not reveal whether an account exists.
    const hash = stored?.passwordHash ?? DUMMY_HASH;
    const ok = await Bun.password.verify(input.password, hash).catch(() => false);
    if (!stored || !ok) {
      throw new AuthError("invalid_credentials", 401, "Email or password is incorrect.");
    }
    return stored.user;
  }

  /** A shared demo identity: no password, clearly labelled, not production. */
  demoUser(): AuthUser {
    const email = "reviewer@demo.meridian";
    const existing = this.users.get(email);
    if (existing) return existing.user;
    const user = this.makeUser("Demo reviewer", email);
    this.users.set(email, { user, passwordHash: DUMMY_HASH });
    return user;
  }

  size(): number {
    return this.users.size;
  }
}

// A fixed Argon2id hash used only for constant-work comparisons.
const DUMMY_HASH =
  "$argon2id$v=19$m=65536,t=2,p=1$c2FtcGxlLXNhbHQtdmFsdWU$Y7h1Z0nLQ2Xg0h0Zr8uXKk4p1J8S6gC3aV9yY2wR5tE";

export const authStore = new AuthStore();

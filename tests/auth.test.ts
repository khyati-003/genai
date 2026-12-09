import { describe, expect, it } from "bun:test";
import { AuthError, AuthStore, MAX_DEMO_USERS } from "../server/auth";
import { SessionStore } from "../server/store";
import { loginRequestSchema, signupRequestSchema } from "../server/validation";

const signIn = (store: AuthStore, email = "asha@example.com", password = "a-long-password") =>
  store.login({ email, password });

describe("demo accounts", () => {
  it("creates a demo-labelled account and signs in with the password", async () => {
    const store = new AuthStore();
    const user = await store.signUp({ name: "Asha Rao", email: "ASHA@Example.com ", password: "a-long-password" });
    expect(user.email).toBe("asha@example.com");
    expect(user.demo).toBe(true);
    expect(user.id).toMatch(/^[a-f0-9-]{36}$/);

    const again = await signIn(store);
    expect(again.id).toBe(user.id);
  });

  it("rejects a duplicate email and a wrong password without leaking details", async () => {
    const store = new AuthStore();
    await store.signUp({ name: "Asha Rao", email: "asha@example.com", password: "a-long-password" });

    const duplicate = await store
      .signUp({ name: "Someone Else", email: "asha@example.com", password: "another-password" })
      .catch((error: unknown) => error);
    expect(duplicate).toBeInstanceOf(AuthError);
    expect((duplicate as AuthError).code).toBe("email_in_use");

    const wrong = await signIn(store, "asha@example.com", "not-the-password").catch((error: unknown) => error);
    expect(wrong).toBeInstanceOf(AuthError);
    expect((wrong as AuthError).status).toBe(401);
    expect((wrong as AuthError).message).not.toContain("asha@example.com");

    const unknown = await signIn(store, "nobody@example.com", "not-the-password").catch((error: unknown) => error);
    expect(unknown).toBeInstanceOf(AuthError);
    expect((unknown as AuthError).message).toBe((wrong as AuthError).message);
  });

  it("gives the shared demo account a clear demo label", () => {
    const store = new AuthStore();
    const first = store.demoUser();
    const second = store.demoUser();
    expect(first.demo).toBe(true);
    expect(first.email).toContain("demo");
    expect(second.id).toBe(first.id);
  });

  it("has a finite demo account limit", () => {
    const store = new AuthStore();
    expect(MAX_DEMO_USERS).toBeGreaterThan(0);
    expect(store.size()).toBe(0);
  });
});

describe("auth request validation", () => {
  it("requires a real-looking email and an 8-character password at sign-up", () => {
    const base = { name: "Asha Rao", email: "asha@example.com", password: "a-long-password" };
    expect(signupRequestSchema.safeParse(base).success).toBe(true);
    expect(signupRequestSchema.safeParse({ ...base, email: "not-an-email" }).success).toBe(false);
    expect(signupRequestSchema.safeParse({ ...base, password: "short" }).success).toBe(false);
    expect(signupRequestSchema.safeParse({ ...base, name: "A" }).success).toBe(false);
    expect(signupRequestSchema.safeParse({ ...base, admin: true }).success).toBe(false);
  });

  it("rejects extra fields and empty passwords at login", () => {
    expect(loginRequestSchema.safeParse({ email: "asha@example.com", password: "x" }).success).toBe(true);
    expect(loginRequestSchema.safeParse({ email: "asha@example.com", password: "" }).success).toBe(false);
    expect(loginRequestSchema.safeParse({ email: "asha@example.com", password: "x", role: "admin" }).success).toBe(
      false,
    );
  });

  it("starts a session signed out and with no trips", () => {
    const session = new SessionStore().create();
    expect(session.auth).toBeNull();
    expect(session.trips).toHaveLength(0);
    expect(session.tripRequests.size).toBe(0);
  });
});

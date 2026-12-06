import { test, before, after } from "node:test";
import assert from "node:assert/strict";

/**
 * Signing in, with Google or a password (ADR-0025). The claim checks are pure and
 * always run; the rest needs a real Postgres, since what is checked is the unique
 * constraints and which account a sign-in lands in. Google's token endpoint is
 * stood in for by replacing fetch for the length of a test.
 */
const DATABASE_URL = process.env.DATABASE_URL;
const describeDb = DATABASE_URL === undefined ? { skip: "DATABASE_URL not set" } : {};

process.env.SESSION_SECRET ??= "test-secret-not-used-in-production";
process.env.GOOGLE_CLIENT_ID ??= "test-client.apps.googleusercontent.com";
process.env.GOOGLE_CLIENT_SECRET ??= "test-client-secret";

const google = await import("../src/auth/google.ts");
let createApp: typeof import("../src/app.ts").createApp;
let closeDb: typeof import("../src/db/client.ts").closeDb;
let getDb: typeof import("../src/db/client.ts").getDb;
let users: typeof import("../src/db/schema.ts").users;

before(async () => {
  if (DATABASE_URL === undefined) return;
  ({ createApp } = await import("../src/app.ts"));
  ({ closeDb, getDb } = await import("../src/db/client.ts"));
  ({ users } = await import("../src/db/schema.ts"));
});

after(async () => {
  await closeDb?.();
});

const now = () => Math.floor(Date.now() / 1000);
const b64 = (value: unknown) => Buffer.from(JSON.stringify(value)).toString("base64url");
/** An ID token as Google's token endpoint returns it; the signature is never read (see identityFromIdToken). */
const idToken = (claims: Record<string, unknown>) => `${b64({ alg: "RS256" })}.${b64(claims)}.signature`;
const claims = (over: Record<string, unknown> = {}) => ({
  iss: "https://accounts.google.com",
  aud: process.env.GOOGLE_CLIENT_ID,
  exp: now() + 3600,
  nonce: "the-nonce",
  sub: "google-123",
  email: "ana@example.test",
  email_verified: true,
  ...over,
});

test("an ID token is accepted only from Google, for this client, unexpired, with this flow's nonce and a verified address", () => {
  assert.deepEqual(google.identityFromIdToken(idToken(claims()), "the-nonce"), { sub: "google-123", email: "ana@example.test" });
  for (const [over, reason] of [
    [{ iss: "https://evil.example" }, /issuer/],
    [{ aud: "someone-else" }, /audience/],
    [{ exp: now() - 3600 }, /expired/],
    [{ nonce: "another" }, /nonce/],
    [{ email_verified: false }, /verified/],
    [{ sub: "" }, /subject/],
  ] as const) {
    assert.throws(() => google.identityFromIdToken(idToken(claims(over)), "the-nonce"), reason);
  }
  assert.throws(() => google.identityFromIdToken("not-a-token", "the-nonce"), /malformed/);
});

test("a return path stays on this site", () => {
  assert.equal(google.safeReturnTo("/trips/abc"), "/trips/abc");
  for (const bad of [undefined, "https://evil.example", "//evil.example", "/\\evil.example"]) assert.equal(google.safeReturnTo(bad), "/");
});

/** Starts a sign-in the way a browser does, and hands back what it carries to the callback. */
async function start(returnTo = "/trips") {
  const res = await createApp().request(`/api/auth/google/start?return=${encodeURIComponent(returnTo)}`, { headers: { host: "triptrack.test" } });
  const cookie = (res.headers.get("set-cookie") ?? "").split(";")[0] ?? "";
  const flow = JSON.parse(Buffer.from(cookie.split("=")[1] ?? "", "base64url").toString("utf8")) as { state: string; nonce: string };
  return { res, cookie, flow };
}

/** Google's answer to the code exchange, for the length of `run`. */
async function withGoogle<T>(identity: Record<string, unknown>, run: () => Promise<T>): Promise<T> {
  const real = globalThis.fetch;
  globalThis.fetch = (async (url: string | URL | Request) => {
    assert.equal(String(url), google.TOKEN_URL);
    return Response.json({ id_token: idToken(identity) });
  }) as typeof fetch;
  try {
    return await run();
  } finally {
    globalThis.fetch = real;
  }
}

async function callback(cookie: string, query: string) {
  return createApp().request(`/api/auth/google/callback?${query}`, { headers: { host: "triptrack.test", cookie } });
}

/** Signs in as this Google identity and returns where it landed and the session cookie. */
async function signInAs(sub: string, email: string) {
  const { cookie, flow } = await start("/trips");
  const res = await withGoogle(claims({ sub, email, nonce: flow.nonce }), () => callback(cookie, `state=${flow.state}&code=a-code`));
  return { res, session: (res.headers.get("set-cookie") ?? "").match(/triptrack_session=[^;]+/)?.[0] ?? "" };
}

test("/start sends the browser to Google with PKCE, and keeps the flow in a short cookie", describeDb, async () => {
  const { res, cookie, flow } = await start("/trips/abc");
  assert.equal(res.status, 302);
  const to = new URL(res.headers.get("location") ?? "");
  assert.equal(to.origin, "https://accounts.google.com");
  assert.equal(to.searchParams.get("client_id"), process.env.GOOGLE_CLIENT_ID);
  assert.equal(to.searchParams.get("redirect_uri"), "http://triptrack.test/api/auth/google/callback");
  assert.equal(to.searchParams.get("code_challenge_method"), "S256");
  assert.equal(to.searchParams.get("state"), flow.state);
  assert.equal(to.searchParams.get("nonce"), flow.nonce);
  assert.match(cookie, /^triptrack_oauth=/);
});

test("a first Google sign-in makes an account, signs it in and goes back where it started", describeDb, async () => {
  const email = `new-${crypto.randomUUID()}@example.test`;
  const { res, session } = await signInAs(`sub-${crypto.randomUUID()}`, email);
  assert.equal(res.status, 302);
  assert.equal(res.headers.get("location"), "http://triptrack.test/trips");
  const me = await createApp().request("/api/auth/me", { headers: { cookie: session } });
  assert.equal(((await me.json()) as { email: string }).email, email);
});

test("the same Google identity signs in to the same account", describeDb, async () => {
  const sub = `sub-${crypto.randomUUID()}`;
  const email = `same-${crypto.randomUUID()}@example.test`;
  const first = await createApp().request("/api/auth/me", { headers: { cookie: (await signInAs(sub, email)).session } });
  const second = await createApp().request("/api/auth/me", { headers: { cookie: (await signInAs(sub, email)).session } });
  assert.equal(((await first.json()) as { id: string }).id, ((await second.json()) as { id: string }).id);
});

test("an account from before Google sign-in is claimed by the Google identity with its address", describeDb, async () => {
  const email = `older-${crypto.randomUUID()}@example.test`;
  const [older] = await getDb().insert(users).values({ email }).returning({ id: users.id });
  // Google sends the address as typed there; it is matched case-insensitively.
  const { session } = await signInAs(`sub-${crypto.randomUUID()}`, email.toUpperCase());
  const me = await createApp().request("/api/auth/me", { headers: { cookie: session } });
  assert.equal(((await me.json()) as { id: string }).id, older?.id);
});

test("an address already linked to another Google identity is refused, not taken over", describeDb, async () => {
  const email = `taken-${crypto.randomUUID()}@example.test`;
  await signInAs(`sub-${crypto.randomUUID()}`, email);
  const { res, session } = await signInAs(`sub-${crypto.randomUUID()}`, email);
  assert.equal(res.headers.get("location"), "http://triptrack.test/login?signin=taken");
  assert.equal(session, "");
});

test("a cancelled sign-in, or one this browser did not start, goes back to sign in with the reason", describeDb, async () => {
  const { cookie, flow } = await start();
  assert.equal((await callback(cookie, "error=access_denied")).headers.get("location"), "http://triptrack.test/login?signin=cancelled");
  assert.equal((await callback(cookie, `state=not-${flow.state}&code=a-code`)).headers.get("location"), "http://triptrack.test/login?signin=expired");
  assert.equal((await callback("", `state=${flow.state}&code=a-code`)).headers.get("location"), "http://triptrack.test/login?signin=expired");
});


/* Email and password, beside Google. */

const email = () => `user-${crypto.randomUUID()}@example.test`;
const PASSWORD = "a-sufficiently-long-password";
const json = (body: unknown): RequestInit => ({
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify(body),
});

test("register creates an account and starts a session", describeDb, async () => {
  const app = createApp();
  const res = await app.request("/api/auth/register", json({ email: email(), password: PASSWORD }));

  assert.equal(res.status, 201);
  assert.match(res.headers.get("set-cookie") ?? "", /triptrack_session=/);
  assert.ok((await res.json() as { id: string }).id);
});

test("registering the same email twice is a conflict, not a 500", describeDb, async () => {
  const app = createApp();
  const address = email();

  assert.equal((await app.request("/api/auth/register", json({ email: address, password: PASSWORD }))).status, 201);

  const second = await app.request("/api/auth/register", json({ email: address, password: PASSWORD }));
  assert.equal(second.status, 409);
});

test("email is normalised, so case and whitespace cannot duplicate an account", describeDb, async () => {
  const app = createApp();
  const address = email();

  await app.request("/api/auth/register", json({ email: address, password: PASSWORD }));
  const dupe = await app.request("/api/auth/register", json({ email: `  ${address.toUpperCase()}  `, password: PASSWORD }));

  assert.equal(dupe.status, 409);
});

test("login succeeds with the right password and 401s with the wrong one", describeDb, async () => {
  const app = createApp();
  const address = email();
  await app.request("/api/auth/register", json({ email: address, password: PASSWORD }));

  assert.equal((await app.request("/api/auth/login", json({ email: address, password: PASSWORD }))).status, 200);

  const wrong = await app.request("/api/auth/login", json({ email: address, password: `${PASSWORD}-nope` }));
  assert.equal(wrong.status, 401);
  // The same answer as an unknown address, so responses cannot enumerate users.
  const unknown = await app.request("/api/auth/login", json({ email: email(), password: PASSWORD }));
  assert.equal(unknown.status, 401);
  assert.deepEqual(await wrong.json(), await unknown.json());
});

test("validation rejects a short password and a malformed email", describeDb, async () => {
  const app = createApp();
  assert.equal((await app.request("/api/auth/register", json({ email: email(), password: "short" }))).status, 400);
  assert.equal((await app.request("/api/auth/register", json({ email: "not-an-email", password: PASSWORD }))).status, 400);
});

/* Where the two meet (ADR-0025). */

test("Google claiming a password account clears the password, so whoever chose it cannot sign in", describeDb, async () => {
  const app = createApp();
  const address = email();
  // Anyone can register an address they do not own; the password is theirs.
  const registered = await app.request("/api/auth/register", json({ email: address, password: PASSWORD }));
  const { id } = (await registered.json()) as { id: string };

  const { session } = await signInAs(`sub-${crypto.randomUUID()}`, address);
  const me = await app.request("/api/auth/me", { headers: { cookie: session } });
  assert.equal(((await me.json()) as { id: string }).id, id);
  assert.equal((await app.request("/api/auth/login", json({ email: address, password: PASSWORD }))).status, 401);
});

test("an address a Google account uses cannot be registered with a password", describeDb, async () => {
  const address = email();
  await signInAs(`sub-${crypto.randomUUID()}`, address);
  assert.equal((await createApp().request("/api/auth/register", json({ email: address, password: PASSWORD }))).status, 409);
});

test("a password sign-in to a Google-only account fails as a wrong password does", describeDb, async () => {
  const address = email();
  await signInAs(`sub-${crypto.randomUUID()}`, address);
  const res = await createApp().request("/api/auth/login", json({ email: address, password: PASSWORD }));
  assert.equal(res.status, 401);
  assert.deepEqual(await res.json(), { error: "invalid credentials" });
});

test("/me reflects the session cookie and nothing else", describeDb, async () => {
  const email = `me-${crypto.randomUUID()}@example.test`;
  const { session } = await signInAs(`sub-${crypto.randomUUID()}`, email);
  const me = await createApp().request("/api/auth/me", { headers: { cookie: session } });
  assert.equal(me.status, 200);
  assert.equal(((await me.json()) as { email: string }).email, email);
  assert.equal((await createApp().request("/api/auth/me")).status, 401);
});

test("a forged session cookie is rejected", describeDb, async () => {
  const forged = await createApp().request("/api/auth/me", {
    headers: { cookie: `triptrack_session=${crypto.randomUUID()}.not-a-real-signature` },
  });
  assert.equal(forged.status, 401);
});

test("an unknown /api path answers as an API, not with the SPA", describeDb, async () => {
  const res = await createApp().request("/api/nope");
  assert.equal(res.status, 404);
  assert.equal(res.headers.get("content-type")?.includes("application/json"), true);
});

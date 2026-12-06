import { createHash, randomBytes } from "node:crypto";
import type { Context } from "hono";
import { deleteCookie, getCookie, setCookie } from "hono/cookie";
import { googleClientId, googleClientSecret, publicScheme } from "../config.ts";

/* Signing in with Google: the OIDC authorization-code flow with PKCE (ADR-0025),
   the same as medialogue's. */

const AUTHORIZE_URL = "https://accounts.google.com/o/oauth2/v2/auth";
export const TOKEN_URL = "https://oauth2.googleapis.com/token";
const ISSUERS = new Set(["https://accounts.google.com", "accounts.google.com"]);
/** Tolerated clock difference when checking `exp`. */
const SKEW_SECONDS = 60;
const FLOW_COOKIE = "triptrack_oauth";

/** Where browsers reach this site. Cloudflare terminates TLS, so the scheme is configured, as for invite links. */
export const origin = (c: Context): string => `${publicScheme()}://${c.req.header("host") ?? ""}`;
export const redirectUri = (c: Context): string => `${origin(c)}/api/auth/google/callback`;

/** What the browser carries between /start and /callback, in a short-lived cookie. */
export type Flow = { state: string; nonce: string; verifier: string; returnTo: string };

const random = (): string => randomBytes(32).toString("base64url");

export function beginFlow(c: Context, returnTo: string): string {
  const flow: Flow = { state: random(), nonce: random(), verifier: random(), returnTo };
  // Lax, not Strict: Google's redirect back is a cross-site navigation, and must carry it.
  setCookie(c, FLOW_COOKIE, Buffer.from(JSON.stringify(flow)).toString("base64url"), {
    httpOnly: true,
    secure: publicScheme() === "https",
    sameSite: "Lax",
    path: "/",
    maxAge: 10 * 60,
  });
  const url = new URL(AUTHORIZE_URL);
  url.search = new URLSearchParams({
    client_id: googleClientId(),
    redirect_uri: redirectUri(c),
    response_type: "code",
    scope: "openid email",
    state: flow.state,
    nonce: flow.nonce,
    code_challenge: createHash("sha256").update(flow.verifier).digest("base64url"),
    code_challenge_method: "S256",
    // Someone with several Google accounts chooses, rather than getting whichever is active.
    prompt: "select_account",
  }).toString();
  return url.toString();
}

/** The flow this browser started, once: the cookie is cleared as it is read. */
export function takeFlow(c: Context): Flow | null {
  const raw = getCookie(c, FLOW_COOKIE);
  deleteCookie(c, FLOW_COOKIE, { path: "/" });
  if (raw === undefined) return null;
  try {
    const flow = JSON.parse(Buffer.from(raw, "base64url").toString("utf8")) as Partial<Flow>;
    if (typeof flow.state !== "string" || typeof flow.nonce !== "string" || typeof flow.verifier !== "string" || typeof flow.returnTo !== "string") return null;
    return flow as Flow;
  } catch {
    return null;
  }
}

export type GoogleIdentity = { sub: string; email: string };

export class SignInError extends Error {}

/**
 * Checks an ID token's claims. The signature is not checked: the token came
 * straight from Google's token endpoint over TLS, which OIDC Core §3.1.3.7
 * accepts in place of it (ADR-0025). Never call this on a token from anywhere else.
 */
export function identityFromIdToken(idToken: string, expectedNonce: string, nowSeconds = Date.now() / 1000): GoogleIdentity {
  const payload = idToken.split(".")[1];
  if (payload === undefined) throw new SignInError("malformed id token");

  let claims: Record<string, unknown>;
  try {
    claims = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as Record<string, unknown>;
  } catch {
    throw new SignInError("malformed id token");
  }

  if (typeof claims.iss !== "string" || !ISSUERS.has(claims.iss)) throw new SignInError("wrong issuer");
  if (claims.aud !== googleClientId()) throw new SignInError("wrong audience");
  if (typeof claims.exp !== "number" || claims.exp + SKEW_SECONDS < nowSeconds) throw new SignInError("expired");
  if (claims.nonce !== expectedNonce) throw new SignInError("nonce mismatch");
  if (typeof claims.sub !== "string" || claims.sub === "") throw new SignInError("no subject");
  // Accounts are matched by address (ADR-0025), so only one Google has confirmed will do.
  if (typeof claims.email !== "string" || claims.email_verified !== true) throw new SignInError("email not verified");
  return { sub: claims.sub, email: claims.email };
}

/** Exchanges the authorization code (with the PKCE verifier) for Google's identity. */
export async function completeFlow(c: Context, code: string, flow: Flow): Promise<GoogleIdentity> {
  const res = await fetch(TOKEN_URL, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: googleClientId(),
      client_secret: googleClientSecret(),
      redirect_uri: redirectUri(c),
      grant_type: "authorization_code",
      code_verifier: flow.verifier,
    }),
    signal: AbortSignal.timeout(10_000),
  });

  if (!res.ok) throw new SignInError(`token exchange failed: ${res.status}`);
  const body = (await res.json()) as { id_token?: unknown };
  if (typeof body.id_token !== "string") throw new SignInError("no id token");
  return identityFromIdToken(body.id_token, flow.nonce);
}

/** Only a path on this site: `//evil.example` and `/\evil.example` are other sites to a browser. */
export function safeReturnTo(value: string | undefined): string {
  if (value === undefined || !value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) return "/";
  return value;
}

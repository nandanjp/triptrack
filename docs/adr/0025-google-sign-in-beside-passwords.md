# ADR-0025 — Google sign-in beside passwords, and Google's claim on an address wins

**Status:** Accepted · 2026-12-06

## Context
Accounts were an email and a password (scrypt), with the session a signed cookie.
Medialogue signs in with Google, and most people a trip is shared with have a Google
account, so Google sign-in was added. Passwords stay for anyone without one, or who
would rather not use it.

Two ways into one account by address open a known hole. Anyone can register an
address with a password without owning it, since a password sign-up never proves the
address. If Google sign-in then claimed that account and left the password in place,
whoever chose the password would share the real owner's account ("pre-hijacking").

## Decision
- **Google sign-in** is the OIDC authorization-code flow with PKCE, ported from
  medialogue (`src/auth/google.ts`). The ID token's signature is not verified: it comes
  straight from Google's token endpoint over TLS in exchange for a code this server
  holds, which OIDC Core §3.1.3.7 accepts in place of one. The claims are checked:
  issuer, audience, expiry, the flow's nonce, and a verified address.
- **An account is found by Google's `sub`** (`users.google_sub`), which survives a change
  of address. `password_hash` becomes nullable: a Google-only account has none.
- **Google claims a password account with its verified address, and clears the
  password.** The account and its trips become the Google identity's. A legitimate
  owner who used a password signs in with Google from then on.
- **A password cannot be registered for an address a Google account uses** (409, as for
  any taken address). A password sign-in to a Google-only account fails as a wrong
  password does, so the answer does not reveal how an account signs in.
- **An address linked to one Google identity is refused to another** ("taken"), never moved.
- **Sessions are unchanged:** the same signed cookie, with no session table.
- **Absolute URLs** (Google's redirect back) are built as invite links are: the
  configured scheme and the request's host.

## Consequences
- The deployment needs `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` in the `triptrack`
  secret (keys `google-client-id`, `google-client-secret`), and the OAuth client must list
  `https://triptrack.nandan-hl.dev/api/auth/google/callback`. The pod refuses to start
  without them, so they must be in place before the deploy, not after.
- Local development needs an OAuth client that lists the local callback. Google takes
  plain `http` only for `localhost`, so signing in with Google locally needs the app at
  `http://localhost:5173`. The Vite proxy now passes the browser's host through (it had
  been rewriting it), since the callback address is built from it.
- Someone who signs in with Google once loses their password for good, with no way to
  set another: there is no reset flow. That is the cost of closing the hole.
- There is still no password reset; a forgotten password is a lost account unless the
  address is a Google one, in which case Google sign-in recovers it.
- A stolen session cookie still cannot be revoked on its own, as before.

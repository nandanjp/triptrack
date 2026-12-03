# Architecture

The north star. What this is, what it is made of, and where the boundaries are.
Kept current — a stale architecture doc is worse than none.

The domain model and the reasoning behind it live in [`DOMAIN.md`](./DOMAIN.md), which
is the authority on entities, invariants and what is deferred. This file covers shape,
boundaries and operational reality, and does not restate it.

## What it is

A trip is planned, lived and logged in one artifact. Most tools make the itinerary and
the trip report two separate things; here a single `Trip` carries both tenses, and a
spontaneous detour is simply an entry created in the `done` state rather than a
different kind of record.

Consumed by a small group of people — the trip's participants — over the web, from a
phone during a trip and a laptop while planning one. There is no second system
consuming this, and no public API.

The gap it closes: all of this is expressible in Notion, except **aggregating per-day,
per-person costs into a trip total and a settlement**. That aggregation is the reason
the application exists rather than being a template.

## Shape

One deployable. One image, one pod, one hostname.

```
browser
  └── Traefik (Cloudflare Tunnel, triptrack.nandan-hl.dev)
        └── TripTrack  ── Hono on Node, :8080
              ├── /api/auth/*  register · login · logout · me
              ├── /api/trips/* trips · participants · invite issuing
              │                areas · days · date shift · entries · attendance
              │                bookings · per-night lodging · per-day travel
              │                expenses · shares · totals by currency
              │                balances · settlement plan · recorded payments
              │                photos · a document per day and per booking
              ├── /api/invites/*  preview (public) · accept · revoke
              ├── /api/shared/*   a read-only itinerary, no account needed
              ├── /api/*       404 as JSON, never the SPA
              ├── /*           React SPA, served as static assets
              └── /health*     startup · readiness · liveness

  init container (same image, `dist/migrate.js`) runs Drizzle migrations to
  completion before the application container starts — see ADR-0006
        └── Postgres (in-cluster StatefulSet, local-path PVC, uid 70)
```

The React bundle is built in CI and served by the same Hono process, so the SPA and the
API ship as one artifact and cannot version-skew against each other. Both sides import
the same TypeScript types directly — no codegen, no generated client. There is no
separate frontend deployment.

The interface is Tailwind v4 with the shared Notion kit copied into `web/src/ui`
(ADR-0012): Radix primitives styled from one stylesheet of tokens, the same one
`endgame` and `vault` run. One ink at several alphas does the greys, light and dark are
two palettes rather than an inversion, and a chosen colour theme washes every surface.
Application code carries no `dark:` prefixes. Text is the system font stack; the one
webfont, a handwriting face for notes, is self-hosted, which keeps every request on the
render path inside the cluster.

## Boundaries

**Owns:** trips, participants, locations, days, entries, bookings, documents, photos metadata,
expenses, shares and settlements. Authentication and trip-level authorisation.

**Deliberately outside:**

- **A POI database.** `Place` holds a name, optional coordinates and an optional
  external reference. It is not a gazetteer to maintain, and enriching it from a
  mapping provider stays out until a feature genuinely needs it.
- **Expense settlement as a general ledger.** It settles trips. It is not an
  accounting system, has no double-entry, and does not reconcile against bank data.
- **Photo editing or transcoding.** Bytes in, bytes out. The browser resizes a photo
  before sending it (ADR-0018); the server never decodes an image.
- **Real-time collaboration.** Deferred in `DOMAIN.md`; last-write-wins until it is not
  acceptable, which it may never stop being at this scale.
- **Argo CD configuration.** Shared by every app on the homelab and owned by none of
  their repos (the one that installed it was deleted on 2026-12-02). This repo contributes
  exactly one cluster object: its own `Application`.

The tempting absorption is **settlement**. It is the subdomain that can swallow the
project, so it lives behind its own module boundary with balances computed from shares
rather than stored, and it is the last feature step rather than an early one.

## Data

**Postgres, in-cluster, on a `local-path` PVC.** This is the durability obligation in
the system: unlike photos, whose originals stay on a phone, the itineraries and
settlement history have no copy anywhere else, and `local-path` is node-local and
unreplicated. **A backup job is required, not optional, and until it exists this is
outstanding debt** — recorded below as an accepted risk, not a solved problem.

Migrations are Drizzle migrations, applied by an init container (ADR-0006). Because the
rollout runs `maxUnavailable: 0` with
`maxSurge: 1`, an old and a new pod overlap briefly, so a migration must be
backward-compatible for the length of a rollout — expand, deploy, contract. A migration
that drops or renames a column in one step breaks the pod still serving traffic.

**Session cookies are signed with a secret from a Kubernetes Secret**, so nothing
security-relevant is kept on the pod filesystem and the application pod stays
volume-free. Two consequences follow from the homelab reference: env-injected secrets
are read once at process start, so rotating the signing secret requires a
`kubectl rollout restart` rather than taking effect on its own; and rotating it
invalidates every live session. See ADR-0005.

**Money is integer minor units with a currency code (D11).** The exponent belongs to the
currency — KRW has none, CAD has two — and is a presentation concern, resolved through
`Intl` rather than a table. `src/expenses/money.ts` is imported by both the API and the
SPA, which is the shared-code benefit ADR-0003 claimed, actually used.

**Balances are derived on every read and never stored.** `sum(paid) − sum(owed) + payments
made − payments received`, per participant and per currency. A stored running balance is
how these systems go quietly wrong. The only stored settlement facts are the payments
people actually made; the plan that clears them is computed. See ADR-0009.

**The money arithmetic lives behind a module boundary** — `src/expenses/split.ts` and
`src/expenses/settle.ts`, both pure functions with no database and no HTTP — because this
is the subdomain named below as the one that could swallow the project. Two invariants
carry it, and both are property-tested over thousands of random inputs rather than only
enumerated cases:

- shares sum exactly to their expense total, held structurally by the payer absorbing the
  remainder (D13);
- a settlement plan clears the balances it was built from, in at most `n − 1` payments.

**A settled trip's expenses are read-only** (D14). An owner can reopen it, which is the
escape hatch for a mistake and also a real hole in that immutability — see ADR-0009.

**A booking's dates describe what was paid for, not what was used.** Those legitimately
differ — an apartment booked for a whole trip and slept in for three nights, or a stay
cancelled midway — so days reference bookings **explicitly** rather than by date overlap
(D5), and a cancelled booking stays assignable to the nights it genuinely covered.
Lodging hangs off the day as a single value because it belongs to a *night* (D6); transit
and events are many-to-many because a day can involve a flight and a train.

Bookings carry **no cost column**. Cost is an Expense holding the booking's id, so trip
totals aggregate from one place rather than two. That arrives in step 6.

**Day numbers and dates are moved through non-colliding ranges**, not by deferring their
unique indexes — Postgres checks those per row during an UPDATE, so an overlapping bulk
move fails partway. Day numbers pass through negatives, dates park 100,000 days out, both
inside a transaction. ADR-0007 has the reasoning and the alternatives.

**A trip can carry one public share link**, which exposes the itinerary and nothing
transactional: no expenses, balances or settlements, no bookings, no participants, no
entry notes. The narrowing is done by selecting the columns the public view wants rather
than by stripping a full object, so a column added later is absent by default instead of
leaking by default. Unlike an invite token this one is stored in the clear, because it
has to stay re-copyable; ADR-0011 explains why the two differ.

**A day and a booking each have a document**: Notion's blocks — text, headings, lists,
pictures, video, link cards — stored whole as one JSON value with a revision number. A
save names the revision it was made on and is refused if someone else saved first, so
concurrent edits surface instead of overwriting each other. Pictures in a document are
the trip's photos, marked as not belonging to the gallery. Only a document's words
travel on the public link. ADR-0020.

**Only a hash of each invite token is stored**, so a database leak yields no working
invites. The plaintext is returned once, when the link is issued, and is not retrievable
afterwards. Unlike a password this needs no salt or KDF: the token is 256 bits of CSPRNG
output, so there is no guessable input space to slow an attacker down over.

**Disposable:** the pod and its filesystem. `/tmp` is an `emptyDir`.

**Photo bytes** live on a volume at `/mnt/drive1/triptrack`, as two small JPEGs per
photo that the browser made before uploading. The original never reaches the server.
Garage was not adopted: on one node it is no more durable than a directory, and photo
sizes here do not need presigned transfers. See ADR-0018. The volume is not backed up;
the full-size file stays wherever it was taken.

## Contracts

**None across repositories.** Nothing else consumes this service, and the SPA ships
inside the same image as the API, so the HTTP surface between them is internal — a
renamed field needs no expand-then-contract dance, because both halves deploy as one
artifact. This is a real benefit of the single-deployable choice and is worth not giving
up casually.

The one contract that does exist is between the **database schema and the running
pods** during a rollout, described under Data.

Shared cluster surface, which is a contract with other applications rather than with a
consumer:

- `triptrack.nandan-hl.dev` — hostnames are cluster-global and the Cloudflare wildcard
  matches a single label, so this name is claimed cluster-wide.
- The shared Argo CD instance in `argocd`, which no repo owns any more. Applying an
  `argocd-cm` from here breaks other applications silently.

## Accepted risks

- **No database backup yet.** The single largest risk in the system. Data with no copy
  elsewhere on an unreplicated node-local disk. Acceptable only while there is no real
  data in it; it stops being acceptable the moment a trip is logged in earnest.
- **Single node, so no high availability.** `maxUnavailable: 0` buys a clean rollout,
  not fault tolerance. If the node is down, so is this.
- **A required connection string erodes ADR-0002's boots-with-no-configuration
  property.** True from step 3 onward, and the honest trade for a real datastore. Health
  endpoints must still answer while the database is unreachable, so a database outage
  does not read as a dead pod.
- **Readiness reflects only this process**, never Postgres. At one replica, failing
  readiness during a database blip would pull the only pod from rotation and turn a
  degraded feature into a total outage.
- **No offline support and no concurrent-edit merging.** Both deferred in `DOMAIN.md`.
  Offline is the expensive one to add later, since it changes the sync model.
- **A share link is a bearer credential with no expiry.** It works until an owner
  revokes it, and forwarding it is not something the application can prevent. The trade
  is deliberate: a link sent to family should not stop working mid-trip. See ADR-0011.
- **Invite links are bearer credentials.** Anyone holding one gains trip access. Expiry
  (14 days), revocation and single use are implemented, and each link is bound to one
  participant seat — but a link pasted into a group chat is still a link anyone in that
  chat can use until it is claimed or revoked. See ADR-0005.
- **The interface has no automated tests.** The suite covers the server thoroughly and
  the components not at all — typechecking and a successful build are the only guards.
  That is why the design change touched presentation only and left behaviour alone.
- **There is no audit trail on an expense, and reopening a settled trip leaves no trace.**
  An edit replaces the shares outright, and a settled trip is read-only only while its
  owner leaves it settled. Locking bounds the damage; it does not record history. This is
  the first thing to fix if expense history ever matters.
- **A participant who appears in a recorded payment cannot be removed**, because those
  foreign keys are `restrict`. Correct — half a payment is worse than a refusal — but it
  surfaces as a constraint violation rather than a considered message.
- **Private spend is enforced by every query that reads expenses**, not by a row-level
  policy. Each handler filters on the payer's own seat; a future reader that forgets has
  no backstop.
- **A booking's `kind` is enforced in the application, not by the schema.** Nothing at
  the database level stops a transit booking being written into a day's lodging column;
  the handlers check it, and changing a linked booking's kind is refused. A direct SQL
  write could still produce a day "sleeping" on a flight.
- **`day_number` has no positivity CHECK**, because renumbering routes it through
  negative values inside a transaction (ADR-0007). The range is validated in the
  application instead, so a direct SQL write could leave a nonsensical number behind.
- **Trip visibility is enforced per request, not by a row-level policy.** Every handler
  resolves membership before touching trip data, and answers 404 rather than 403 so
  existence does not leak. It is correct but it is application-level, so a handler that
  forgets the check has no backstop. A future step adding many endpoints should consider
  pushing this into the query layer.
- **There is no way to revoke one stolen session.** Sessions are signed cookies with no
  server-side table, so the only remedy is rotating `SESSION_SECRET`, which signs
  everyone out. A sessions table is an additive change if that stops being acceptable.
- **Postgres runs with a writable root filesystem**, unlike the application container.
  Writing is its job, and mounting an `emptyDir` over each path it needs buys little on
  a single node. It keeps `runAsNonRoot`, uid 70 and all capabilities dropped.
- **No email, therefore no self-service password reset.** See ADR-0005.
- **TypeScript syntax is constrained by Node's type stripping.** Verified: `enum`
  throws `ERR_UNSUPPORTED_TYPESCRIPT_SYNTAX`, so every status, kind and role in
  `DOMAIN.md` is a union type or `const` object rather than a TypeScript `enum`. The
  trade buys no build step in development. See ADR-0003.
- **Validation is load-bearing, not ceremony.** TypeScript is erased at runtime, so the
  schema validators at each boundary are what actually protect the settlement
  invariants. A skipped validator is a silent correctness hole, not a style lapse.

## Decisions

See [`adr/`](./adr/). Anything argued about goes there rather than being re-litigated
here.

| ADR | Decision |
|---|---|
| 0001 | Deploy on the homelab via Argo CD |
| 0002 | Build the delivery pipeline before any feature |
| 0003 | Node, Hono and Drizzle, with the React SPA in the same deployable |
| 0004 | Postgres in-cluster, rather than SQLite |
| 0005 | Shareable invite links, and no email in the system |
| 0006 | Migrations from an init container, not the application process |
| 0007 | Bulk day moves pass through non-colliding values |
| 0008 | An expense edit that moves money must restate the split |
| 0009 | Derived balances, greedy simplification, lock rather than version |
| 0010 | Tailwind with shadcn components and a token layer (superseded by 0012) |
| 0011 | Public share links carry the itinerary and nothing transactional |
| 0012 | The shared Notion kit, copied in |
| 0013 | A public front page that tells one trip from start to finish |
| 0014 | A first-day walkthrough, stepped dialogs, and one colour language |
| 0015 | Dated days keep date order, names are taken once, and deletes ask first |
| 0016 | A trip's look is three names, not an upload |
| 0017 | The kit's pickers replace the platform's; the theme control is one button |
| 0018 | Photos are resized in the browser and kept as small files on a volume |

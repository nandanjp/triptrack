# triptrack

Plan a trip, live it and log it in one place — day-by-day itineraries, bookings
and group expense settlement. Runs on a single-node k3s homelab, delivered
continuously by Argo CD.

## Roadmap

Built lean, one deployable step at a time. The delivery pipeline lands with the
skeleton in step 1, so every feature after it goes out through a mechanism already
watched working.

- [x] **1 — GitOps and walking skeleton.** Health, readiness and liveness endpoints
      and a minimal SPA shell showing the build version, plus the whole delivery
      pipeline: Helm chart, Argo CD Application, image build that pins its own tag,
      graceful shutdown and the rollout strategy. **This one deploys.** Proven by
      pushing a commit and reading the SHA back off `/health`.
- [x] **2 — Postgres, migrations and accounts.** Brings in the datastore, Drizzle
      migrations, and local accounts with signed session cookies. First step with
      required environment variables.
- [x] **3 — Trips, participants and invite links.** The root aggregate, owned by an
      account. Participants with a nullable user link, and signed invite links with
      expiry and revocation.
- [x] **4 — Itinerary.** Trip locations, days keyed by `day_number` with bulk date
      shift, entries with the `planned → done | skipped | cancelled` lifecycle and
      `replaced_by`, and materialised per-entry attendance.
- [x] **5 — Bookings.** Lodging, transit and event bookings as one registry.
      Per-night lodging selection on a day, and many-to-many transit and event links.
- [x] **6 — Expenses.** Per-day, per-booking and per-entry costs with shares, the
      payer-holds-remainder rule, private spend, and totals grouped by currency.
- [x] **7 — Settlement.** Derived per-participant balances, a simplified settlement
      plan, recorded settlements, and the lock that makes expenses immutable once
      settled. Kept behind its own module boundary — this is the scope risk.
- [x] **7a — Shared design language.** The interface moves onto the Notion kit that
      `endgame` and `vault` use, so the three apps look like one product (ADR-0012).
      Presentation only.
- [x] **7b — Front page.** A public page at `/` that tells one trip from a name to a
      settled bill as it scrolls (ADR-0013). Sign-in moves to `/login`.
- [x] **7c — A planner with some life.** Stepped dialogs, a first-day walkthrough for
      a new trip, and colour, icons and arrival animations throughout (ADR-0014).
- [x] **7d — Fixes from the first real trip.** Dated days keep date order and can be
      redated, a trip can be edited, deletes that take things with them ask first, and
      ordinary mistakes are answered in words instead of a 500 (ADR-0015).
- [x] **7e — A look of its own.** A trip's owner picks its colour, icon and cover
      drawing, shown everywhere the trip is, including the shared page (ADR-0016).
- [x] **7f — Pickers.** The kit's select, date, date range, time and date-and-time
      pickers replace the browser's, and the theme control is one button (ADR-0017).
- [x] **8 — Photos.** Small copies made in the browser and kept on a volume
      (ADR-0018), added from the Photos tab or from a day, placed by the time the
      camera recorded, and attached to days and plans.
- [x] **9 — A trip is pages, and a day is a document.** Each section, each day and each
      booking gets an address and a page of its own (ADR-0019); photos are laid out as a
      bento, a board or by day. Days and bookings carry a Notion-style document with
      pictures, video and links (ADR-0020). A trip can wear one of its photos as its
      cover (ADR-0021), ⌘K jumps to any page, and a day can take photos already on the
      trip.
- [x] **9a — The kit's document editor.** Days and bookings are edited with the kit's
      `DocumentEditor`, so pictures, videos, link cards and dividers are selected and
      removed from the keyboard as in Notion; saving and stored documents are unchanged
      (ADR-0022).
- [x] **10 — The kit as a package.** `@kujoforall/paper-ui` replaces the copied kit:
      its components, editor, helpers, stylesheet and theme (ADR-0023).
- [x] **10a — The kit's shell.** The sidebar, its phone drawer, ⌘\, the header bar and the
      breadcrumbs are the kit's sidebar app; trips keep their own colour and icon.
- [x] **10b — The kit's photos.** A photo opens in the kit's `ImageViewer`, with its day and
      plan beside it; the two small copies are the kit's `prepareImage`, the board is its
      masonry, and picking photos from the trip uses its `ImageCard`.
- [x] **10c — The kit's states, dialogs and basics.** Confirmations are the kit's
      `useConfirm`, failures its `Callout`, `ErrorState` and toast, empty screens its
      `EmptyState`, loading its `Skeleton`; fields, checkboxes, avatars, selects, progress,
      the save status and the sign-in frame are the kit's. This app keeps only its own
      patterns: the trip's look, the plan kinds, the route art and the front page.
- [x] **11 — The kit's blocks.** Days and bookings take the kit's toggle, callout, code and
      table, stored and shown on a public link like any other words (ADR-0024).
- [x] **11a — A sign-in with a view.** On a wide screen the sign-in sits beside a drawn globe
      with a trip's route on it, and a small piece of the app made of its real parts.
- [x] **11b — A second sweep onto the kit.** Failed loads and actions are said (the kit's
      ErrorState, NotFound and toast), the invite and shared pages use its FocusShell, and
      the last hand-made links, chips, copy buttons, hints, images and tokens are its own.
- [x] **14 — Sign in with Google.** Beside an email and password. A Google sign-in claims
      a password account with its verified address and clears the password (ADR-0025).
      The sign-in page is the kit's `SignInPanel`.

Each step is independently deployable and reviewable. Steps 2 onward are ordered so
every dependency already exists: attendance needs participants, expenses need days and
bookings, settlement needs expenses.

## Endpoints

| Method | Path            |
| ------ | --------------- |
| GET    | `/health`       |
| GET    | `/health/live`  |
| GET    | `/health/ready` |

## Local development

Needs Postgres (see Testing). An email and password works as it is; signing in with
Google needs an OAuth client that lists
`http://localhost:5173/api/auth/google/callback` (Google takes plain `http` only for
`localhost`):

`npm run dev` reads `.env.local` (ignored by git) when there is one; anything exported
in the shell wins over it:

```bash
# .env.local
DATABASE_URL=postgres://...
SESSION_SECRET=...
GOOGLE_CLIENT_ID=...
GOOGLE_CLIENT_SECRET=...
```

```bash
node --env-file=.env.local src/db/migrate.ts
npm run dev        # the API on :8080
npm run dev:web    # open http://localhost:5173
```

## Testing

```bash
node --test
```

## Deployment

Sign-in needs two keys in the `triptrack` secret, added once before the deploy that
first needs them (the pod will not start without them), and the OAuth client must list
`https://triptrack.nandan-hl.dev/api/auth/google/callback`:

```bash
kubectl -n triptrack patch secret triptrack --type merge -p \
  '{"stringData":{"google-client-id":"...","google-client-secret":"..."}}'
```

Push to `main`. CI builds an immutable `sha-` tagged image and commits that tag into
the chart; Argo CD syncs it and Kubernetes rolls it out behind readiness probes.
Nothing is deployed by hand.

`/health` reports the build it was compiled from, so a deploy is observable:

```bash
curl -s https://triptrack.nandan-hl.dev/health
# {"status":"ok","version":"sha-a1b2c3d"}
```

Bootstrap and rollback are in [`DEPLOY.md`](./DEPLOY.md). Conventions live in
[`CLAUDE.md`](./CLAUDE.md); architecture in [`docs/ARCHITECTURE.md`](./docs/ARCHITECTURE.md).

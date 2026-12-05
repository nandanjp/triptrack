# ADR-0024 — A document stores the kit's blocks

**Status:** Accepted · 2026-12-05

## Context
ADR-0023 moved the editor onto `@kujoforall/paper-ui`, whose editor offers four
blocks this app's server did not store: a toggle, a callout, a code block and a
table. They were hidden from the "/" menu, because a day holding one would have
been refused on save. Nothing about a trip makes them unsuitable; the difference
was only that the server's schema predated them.

## Decision
`src/documents/model.ts` and `schema.ts` take the kit's four blocks, in the shapes
the kit stores them:

- **toggle:** `{ text, children }`. It holds blocks, so it nests like a list and its
  children count toward the depth limit.
- **callout:** `{ text, icon, color }`. The colour is one of the kit's nine, the icon
  a short string (an emoji).
- **code:** `{ code, language }`. The language is any short name, not a fixed list, so
  a language the kit adds later does not refuse a save here.
- **table:** `{ rows, header }`. A cell is rich text, or a plain string as the kit's
  tables were first saved; at most 200 rows of 30 cells.

All four are words, so a public link shows them, a toggle with its children run
through the same filter as a list's. The editor no longer hides them.

## Consequences
- The schema now follows the kit: a block the kit adds later is refused here until
  this file takes it, and the editor offers it in the meantime. The "/" menu and the
  server can disagree again; the fix is the same edit to these two files.
- A table cell can hold a link, so a public link can show one, as a paragraph can.

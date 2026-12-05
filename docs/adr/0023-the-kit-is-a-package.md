# ADR-0023 — The kit is a package, not a copy

**Status:** Accepted · 2026-12-05

## Context
Step 7a moved the interface onto the Notion kit (ADR-0012) by copying it into
`web/src/ui`, `editor`, `lib` and `hooks`. Each fix since was made in one copy or the
other: of the 77 files, most had drifted from the kit, some by hundreds of lines
(`input.tsx` 421, `time-picker.tsx` 378, `handle-row.tsx` 173). The kit is now
published as `@kujoforall/paper-ui`, and endgame and vault use it that way.

## Decision
Triptrack depends on `@kujoforall/paper-ui`, pinned to an exact version, and imports
its components, editor, helpers and stylesheet from it. The copied files are deleted.
What is this app's own stays here: the trip's blocks and document saving
(`web/src/editor`), the trip's look, currencies, photo preparation and masonry
(`web/src/lib`), `use-itinerary`, and the app's own motion in `styles.css` (a view
rising in, the front page's drawn lines).

The theme is the kit's `ThemeProvider` with this app's storage key, `triptrack-theme`,
so a saved choice carries over and the head script is unchanged.

The kit's editor also offers a toggle, a callout, a code block and a table. They are
hidden here: the server stores only the blocks in `src/documents/schema.ts`, and
would refuse a day that held one. Offering them is a schema change of its own.

## Consequences
- A kit fix reaches this app by changing one version number; a kit change can no
  longer be made here. Something this app needs that the kit lacks goes into the kit.
- The kit's components replace their drifted copies, so small differences in look
  and behaviour arrive with them: whatever the kit settled on since step 7a.
- The kit's own tests cover what the copy's tests did (the bento packing); that test
  is deleted here.
- Nine dependencies that only the copy used (Radix parts, `class-variance-authority`,
  `clsx`, `tailwind-merge`, `react-day-picker`) leave `package.json`.

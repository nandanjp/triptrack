# ADR-0019 — A trip is a set of pages with addresses, not one page of tabs

**Status:** Accepted · 2026-12-03

## Context
A trip opened on one page with five tabs — Days, Bookings, Money, Photos, People — and
the chosen tab in the URL hash. Each tab was a panel of lists, and everything about a
day or a booking had to fit on one row of those lists.

That ceiling is now in the way. The owner wants a day to carry notes, links and
pictures; a booking to hold as much as a day does; money to grow into a small
Splitwise of its own; and photos to be laid out rather than listed. None of those fit
in a row, and a tab cannot be linked to, opened beside another, or come back to with
the browser's back button.

A router library was considered and declined again: the paths are few and fixed, and
`routing.ts` already drives history directly.

## Decision
- **Every section has an address.** `/trips/:id` is the days, then
  `/trips/:id/bookings`, `/money`, `/money/settle`, `/photos` and `/people`.
- **A day and a booking are pages of their own**, at `/trips/:id/days/:dayId` and
  `/trips/:id/bookings/:bookingId`. A day's page has its places, plans, photos and
  costs and steps to the days either side; a booking's page edits every field it has,
  lists the days that use it and what it cost.
- **Costs can be held against a day or a booking** from that page. The API always
  allowed it; the interface only ever recorded loose expenses.
- **Links are links.** Sections, days and bookings are `<a href>`, so they open in a
  new tab; an ordinary click moves within the app.
- **The sidebar nests the open trip's sections under it**, and the top bar shows the
  trail back from wherever you are.
- **Photos get three layouts**: a bento per day, a board of columns, and the old rows
  by day. The bento packs into a grid with no holes (`lib/bento.ts`), and its cells
  take the shape of that day's photos, so a day of phone portraits gets tall cells.
- Old `#bookings`-style links are moved to the new address.

## Consequences
- **The router is still hand-written and now parses paths.** `parseTripPath` is the
  one place that knows the shapes. A sixth kind of page should prompt the question of
  a real router again rather than another `split("/")`.
- **A day can be edited in two places**: the overview and its own page. They share
  their parts (`components/day-parts.tsx`) so they cannot drift in behaviour, but they
  can drift in what they show, and the overview is now the busier of the two.
- **More requests.** Each page loads what it shows, so moving from a day to its booking
  loads the itinerary again. Nothing is cached between pages; at this scale it is
  quick, and it keeps every page correct on its own.
- **The day and booking pages show only what the itinerary request returns.** A booking
  page finds its booking in the trip's list, so there is no single-booking endpoint
  and a deleted one reads as "not on the trip any more".
- **The bento crops.** A tile is a rectangle of cells, so a photo whose shape is far
  from its day's cell is cropped, and a gap is filled by stretching a neighbour. Board
  is the layout that never crops.
- **The kit's tabs component is gone from this app**, replaced by a row of links. It
  had one user.
- **Still no component tests.** Checked by typechecking, the test suite, and using
  every page in a browser at desktop and phone widths.

# ADR-0016 — A trip's look is three names, not an upload

**Status:** Accepted · 2026-12-03

## Context
Every trip's cover was the same dashed route in a colour worked out from the trip's id,
and every trip's icon was a map. Two trips could land on the same colour and nothing
could be done about it (ADR-0014 recorded that). The ask was to let a trip's cover and
icon be changed.

The obvious version is an uploaded cover photo and an emoji. Photos are roadmap step 8
and still wait on the storage decision, and an emoji renders differently on every
device and ignores the theme.

## Decision
- **A trip stores a colour, an icon and a cover as names**: one of the nine tag colours,
  one of sixteen icons, one of five drawings (route, peaks, waves, skyline, sunrise).
  Three nullable text columns; null means nobody has chosen and the old defaults apply.
- **The lists live in `src/trips/look.ts`**, imported by the API and the page alike, so
  the API only keeps a value the page can draw.
- **The drawings are inline SVG in the trip's colour.** They follow the theme and add
  no requests or assets.
- **Owners choose; everyone sees it**, including the public shared page. That page is
  sent the colour already worked out, because the default comes from the trip's id and
  the id stays private.
- **The same route drawing appears on the sign-in page and above the trips list.** That
  is the extent of the extra decoration.

## Consequences
- **Nobody can use their own picture** until photos land, and when they do a cover photo
  will sit beside these drawings rather than replace them.
- **Removing a name from a list later strands the trips that use it.** A value the page
  no longer knows has to keep drawing something, so lists should only grow.
- **Sixteen icons and five covers will not fit every trip**, and adding one is a code
  change and a deploy.
- **There is no way back to "automatic" in the page.** The API accepts null; the dialog
  always saves all three.
- **Members who are not owners cannot change it**, the same as the trip's name and dates.

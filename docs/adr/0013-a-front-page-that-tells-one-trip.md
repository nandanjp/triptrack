# ADR-0013 — A public front page that tells one trip from start to finish

**Status:** Accepted · 2026-12-02

## Context
A signed-out visitor to `/` got a sign-in form and one sentence. Nothing said what the
application does, which matters here more than in the owner's other apps: a trip has
other people on it, and the ones who are sent a link arrive knowing nothing.

## Decision
Signed out, `/` is a front page. The sign-in form moves to `/login`; `/login?new` opens
it ready to create an account. Any other address still goes to sign-in, because it was
a link into the app.

The page tells one example trip in seven chapters, in the order a trip happens: name
it, add people, sketch the days, book ahead, live it, split the money, share it. On a
wide screen the words scroll past a picture that stays put and changes with the chapter
in view; on a narrow one each chapter carries its own picture under it.

- The pictures are drawn with the app's tokens and small components, over an example
  written in `web/src/Landing.tsx`. The page calls no API.
- Motion is CSS: a route line drawn across a small map, things arriving a moment
  apart, a bar filling. A scene is mounted when its chapter comes into view, which is
  what plays its arrival. The global reduced-motion rule ends every animation at once,
  and the plane on the map is hidden under it.

## Consequences
- **The pictures are not the real screens.** They resemble them and can drift: if the
  itinerary changes shape, nothing here notices. `endgame`'s front page avoids this by
  running its real components over example data; these scenes are too condensed for
  that, and the price is that they are maintained by hand.
- **The example is typed in**, names and figures included, and its arithmetic (who owes
  whom) has to be kept right by whoever edits it.
- **A signed-out deep link to `/` no longer shows a form.** Anyone with the old habit of
  opening the root to sign in has one more click.
- **The page is the heaviest thing in the client** and ships to signed-in users too,
  who never see it. It is not split out of the bundle.
- **`animateMotion` moves the plane.** It is SMIL, which no stylesheet rule can pause;
  it is hidden, not stopped, for readers who ask for less motion.
- **Scroll position decides the chapter** by an observer on a thin band across the
  middle of the window. A very short window, or a chapter taller than it, can leave the
  picture a chapter behind the words.
- **Checked by eye** in a desktop browser, light and dark, and in narrow viewports. No
  test covers it.

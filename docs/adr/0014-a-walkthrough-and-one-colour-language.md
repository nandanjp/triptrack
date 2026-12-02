# ADR-0014 — A first-day walkthrough, stepped dialogs, and one colour language in the planner

**Status:** Accepted · 2026-12-02

## Context
A new trip opened on four empty panels and a button that added a blank day. The app
was also nearly monochrome: a stay, a train and a dinner were told apart only by their
words, and three of the four tabs appeared without the motion the fourth had, because
they waited on a request and the tab's own arrival had finished by the time they drew.

## Decision
- **Stepped dialogs.** The kit's `StepDialog` comes back from `endgame`. Making a trip
  is three steps (name, dates, people), adding a booking is two (kind, details).
- **A walkthrough for the first day.** A trip with no days offers "Plan day one":
  three optional questions (where, when, the first thing you do) that leave the trip
  with an area, a day in it and one plan. It opens unasked on a trip made a moment ago
  in the same window, and is otherwise a button on the empty state. Whether to offer it
  is read from the trip having no days, not from a stored flag.
- **Colour means something.** A trip has one colour from its id (sidebar, list,
  cover). A person has one from their name. An area has one from its name, and a day's
  number takes the colour of where it is spent. Kinds of plan and kinds of booking have
  fixed icons and colours.
- **Things arrive.** Every tab's content rises in once it has loaded, and a row added
  to a list rises in on its own. A plan is ticked off by pressing its circle.
- A day's areas can now be set from the day itself; before, only the API could.

## Consequences
- **Colours are hashed, not chosen.** Two people or two areas can land on the same
  colour, and nobody can change theirs. Renaming a person or an area changes its colour.
- **Unasked opening is per window.** Reload before answering and the walkthrough is a
  button again. That is the price of not storing "has seen it" anywhere.
- **The walkthrough is three requests, not one.** If the second fails, the area made
  by the first stays. Nothing rolls it back.
- **People added while making a trip are added one request at a time** after the trip
  exists. A failure part-way leaves a trip with some of them.
- **Adding a booking is one more click** than the single form it replaced.
- **Rows have no leaving animation.** A deleted row vanishes; only arrivals are drawn.
- **Checked by eye** in a desktop browser, dark and light, and at phone width. No test
  covers the client.

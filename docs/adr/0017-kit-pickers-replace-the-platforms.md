# ADR-0017 — The kit's pickers replace the platform's, and the theme control is one button

**Status:** Accepted · 2026-12-03 · amends ADR-0012

## Context
Every date, time and choice in the app was the browser's own control: `<input
type="date">`, `type="time">`, `type="datetime-local">` and a native `<select>` dressed as
a field. ADR-0012 chose the native select on purpose, so a phone would open its own
picker.

In use they were the one part of the app that did not look like the rest. The date
field shows `yyyy-mm-dd` in whatever order the browser's locale decides, its calendar
is the operating system's, the select's menu cannot be styled, and a trip's two dates
were two separate fields. The date field was also the hardest control in the app to
drive: typed segment by segment, it mangled the date.

The owner asked for pickers in the kit's own idiom, built and proven in the kit first.

## Decision
- **Pickers come from the kit** (`notion-ui`, PR #2), copied in like everything else:
  `Select`, `DatePicker`, `DateRangePicker`, `TimePicker`, `DateTimePicker`, and under
  them `Calendar`, `Popover` and `FieldButton`. They are shadcn's building blocks
  (Radix Select, Radix Popover, react-day-picker) drawn with the kit's tokens.
- **Every native picker is replaced.** A trip's dates are one range field. A booking's
  start and end are date-and-time fields that open on the trip's month, with the end
  unable to fall before the start. A day's date is changed from a calendar on its
  heading, with the dates other days hold greyed out.
- **Values stay strings**: `YYYY-MM-DD`, `HH:MM`, `YYYY-MM-DDTHH:MM`. Nothing the API
  receives changed.
- **The theme control is one button** between light and dark, as in `endgame` and
  `vault`. The app still follows the system until it is pressed.

## Consequences
- **A phone no longer gets its own date wheel or select sheet.** It gets the same
  panels as a desktop, which is what ADR-0012 gave up the Radix select to avoid.
- **Three new dependencies**: `@radix-ui/react-popover`, `@radix-ui/react-select` and
  `react-day-picker`, which brings `date-fns`. The page's script grows from 494 kB to
  596 kB (150 kB to 181 kB gzipped).
- **A date can no longer be typed.** Every date and time is pressed, so a date far from
  today is several presses of the month arrow.
- **"Match system" can no longer be chosen back.** Once the toggle is pressed the app
  remembers light or dark; only clearing site data returns it to following the system.
- **Times are 24-hour and step by five minutes.** A time that is not on a five, such as
  a 09:42 train, cannot be picked; one already stored is kept and shown.
- **On a short screen the date-and-time panel scrolls inside itself**, and its Done
  button can start out of sight.
- **There are five copies of the kit's code now**, and the pickers exist in two of
  them. A fix made here has to be made in the kit as well.

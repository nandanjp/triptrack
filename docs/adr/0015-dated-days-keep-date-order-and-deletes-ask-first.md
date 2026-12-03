# ADR-0015 — Dated days keep date order, names are taken once, and a delete that takes things with it asks first

**Status:** Accepted · 2026-12-03

## Context
A pass over the live site with a real trip turned up six issues (#16 to #21). Most were
plain bugs. Three needed a decision, because the code was doing what earlier decisions
said and the result was still wrong for the person using it:

- **Day order.** D3 makes `day_number` a day's identity and its date an attribute, so a
  day added last was listed last whatever its date: add 12 March and then 11 March and
  day 2 was the 12th. The date could also never be changed after the day existed.
- **Names.** Two seats could both be "Ana", and two areas could be "Lisbon" and "lisbon".
  Nothing told the Anas apart anywhere money was shown.
- **Deletes.** Every delete was one click, including the whole trip from a menu.

## Decision
- **A dated day is placed by its date.** Adding a day with a date, or giving a day a new
  one, puts it in front of the earliest-numbered day that falls later. `day_number`
  stays the identity; the server now chooses it instead of always taking the next one.
  An explicit `atDayNumber` still wins, and an undated day still goes last.
- **A day already in order does not move.** Dating the first of three undated days
  leaves it first. Only a day that its new date puts out of order is moved.
- **A date outside the trip's range is allowed and flagged**, not refused and not used to
  stretch the trip. The trip's own name, dates and currency became editable instead.
- **A name is taken once per trip, whatever its case**, for people and for areas. The
  check is in the handler; the indexes are unchanged.
- **Someone with money on the trip cannot be removed.** Their shares would have cascaded
  away and left expenses that no longer added up.
- **A delete asks first when it takes other things with it**: a trip, a day that has
  plans, a booking, an expense, a person. An empty day, an unused area and a single plan
  still go on one click.
- **Mistakes are answered in words.** A taken date, a repeated name and an amount past the
  column's range return 400 or 409 with a sentence, where they returned 500.

## Consequences
- **Undated days make "in order" a judgement.** A day dated later than everything else
  lands after any undated days at the end, not in front of them.
- **Days already out of order stay that way** until one of them is redated. There is no
  migration, and a redate moves only the day that was touched.
- **Two people who really share a name need a way to tell them apart** ("Ana K"), and
  nobody else can be called "Me" while the owner still is.
- **The name checks can lose a race.** Two identical requests at once can both pass the
  check; for areas the index then answers 500, for people both are created.
- **Removing someone now means removing their expenses first**, which is more work than
  one click and gives no list of which expenses those are.
- **Confirmation is a dialog, not an undo.** It is one more click on every confirmed
  delete, and a confirmed mistake is still permanent.
- **The open tab is in the URL hash**, so a link can point at Money. Changing only the
  hash on an open page does not switch tabs.

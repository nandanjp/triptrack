# ADR-0021 — A trip's cover photo is one of its photos, by reference

**Status:** Accepted · 2026-12-03

## Context
ADR-0016 gave a trip a drawn cover — a colour, an icon and a scenery — because photos
did not exist yet, and expected a cover photo to sit beside those drawings once they
did. Photos have landed (ADR-0018), along with pictures that belong to the trip without
being in its gallery (ADR-0020). The owner wants a trip's header to be able to show a
picture.

## Decision
- **`trips.cover_photo_id` points at a row in `photos`**, with `on delete set null`. The
  cover is chosen in the look dialog from the trip's photos, or uploaded there. An upload
  goes through the ordinary photo route with `gallery: false`, so it is resized and stored
  like any photo but does not appear among the trip's memories.
- **The upload happens on Save, not on pick**, so a picture chosen and then abandoned
  leaves nothing stored.
- **The patch checks the photo is on the same trip.** A cover from another trip would be
  served to people who cannot otherwise see it.
- **The colour, icon and scenery stay.** The icon still sits on the cover, and the colour
  and scenery come back the moment the picture is cleared or deleted.

## Consequences
- **The public link still shows the drawn cover.** Photos are served to members only, and
  making one public for the shared page would be a new kind of exposure that deserves its
  own decision.
- **Deleting the photo silently drops the cover.** The trip goes back to its scenery
  without anyone being told why; with a handful of users that is acceptable.
- **A replaced uploaded cover stays stored.** Nothing removes an out-of-gallery picture
  once nothing refers to it; the same is already true of pictures deleted from documents.
- **There is no focal point.** The picture is cropped from its centre to the band's
  shape, so the subject of a tall photo can end up cut off.

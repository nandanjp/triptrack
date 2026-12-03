# ADR-0018 — Photos are resized in the browser and kept as small files on a volume

**Status:** Accepted · 2026-12-03

## Context
Photo bytes had no home. `ARCHITECTURE.md` deferred the choice between Garage
(self-hosted S3) and a volume on the app to the photo step, with the analysis already
done: on one node neither is more durable than the other.

Since then `vault`, the photo library on the same homelab, was built on a volume:
content-addressed originals of about 24 MB each, three derivatives made by `sharp` in a
step pipeline, and a 768 Mi memory limit that follows from resizing 24 MP files. It
also measured what this document had left unverified: the Cloudflare tunnel takes
request bodies up to 100 MB.

The owner's answers settle what this app is for. Photos here **collocate a memory with
a day**; they do not replace `vault` as the archive. Only small copies are kept. Camera
JPEGs must be uploadable as well as phone photos. Photos stay off the public shared
link. Video and Live Photos are out of scope.

That first answer changes the question. If the original is thrown away after resizing,
there is no reason to send it to the server at all.

## Decision
- **No Garage.** Files on a volume, served through the app, as in `vault`.
- **The browser makes the copies.** For each chosen file it draws two JPEGs:
  a **display** copy, 1600 px on the long edge, and a **thumbnail**, 400 px high. Only
  those are uploaded. The original never leaves the device.
- **The server stores bytes and does not decode them.** It checks that each part starts
  like a JPEG and is under its cap (1 MB display, 150 KB thumbnail), then writes
  `photos/<trip_id>/<photo_id>/display.jpg` and `thumb.jpg`. No `sharp`, no pipeline, no
  processing state. "Bytes in, bytes out" in `ARCHITECTURE.md` stays true.
- **The browser reads the capture time and the location** from the original's EXIF
  before resizing, and sends them beside the copies: a local date and time, and a
  latitude and longitude where the file has them. The server puts the photo on the day
  with that date, if the trip has one; otherwise it belongs to the trip with no day.
- **Location is kept as data, not in the file.** It is stored on the photo's row, as
  `DOMAIN.md`'s `geo`, for suggesting the place a photo belongs to. The copies
  themselves carry no EXIF, because a canvas does not write any, so a served image never
  gives away where it was taken or the camera's serial number.
- **A repeat is skipped within a trip.** The browser hashes the original and sends the
  hash; `(trip_id, source_hash)` is unique. There is no "do you already hold this?"
  question across trips, which would tell one user what another had uploaded.
- **Every read checks trip membership.** `GET /api/trips/:tripId/photos/:photoId/display`
  and `/thumb`, private and cacheable for a year, since the bytes never change.
- **The volume** is a static `local` PersistentVolume at `/mnt/drive1/triptrack`, pinned
  to the node, `Retain`, declared in the chart the way `vault` declares its own. The app
  deployment gains an `fsGroup`. *(Amended when built: it stays a rolling update. The
  volume is `ReadWriteOnce`, which limits it to one node, not one pod, and both pods
  of a rollout are on the same node.)*
- **Formats.** Whatever the browser can decode is accepted. JPEG everywhere; HEIC where
  the browser has a decoder.

## Consequences
- **There is no original to go back to.** A copy cannot be regenerated larger or
  sharper later, and nothing can be downloaded at full size. The full-size file is
  wherever it was: the phone, the card, `vault`.
- **The server trusts what it is sent to be a photograph.** A member can upload any
  JPEG under the cap. Members could already write anything else on the trip.
- **Quality depends on the browser.** Each one resamples and encodes a little
  differently, and none is as good as `sharp`'s Lanczos. At 1600 px for a memory this
  should not show.
- **A phone has to decode a 24 MP camera file in a tab.** `vault` found that decoding
  such files whole stalls a page and decodes them small, a few at a time. The same care
  is needed here, and how an iPhone copes is **not measured yet**.
- **HEIC is unverified.** Safari is believed to decode it and Chrome is not; iOS is
  believed to hand a JPEG to a file input that asks for one. Both need checking on the
  owner's phone before the upload dialog is designed around either.
- **An EXIF reader is needed in the browser**, small and hand-written or a dependency,
  for the capture time and the GPS tags. A file with no capture time gets no day.
- **Location is only as good as the device.** A phone records it; the owner's camera
  mostly does not, so camera photos will have a time and no place.
- **The server takes the time and place on trust**, as it takes the image.
- **Capture time is the camera's clock.** A camera left on home time puts photos on the
  wrong day. Moving a photo to another day has to be easy.
- **The app is no longer stateless.** The volume-permission failure this repo avoided
  so far becomes possible, and two pods write to the directory at once during a
  rollout, which is safe only because every photo is written under a name of its own.
- **The directory must be made on the node by hand** before the first sync, and the
  chart names the node, as in `vault`.
- **Deleting a photo is a row and two files.** A crash between them leaves orphans, and
  nothing sweeps for them.
- **One disk, no backup.** Losing it loses the copies here and nothing else.
- **Memory and CPU on the server do not change.** The 256 Mi limit stands; with `sharp`
  it would have had to triple.

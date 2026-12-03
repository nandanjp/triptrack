# ADR-0020 — A day's and a booking's notes are one document, stored whole with a revision

**Status:** Accepted · 2026-12-03

## Context
With days and bookings given pages of their own (ADR-0019), the owner wants each to
carry what Notion would: notes, links to videos and web pages, and pictures that give
context to the places visited. `endgame` already has a Notion-style block editor on
the same kit, and the owner wants that, plus a picture block `endgame` never had.

Until now a day had a plain `notes` column that only the public link ever showed; the
interface had no way to write it.

Two questions needed answering: how a document is stored, and what a picture in one is.

**Storage.** `endgame` keeps a row per block and saves each block as it changes. That
suits one person editing alone; here several people share a trip, and per-block saves
with last-write-wins would interleave two people's edits into a page neither wrote.
Real-time collaborative editing (CRDTs, a sync server) is deferred in `DOMAIN.md` and
far heavier than a group of friends needs.

**Pictures.** The trip already keeps photos, resized in the browser (ADR-0018). But a
screenshot of a menu or a map is not a memory, and the photo pages should not fill up
with them.

## Decision
- **One `documents` row per day or per booking**, holding the whole block tree as JSON
  and a `revision`. It is read whole and saved whole, debounced while typing.
- **A save names the revision it was made on** and is refused with 409, and what is
  stored now, if that has moved on. The page then says someone else changed it and
  offers their version. Nothing is merged.
- **The block model is shared code** (`src/documents/model.ts`) and validated strictly
  on save: known kinds only, at most 2,000 blocks nested 8 deep, and every link a web or
  mail address, so a `javascript:` href cannot be stored.
- **The editor is `endgame`'s**, ported onto the kit's generic pieces (`EditableText`,
  `CommandMenu`, `HandleRow`, the tree helpers), with blocks for quotes, dividers,
  pictures, YouTube and Vimeo video, and link cards. Pasting a web address makes a link.
- **A picture is a trip photo or a web address.** One chosen or dropped in is resized
  and uploaded like any photo but marked `in_gallery = false`, so it is kept and served
  to members but not listed among the photos or placed on a day by its clock. One of
  the trip's own photos can be chosen instead. Adding the same file as a photo later
  moves it into the gallery. Its width is a share of the column, resized by dragging.
- **The kit gains `ImageBlock`**, the picture as a block: empty state, drop and paste,
  resize handles, caption slot. It holds no upload logic, so it works in any app.
- **Day notes move into documents**, a paragraph a line, by the migration. The public
  link shows a day's document, words only: no pictures, video or link cards.

## Consequences
- **Two people editing the same page at once lose work.** The second to save is told
  and shown the other version; what they typed in the meantime is not kept anywhere
  but their screen until they choose. Fine for a group planning together; wrong if a
  page is ever edited by many people at once.
- **Every save sends the whole document.** A long day is tens of kilobytes; capped at
  1 MB per request. The last save on closing a tab is sent only if it is under 64 KB,
  the browser's limit for a request that outlives the page.
- **Pictures in documents are never cleaned up.** Deleting the block leaves the photo
  stored. They count toward the volume and show in no list. A sweep would need to read
  every document; not worth it yet.
- **`trip_days.notes` is still in the table**, unread, so the pod still serving during
  the rollout keeps working. It is dropped in a later step: expand, then contract.
- **Video is embedded from YouTube's and Vimeo's own players** in a sandboxed frame.
  The page loads their scripts when a day with a video is opened; YouTube's from its
  cookie-less domain. Other sites are a link card, not an embed.
- **Link cards show what the owner typed**, not the page's title or picture: fetching
  those would mean the server requesting arbitrary addresses on someone's behalf.
- **Still no component tests in this app.** The editor was checked in a browser:
  typing, markdown shortcuts, the `/` menu, each block, resizing a picture, a conflict
  and recovering from it, and the public link.

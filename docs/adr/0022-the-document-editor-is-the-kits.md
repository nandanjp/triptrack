# ADR-0022 — The document editor is the kit's, wrapped in this app's saving

**Status:** Accepted · 2026-12-04

## Context
ADR-0020 ported `endgame`'s block editor into `web/src/editor` and gave it this app's
saving: whole documents with a revision, a 409 for a stale save, and "Show their
version". The kit (`~/projects/components/ui`, ADR-0012) has since taken that editor
in as `DocumentEditor` and `DocumentView`, and added Notion's keyboard for blocks
without words: a picture, video, link card or divider is selected by a click, the
arrows, or Backspace from the line below; Backspace or Delete removes it; Enter writes
below it. Here a picture could not be removed from the keyboard at all. The owner
wants that keyboard in every app, from one editor rather than a copy per app.

The kit's editor holds the document and reports every change as
`onChange(blocks, cause)`; saving is the owner's. Its picture block is
`{ src, ref, aspect }` where this app stores `{ photoId }` or `{ url }`, and it draws
its own picture block. At first it had no way to add this app's "From this trip"
picker; the kit then gained the options this migration asked for (notion-ui#11),
and this app uses them rather than working around their absence.

## Decision
- **The kit's editor is copied in**, in this app's paths: `web/src/editor/`
  (editor, view, block parts), `web/src/lib/{document,rich-text,rich-text-dom,tree,embed}.ts`
  and `web/src/ui/{editable-text,address-field,link-block,video-block}.tsx`. The
  app's own editor files are deleted.
- **Saving stays this app's**, in `editor/document-saver.ts` behind `TripDocument`:
  typing saves after 700 ms, other changes after 150 ms, one save in flight, each
  naming its revision, a 409 stops saving and offers their version, and the page's
  close sends the last save with keepalive. A refused save now waits for the next
  edit instead of retrying every 150 ms, which is what the banner always said.
- **Stored documents do not change.** `editor/trip-blocks.ts` converts at the
  boundary: a photo is `photoId` ↔ `ref`, with `src` its display address; a web
  picture is `url` ↔ `src`; `aspect` is not stored. A video or link card still
  waiting for its link is left out of the save, since the server takes only web
  addresses and an empty one refused the whole document.
- **"From this trip" goes through the kit's `imageExtras`** (`editor/trip-picture.tsx`):
  the picker in `more`, and a photo's thumbnail as the blurred `placeholder` while
  it loads. A picked photo is selected, as the kit's own sources leave a picture.
- **The margin controls get their full 3rem gutter.** They are 46px wide and hang
  left of each block; a Notes section pulls the editor left by 3rem to line its text
  up with the page, so the page now has 3rem of side padding from `sm` up (it was
  2.5rem), or the controls sat on the sidebar. Below `sm` there is no gutter, no
  pull and no controls, as in the kit.
- **The public link still shows words only.** The server strips pictures, video and
  link cards (`wordsOnly`, now in `src/documents/model.ts`), and the shared page
  strips them again before the kit's `DocumentView` draws the rest, in its compact
  density.
- **The kit's files are taken as they are**, import paths aside. Its copies now keep
  only web and mail links in text and make a pasted web address a link, which this
  app had added on its own.

## Consequences
- **The picker selects the picture itself.** `imageExtras`'s `set` changes the block
  but does not select it, so the picker reaches into the editor to do so; if the kit
  starts selecting on `set`, that line becomes redundant, not wrong.
- **A link pasted into text is not underlined until the line is redrawn.** The kit's
  text field styles only the links it writes, not the bare one the browser inserts.
- **The "/" menu describes a picture as the kit does** ("A picture"), not as "A
  photo, or a picture from the web". The kit's `kinds.labels` renames an entry but
  cannot change its hint; the name, "Image", was already the same.
- **An empty video or link card is not saved.** Reloading before giving it a link
  loses it. Nothing was in it.
- **A picture's shape is known only while it is being edited.** `aspect` comes with an
  upload or a pick but is not stored, so a picture loads without reserving its height,
  as before.
- **Every page is 16px narrower from `sm` up**, for the padding above, not only the
  pages with a document.
- **On a phone a block cannot be dragged or given "+" below**; its menu is gone with
  the grip. Enter, Backspace and "/" still do the work.
- **Still no component tests in this app.** The save loop and the conversion have node
  tests; the editor itself was checked in a browser.

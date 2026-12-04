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
its own picture block with no way to add this app's "From this trip" picker.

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
- **"From this trip" is kept by replacing the kit's picture block.** An extension
  registered for the type `image` is drawn in place of the kit's own; it is the kit's
  picture block, rebuilt from the parts the kit exports, with the picker in
  ImageBlock's `more` slot and the photo's thumbnail shown while it loads.
- **The margin controls get their full 3rem gutter.** They are 46px wide and hang
  left of each block; a Notes section pulls the editor left by 3rem to line its text
  up with the page, so the page now has 3rem of side padding from `sm` up (it was
  2.5rem), or the controls sat on the sidebar. Below `sm` there is no gutter, no
  pull and no controls, as in the kit.
- **The public link still shows words only.** The server strips pictures, video and
  link cards (`wordsOnly`, now in `src/documents/model.ts`), and the shared page
  strips them again before the kit's `DocumentView` draws the rest.
- **Two things the kit's copy lacks are kept here**: a link is written and read back
  only when it is a web or mail address, and pasting a web address makes a link.

## Consequences
- **Overriding the picture block leans on an unpromised detail**: the kit draws an
  extension before its own block of the same type. If the kit changes that, the
  picker disappears without an error. The kit should take a way to pass `more`.
- **Our copy of the kit's files differs from the kit's** in `rich-text-dom.ts` and
  `editable-text.tsx` (the two additions above). Copying a newer kit over them
  drops both unless they are carried across, and nothing checks.
- **The "/" menu describes a picture as the kit does** ("A picture"), not as "A
  photo, or a picture from the web"; the kit's built-in entries cannot be relabelled.
- **An empty video or link card is not saved.** Reloading before giving it a link
  loses it. Nothing was in it.
- **The shared page draws documents in the kit's reading style**: a heading is now
  larger than the day's own label, and a quote larger than the text around it. The
  kit's view has no denser size for a document shown inside a list.
- **A picture's shape is known only while it is being edited.** `aspect` comes with an
  upload or a pick but is not stored, so a picture loads without reserving its height,
  as before.
- **Every page is 16px narrower from `sm` up**, for the padding above, not only the
  pages with a document.
- **On a phone a block cannot be dragged or given "+" below**; its menu is gone with
  the grip. Enter, Backspace and "/" still do the work.
- **Still no component tests in this app.** The save loop and the conversion have node
  tests; the editor itself was checked in a browser.

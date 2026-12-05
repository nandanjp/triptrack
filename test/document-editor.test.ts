import { test, mock } from "node:test";
import assert from "node:assert/strict";
import type { Block } from "../src/documents/model.ts";
import { fromKit, toKit } from "../web/src/editor/trip-blocks.ts";
import { documentSaver, TYPING_DELAY_MS, CHANGE_DELAY_MS, type DocumentSaveState } from "../web/src/editor/document-saver.ts";

/* The two boundaries between the kit's editor and a trip's stored documents
   (ADR-0022): the picture's shape, and the save loop of ADR-0020. */

const PHOTO = "0b6f2f1e-3c4d-4e5f-8a9b-0c1d2e3f4a5b";
const src = (id: string) => `/api/trips/t/photos/${id}/display`;

const stored: Block[] = [
  { id: 1, type: "paragraph", text: [{ text: "Morning in " }, { text: "Seoul", bold: true }] },
  { id: 2, type: "image", photoId: PHOTO, caption: [{ text: "The palace" }], width: 0.6 },
  { id: 3, type: "image", url: "https://example.com/map.png", caption: [], width: 1 },
  { id: 4, type: "image", caption: [], width: 1 },
  {
    id: 5,
    type: "bullet",
    text: [{ text: "Lunch" }],
    children: [{ id: 6, type: "check", checked: true, text: [], children: [] }],
  },
  { id: 7, type: "video", url: "https://youtu.be/dQw4w9WgXcQ", caption: [] },
  { id: 8, type: "bookmark", url: "https://example.com", title: "" },
  { id: 9, type: "divider" },
];

test("a trip photo is the kit's src and ref, a web picture its src, and nothing else changes", () => {
  const kit = toKit(stored, src);
  assert.deepEqual(kit[1], { id: 2, type: "image", src: src(PHOTO), ref: PHOTO, caption: [{ text: "The palace" }], width: 0.6 });
  assert.deepEqual(kit[2], { id: 3, type: "image", src: "https://example.com/map.png", caption: [], width: 1 });
  assert.deepEqual(kit[3], stored[3]);
  assert.deepEqual(kit[4], stored[4]);
});

test("a document goes through the editor and back unchanged", () => {
  assert.deepEqual(fromKit(toKit(stored, src)), stored);
});

test("a video or link card still waiting for its link is not saved, at any depth", () => {
  const back = fromKit([
    { id: 1, type: "video", url: "", caption: [] },
    { id: 2, type: "bullet", text: [], children: [{ id: 3, type: "bookmark", url: "", title: "" }] },
    { id: 4, type: "bookmark", url: "https://example.com", title: "" },
  ]);
  assert.deepEqual(back, [
    { id: 2, type: "bullet", text: [], children: [] },
    { id: 4, type: "bookmark", url: "https://example.com", title: "" },
  ]);
});

test("what the editor adds is stored as the server takes it", () => {
  const back = fromKit([
    // Uploaded or picked: a ref, and an aspect the server does not keep.
    { id: 1, type: "image", src: src(PHOTO), ref: PHOTO, aspect: 1.5, caption: [], width: 1 },
    // A link given in place of an upload leaves ref undefined, not absent.
    { id: 2, type: "image", src: "https://example.com/a.jpg", ref: undefined, aspect: undefined, caption: [], width: 1 },
    { id: 3, type: "bullet", text: [], children: [{ id: 4, type: "image", src: src(PHOTO), ref: PHOTO, caption: [], width: 1 }] },
  ]);
  assert.deepEqual(JSON.parse(JSON.stringify(back)), [
    { id: 1, type: "image", photoId: PHOTO, caption: [], width: 1 },
    { id: 2, type: "image", url: "https://example.com/a.jpg", caption: [], width: 1 },
    { id: 3, type: "bullet", text: [], children: [{ id: 4, type: "image", photoId: PHOTO, caption: [], width: 1 }] },
  ]);
});

/** A fake server: answers each PUT with the next status, recording what was sent. */
function server(statuses: number[]) {
  const sent: { blocks: Block[]; revision: number; keepalive: boolean }[] = [];
  let revision = 0;
  const send = (async (_url: string, init: RequestInit) => {
    const body = JSON.parse(String(init.body)) as { blocks: Block[]; revision: number };
    sent.push({ ...body, keepalive: init.keepalive === true });
    const status = statuses.shift() ?? 200;
    if (status === 200) revision = body.revision + 1;
    const answer = status === 409 ? { blocks: [para(99)], revision: 7 } : status === 200 ? { blocks: body.blocks, revision } : { error: "no" };
    return new Response(JSON.stringify(answer), { status });
  }) as typeof fetch;
  return { send, sent };
}

const para = (id: number): Block => ({ id, type: "paragraph", text: [{ text: `line ${id}` }] });
const settle = () => new Promise((resolve) => setImmediate(resolve));

function saver(statuses: number[] = []) {
  const { send, sent } = server(statuses);
  const states: DocumentSaveState["kind"][] = [];
  let last: DocumentSaveState | undefined;
  const s = documentSaver({ url: "/doc", revision: 0, send, onState: (st) => (states.push(st.kind), (last = st)) });
  return { s, sent, states, last: () => last };
}

test("typing waits for a pause, a change of structure saves soon, and each save names the revision before it", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const { s, sent } = saver();
  s.change([para(1)], "typing");
  t.mock.timers.tick(TYPING_DELAY_MS - 1);
  assert.equal(sent.length, 0);
  s.change([para(1), para(2)], "typing");
  t.mock.timers.tick(TYPING_DELAY_MS - 1);
  assert.equal(sent.length, 0, "more typing pushes the save back");
  t.mock.timers.tick(1);
  await settle();
  assert.deepEqual(sent.map((x) => [x.blocks.length, x.revision]), [[2, 0]]);

  s.change([para(1)], "change");
  t.mock.timers.tick(CHANGE_DELAY_MS);
  await settle();
  assert.deepEqual(sent.map((x) => x.revision), [0, 1]);
});

test("one save at a time: what changes while one is in flight goes next, whole", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const { s, sent } = saver();
  s.change([para(1)], "change");
  t.mock.timers.tick(CHANGE_DELAY_MS);
  // The first save is in flight; these arrive before it answers.
  s.change([para(1), para(2)], "change");
  s.change([para(1), para(2), para(3)], "change");
  t.mock.timers.tick(CHANGE_DELAY_MS);
  assert.equal(sent.length, 1);
  await settle();
  t.mock.timers.tick(CHANGE_DELAY_MS);
  await settle();
  assert.deepEqual(sent.map((x) => [x.blocks.length, x.revision]), [[1, 0], [3, 1]]);
});

test("a stale save stops saving and hands over their version", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const { s, sent, last } = saver([409]);
  s.change([para(1)], "change");
  t.mock.timers.tick(CHANGE_DELAY_MS);
  await settle();
  assert.deepEqual(last(), { kind: "conflict", blocks: [para(99)], revision: 7 });
  s.change([para(1), para(2)], "change");
  t.mock.timers.tick(CHANGE_DELAY_MS);
  await settle();
  await s.flush(true);
  assert.equal(sent.length, 1, "nothing more is sent over their version");
});

test("a refused save waits for the next edit rather than retrying on its own", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const { s, sent, states } = saver([400]);
  s.change([para(1)], "change");
  t.mock.timers.tick(CHANGE_DELAY_MS);
  await settle();
  t.mock.timers.tick(CHANGE_DELAY_MS * 10);
  await settle();
  assert.equal(sent.length, 1);
  assert.deepEqual(states, ["saving", "failed"]);
  s.change([para(1), para(2)], "typing");
  t.mock.timers.tick(TYPING_DELAY_MS);
  await settle();
  assert.deepEqual(sent.map((x) => x.blocks.length), [1, 2]);
});

test("closing the page sends what is unsaved at once, with keepalive, and nothing when all is saved", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const { s, sent } = saver();
  await s.flush(true);
  assert.equal(sent.length, 0);
  s.change([para(1)], "typing");
  await s.flush(true);
  assert.deepEqual(sent.map((x) => x.keepalive), [true]);
  t.mock.timers.tick(TYPING_DELAY_MS);
  await settle();
  assert.equal(sent.length, 1, "the pending pause does not save it twice");
});

test("a last save too big for keepalive is not attempted on close", async () => {
  const { s, sent } = saver();
  s.change([{ id: 1, type: "paragraph", text: [{ text: "x".repeat(70_000) }] }], "typing");
  await s.flush(true);
  assert.equal(sent.length, 0);
});

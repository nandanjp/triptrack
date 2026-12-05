import { test, after } from "node:test";
import assert from "node:assert/strict";

const hasDb = process.env.DATABASE_URL !== undefined;
const needsDb = hasDb ? {} : { skip: "DATABASE_URL not set" };
process.env.SESSION_SECRET ??= "test-secret-not-used-in-production";

const h = await import("./helpers.ts");
const { app, authed } = h;
const { videoEmbed } = await import("@kujoforall/paper-ui/lib/embed");

after(async () => {
  if (!hasDb) return;
  const { closeDb } = await import("../src/db/client.ts");
  await closeDb();
});

type Doc = { blocks: unknown[]; revision: number; error?: string };
const send = (cookie: string, method: string, path: string, body?: unknown) => app().request(path, authed(cookie, method, body));
const read = async (res: Response) => ({ status: res.status, ...((await res.json()) as Doc) });
const para = (id: number, text: string) => ({ id, type: "paragraph", text: [{ text }] });

async function tripWithDay(name = "Korea") {
  const me = await h.signUp();
  const tripId = await h.createTrip(me, name);
  const day = (await (await send(me.cookie, "POST", `/api/trips/${tripId}/days`, { date: "2027-04-12" })).json()) as { id: string };
  return { me, tripId, dayId: day.id, path: `/api/trips/${tripId}/days/${day.id}/document` };
}

test("a day nobody has written about has an empty document at revision 0", needsDb, async () => {
  const { me, path } = await tripWithDay();
  assert.deepEqual(await read(await send(me.cookie, "GET", path)), { status: 200, blocks: [], revision: 0 });
});

test("each save moves the revision on, and reads back what was saved", needsDb, async () => {
  const { me, path } = await tripWithDay();
  const first = await read(await send(me.cookie, "PUT", path, { revision: 0, blocks: [para(1, "Gyeongbokgung at opening")] }));
  assert.equal(first.status, 200);
  assert.equal(first.revision, 1);

  const second = await read(await send(me.cookie, "PUT", path, { revision: 1, blocks: [para(1, "Gyeongbokgung at opening"), { id: 2, type: "divider" }] }));
  assert.equal(second.revision, 2);
  assert.deepEqual((await read(await send(me.cookie, "GET", path))).blocks, [para(1, "Gyeongbokgung at opening"), { id: 2, type: "divider" }]);
});

test("a save made on a stale revision is refused with what is stored now", needsDb, async () => {
  const { me, path } = await tripWithDay();
  await send(me.cookie, "PUT", path, { revision: 0, blocks: [para(1, "mine")] });
  await send(me.cookie, "PUT", path, { revision: 1, blocks: [para(1, "theirs")] });

  const stale = await read(await send(me.cookie, "PUT", path, { revision: 1, blocks: [para(1, "mine again")] }));
  assert.equal(stale.status, 409);
  assert.equal(stale.revision, 2);
  assert.deepEqual(stale.blocks, [para(1, "theirs")]);

  // Two first saves race: one makes the document, the other is told so.
  const { me: other, path: fresh } = await tripWithDay();
  await send(other.cookie, "PUT", fresh, { revision: 0, blocks: [para(1, "first")] });
  assert.equal((await send(other.cookie, "PUT", fresh, { revision: 0, blocks: [para(1, "second")] })).status, 409);
});

test("a booking has a document of its own", needsDb, async () => {
  const { me, tripId } = await tripWithDay();
  const booking = (await (await send(me.cookie, "POST", `/api/trips/${tripId}/bookings`, { kind: "lodging", title: "Hongdae flat", startsAt: "2027-04-12T15:00:00Z" })).json()) as { id: string };
  const path = `/api/trips/${tripId}/bookings/${booking.id}/document`;
  assert.equal((await read(await send(me.cookie, "PUT", path, { revision: 0, blocks: [para(1, "Door code is in the app")] }))).revision, 1);
  assert.equal((await read(await send(me.cookie, "GET", path))).blocks.length, 1);
});

test("only members read or write a document, and a day of another trip is not found", needsDb, async () => {
  const { me, path } = await tripWithDay();
  const stranger = await h.signUp();
  assert.equal((await send(stranger.cookie, "GET", path)).status, 404);
  assert.equal((await send(stranger.cookie, "PUT", path, { revision: 0, blocks: [] })).status, 404);

  const elsewhere = await tripWithDay("Japan");
  const crossed = path.replace(/days\/[^/]+/, `days/${elsewhere.dayId}`);
  assert.equal((await send(me.cookie, "GET", crossed)).status, 404);
});

test("a link that is not a web or mail address is refused, at any depth", needsDb, async () => {
  const { me, path } = await tripWithDay();
  const bad = [
    [{ id: 1, type: "paragraph", text: [{ text: "click", href: "javascript:alert(1)" }] }],
    [{ id: 1, type: "bookmark", url: "data:text/html,hi", title: "" }],
    [{ id: 1, type: "bullet", text: [], children: [{ id: 2, type: "video", url: "javascript:void 0", caption: [] }] }],
    [{ id: 1, type: "image", photoId: crypto.randomUUID(), url: "https://example.com/a.jpg", caption: [], width: 1 }],
    [{ id: 1, type: "paragraph", text: [], extra: "not in the model" }],
  ];
  for (const blocks of bad) assert.equal((await send(me.cookie, "PUT", path, { revision: 0, blocks })).status, 400, JSON.stringify(blocks));
  assert.equal((await send(me.cookie, "PUT", path, { revision: 0, blocks: [{ id: 1, type: "paragraph", text: [{ text: "write", href: "mailto:a@example.com" }] }] })).status, 200);
});

test("deleting a day takes its document with it", needsDb, async () => {
  const { me, tripId, dayId, path } = await tripWithDay();
  await send(me.cookie, "PUT", path, { revision: 0, blocks: [para(1, "gone soon")] });
  assert.equal((await send(me.cookie, "DELETE", `/api/trips/${tripId}/days/${dayId}`)).status, 204);
  assert.equal((await send(me.cookie, "GET", path)).status, 404);
});

test("the kit's toggle, callout, code and table are stored and read back", needsDb, async () => {
  const { me, path } = await tripWithDay();
  const blocks = [
    { id: 1, type: "toggle", text: [{ text: "Packing" }], children: [para(2, "Adapter"), { id: 3, type: "toggle", text: [{ text: "Inside" }], children: [] }] },
    { id: 4, type: "callout", text: [{ text: "Closed on Mondays" }], icon: "💡", color: "yellow" },
    { id: 5, type: "code", code: "T-money: 1234 5678", language: "Plain text" },
    // A cell is rich text; one saved before that is a plain string, and is still kept.
    { id: 6, type: "table", header: true, rows: [[[{ text: "Day" }], [{ text: "Where", bold: true }]], ["1", [{ text: "Seoul", href: "https://example.com" }]]] },
  ];
  assert.equal((await send(me.cookie, "PUT", path, { revision: 0, blocks })).status, 200);
  assert.deepEqual((await read(await send(me.cookie, "GET", path))).blocks, blocks);
});

test("a callout in a colour the kit does not have, a table with no rows or a toggle without its children is refused", needsDb, async () => {
  const { me, path } = await tripWithDay();
  for (const bad of [
    { id: 1, type: "callout", text: [], icon: "💡", color: "teal" },
    { id: 1, type: "table", header: true, rows: [] },
    { id: 1, type: "toggle", text: [] },
    { id: 1, type: "code", code: "x", language: "" },
  ]) {
    assert.equal((await send(me.cookie, "PUT", path, { revision: 0, blocks: [bad] })).status, 400, JSON.stringify(bad));
  }
});

test("a public link shows a toggle's words, a callout, code and a table, and still no pictures", async () => {
  const { wordsOnly } = await import("../src/documents/model.ts");
  const picture = { id: 3, type: "image" as const, url: "https://example.com/a.jpg", caption: [], width: 1 };
  const shown = wordsOnly([
    { id: 1, type: "toggle", text: [{ text: "Packing" }], children: [para(2, "Adapter") as never, picture] },
    { id: 4, type: "callout", text: [{ text: "Closed on Mondays" }], icon: "💡", color: "yellow" },
    { id: 5, type: "code", code: "x", language: "Plain text" },
    { id: 6, type: "table", header: false, rows: [["a"]] },
  ]);
  assert.deepEqual(
    shown.map((b) => b.type),
    ["toggle", "callout", "code", "table"],
  );
  assert.deepEqual((shown[0] as { children: { type: string }[] }).children.map((c) => c.type), ["paragraph"]);
});

test("video links embed from YouTube and Vimeo, and nothing else", () => {
  assert.equal(videoEmbed("https://youtu.be/dQw4w9WgXcQ?t=1m30s"), "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?start=90");
  assert.equal(videoEmbed("https://www.youtube.com/watch?v=dQw4w9WgXcQ"), "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ");
  assert.equal(videoEmbed("https://youtu.be/dQw4w9WgXcQ"), "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ");
  assert.equal(videoEmbed("https://youtube.com/shorts/abc_123"), "https://www.youtube-nocookie.com/embed/abc_123");
  assert.equal(videoEmbed("https://vimeo.com/76979871"), "https://player.vimeo.com/video/76979871?dnt=1");
  assert.equal(videoEmbed("https://example.com/watch?v=1"), null);
  assert.equal(videoEmbed("not a url"), null);
});

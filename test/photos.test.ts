import { test, after } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

const hasDb = process.env.DATABASE_URL !== undefined;
const needsDb = hasDb ? {} : { skip: "DATABASE_URL not set" };
process.env.SESSION_SECRET ??= "test-secret-not-used-in-production";
// A directory of its own, so the tests never touch photos added in dev.
const dir = await mkdtemp(join(tmpdir(), "triptrack-photos-"));
process.env.PHOTO_DIR = dir;

const h = await import("./helpers.ts");
const { app, authed } = h;
const { MAX_DISPLAY_BYTES } = await import("../src/photos/routes.ts");

after(async () => {
  await rm(dir, { recursive: true, force: true });
  if (!hasDb) return;
  const { closeDb } = await import("../src/db/client.ts");
  await closeDb();
});

const jpeg = (size: number, fill = 7) => {
  const bytes = new Uint8Array(size).fill(fill);
  bytes.set([0xff, 0xd8, 0xff]);
  return bytes;
};

const hash = (seed: string) => seed.repeat(64).slice(0, 64);

type Photo = { id: string; dayId: string | null; entryId: string | null; takenAt: string | null; lat: number | null; duplicate?: boolean };

function upload(cookie: string, tripId: string, facts: object, parts: { display?: Uint8Array; thumb?: Uint8Array } = {}) {
  const form = new FormData();
  form.set("facts", JSON.stringify({ width: 1600, height: 1200, ...facts }));
  form.set("display", new File([(parts.display ?? jpeg(2000)) as BlobPart], "display.jpg", { type: "image/jpeg" }));
  form.set("thumb", new File([(parts.thumb ?? jpeg(500)) as BlobPart], "thumb.jpg", { type: "image/jpeg" }));
  return app().request(`/api/trips/${tripId}/photos`, { method: "POST", headers: { cookie }, body: form });
}

const addDay = async (cookie: string, tripId: string, date: string) =>
  ((await (await app().request(`/api/trips/${tripId}/days`, authed(cookie, "POST", { date }))).json()) as { id: string }).id;

test("a photo lands on the day it was taken, keeps its position, and reads back byte for byte", needsDb, async () => {
  const me = await h.signUp();
  const tripId = await h.createTrip(me);
  const dayId = await addDay(me.cookie, tripId, "2026-12-28");

  const display = jpeg(3000, 42);
  const res = await upload(me.cookie, tripId, { sourceHash: hash("a"), takenAt: "2026-12-28T09:30:15", lat: 37.56, lng: 126.98 }, { display });
  assert.equal(res.status, 201);
  const photo = (await res.json()) as Photo;
  assert.equal(photo.dayId, dayId);
  assert.equal(photo.takenAt, "2026-12-28T09:30:15");
  assert.equal(photo.lat, 37.56);

  const read = await app().request(`/api/trips/${tripId}/photos/${photo.id}/display`, authed(me.cookie));
  assert.equal(read.status, 200);
  assert.equal(read.headers.get("content-type"), "image/jpeg");
  assert.match(read.headers.get("cache-control") ?? "", /private/);
  assert.deepEqual(new Uint8Array(await read.arrayBuffer()), display);

  const list = (await (await app().request(`/api/trips/${tripId}/photos`, authed(me.cookie))).json()) as Photo[];
  assert.deepEqual(list.map((p) => p.id), [photo.id]);
});

test("a photo taken on no day of the trip belongs to the trip, and a day named outright wins", needsDb, async () => {
  const me = await h.signUp();
  const tripId = await h.createTrip(me);
  const dayId = await addDay(me.cookie, tripId, "2026-12-28");

  const loose = (await (await upload(me.cookie, tripId, { sourceHash: hash("b"), takenAt: "2025-01-01T00:00:00" })).json()) as Photo;
  assert.equal(loose.dayId, null);

  const placed = (await (await upload(me.cookie, tripId, { sourceHash: hash("c"), takenAt: "2025-01-01T00:00:00", dayId })).json()) as Photo;
  assert.equal(placed.dayId, dayId);
});

test("the same file twice is one photo, within a trip and not across them", needsDb, async () => {
  const me = await h.signUp();
  const tripId = await h.createTrip(me);
  const other = await h.createTrip(me, "Japan");

  const first = (await (await upload(me.cookie, tripId, { sourceHash: hash("d") })).json()) as Photo;
  const again = await upload(me.cookie, tripId, { sourceHash: hash("d") });
  assert.equal(again.status, 200);
  const repeat = (await again.json()) as Photo;
  assert.equal(repeat.id, first.id);
  assert.equal(repeat.duplicate, true);
  assert.equal((await readdir(join(dir, tripId))).length, 1, "the repeat stored nothing");

  assert.equal((await upload(me.cookie, other, { sourceHash: hash("d") })).status, 201);
});

test("what is not a small JPEG is refused", needsDb, async () => {
  const me = await h.signUp();
  const tripId = await h.createTrip(me);
  const facts = { sourceHash: hash("e") };

  const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0, 0, 0, 0]);
  assert.equal((await upload(me.cookie, tripId, facts, { display: png })).status, 400);
  assert.equal((await upload(me.cookie, tripId, facts, { thumb: png })).status, 400);
  assert.equal((await upload(me.cookie, tripId, facts, { thumb: jpeg(200_000) })).status, 400);
  assert.ok([400, 413].includes((await upload(me.cookie, tripId, facts, { display: jpeg(MAX_DISPLAY_BYTES + 1) })).status));
  assert.equal((await upload(me.cookie, tripId, { sourceHash: "not-a-hash" })).status, 400);
  assert.equal((await upload(me.cookie, tripId, { ...facts, lat: 10 })).status, 400);
  assert.equal((await upload(me.cookie, tripId, { ...facts, takenAt: "yesterday" })).status, 400);

  const list = (await (await app().request(`/api/trips/${tripId}/photos`, authed(me.cookie))).json()) as Photo[];
  assert.equal(list.length, 0);
});

test("only people on the trip can add, list or read its photos", needsDb, async () => {
  const me = await h.signUp();
  const stranger = await h.signUp();
  const tripId = await h.createTrip(me);
  const photo = (await (await upload(me.cookie, tripId, { sourceHash: hash("f") })).json()) as Photo;

  assert.equal((await app().request(`/api/trips/${tripId}/photos`, authed(stranger.cookie))).status, 404);
  assert.equal((await app().request(`/api/trips/${tripId}/photos/${photo.id}/display`, authed(stranger.cookie))).status, 404);
  assert.equal((await app().request(`/api/trips/${tripId}/photos/${photo.id}/thumb`, authed(stranger.cookie))).status, 404);
  assert.equal((await upload(stranger.cookie, tripId, { sourceHash: hash("0") })).status, 404);
  assert.equal((await app().request(`/api/trips/${tripId}/photos/${photo.id}/display`)).status, 401);

  // A photo is reached through its own trip only, even by someone on another.
  const theirs = await h.createTrip(stranger);
  assert.equal((await app().request(`/api/trips/${theirs}/photos/${photo.id}/display`, authed(stranger.cookie))).status, 404);
  assert.equal((await app().request(`/api/trips/${tripId}/photos/..%2F..%2Fetc/display`, authed(me.cookie))).status, 404);
});

test("a photo moves between days and plans, and going with a plan puts it on that plan's day", needsDb, async () => {
  const me = await h.signUp();
  const tripId = await h.createTrip(me);
  const first = await addDay(me.cookie, tripId, "2026-12-28");
  const second = await addDay(me.cookie, tripId, "2026-12-29");
  const entry = (await (
    await app().request(`/api/trips/${tripId}/days/${second}/entries`, authed(me.cookie, "POST", { kind: "meal", title: "Bibimbap" }))
  ).json()) as { id: string };

  const photo = (await (await upload(me.cookie, tripId, { sourceHash: hash("1"), dayId: first })).json()) as Photo;
  const patch = async (body: object) =>
    (await (await app().request(`/api/trips/${tripId}/photos/${photo.id}`, authed(me.cookie, "PATCH", body))).json()) as Photo;

  const withPlan = await patch({ entryId: entry.id });
  assert.deepEqual([withPlan.dayId, withPlan.entryId], [second, entry.id]);

  const movedBack = await patch({ dayId: first });
  assert.deepEqual([movedBack.dayId, movedBack.entryId], [first, null]);

  const loose = await patch({ dayId: null });
  assert.equal(loose.dayId, null);

  // Deleting the day leaves the photo on the trip rather than taking it along.
  await patch({ dayId: second });
  await app().request(`/api/trips/${tripId}/days/${second}`, authed(me.cookie, "DELETE"));
  const [after] = (await (await app().request(`/api/trips/${tripId}/photos`, authed(me.cookie))).json()) as Photo[];
  assert.deepEqual([after?.dayId, after?.entryId], [null, null]);
});

test("deleting a photo, and deleting a trip, removes the files", needsDb, async () => {
  const me = await h.signUp();
  const tripId = await h.createTrip(me);
  const one = (await (await upload(me.cookie, tripId, { sourceHash: hash("2") })).json()) as Photo;
  await upload(me.cookie, tripId, { sourceHash: hash("3") });
  assert.equal((await readdir(join(dir, tripId))).length, 2);

  assert.equal((await app().request(`/api/trips/${tripId}/photos/${one.id}`, authed(me.cookie, "DELETE"))).status, 204);
  assert.equal((await readdir(join(dir, tripId))).length, 1);
  assert.equal((await app().request(`/api/trips/${tripId}/photos/${one.id}/thumb`, authed(me.cookie))).status, 404);

  assert.equal((await app().request(`/api/trips/${tripId}`, authed(me.cookie, "DELETE"))).status, 204);
  await assert.rejects(readdir(join(dir, tripId)));
});

test("a picture put in a document is kept but not listed, until it is added as a photo", needsDb, async () => {
  const me = await h.signUp();
  const tripId = await h.createTrip(me);
  const dayId = await addDay(me.cookie, tripId, "2027-04-12");

  const res = await upload(me.cookie, tripId, { sourceHash: hash("d"), takenAt: "2027-04-12T09:00:00", gallery: false });
  assert.equal(res.status, 201);
  const picture = (await res.json()) as Photo;
  // Not placed on a day by its clock, and not among the trip's photos.
  assert.equal(picture.dayId, null);
  assert.equal((await app().request(`/api/trips/${tripId}/photos/${picture.id}/display`, authed(me.cookie))).status, 200);
  const list = async () => ((await (await app().request(`/api/trips/${tripId}/photos`, authed(me.cookie))).json()) as Photo[]).map((p) => p.id);
  assert.deepEqual(await list(), []);

  // The same file added from a day becomes one of the photos, on that day.
  const again = (await (await upload(me.cookie, tripId, { sourceHash: hash("d"), dayId })).json()) as Photo;
  assert.equal(again.id, picture.id);
  assert.equal(again.dayId, dayId);
  assert.deepEqual(await list(), [picture.id]);
});

test("a trip's cover can be one of its photos, and goes back to the drawing when that photo does", needsDb, async () => {
  const me = await h.signUp();
  const tripId = await h.createTrip(me);
  const other = await h.createTrip(me);
  const cover = (await (await upload(me.cookie, tripId, { sourceHash: hash("e"), gallery: false })).json()) as Photo;
  const elsewhere = (await (await upload(me.cookie, other, { sourceHash: hash("e") })).json()) as Photo;

  const patch = (coverPhotoId: string | null) => app().request(`/api/trips/${tripId}`, authed(me.cookie, "PATCH", { coverPhotoId }));
  const coverOf = async () => ((await (await app().request(`/api/trips/${tripId}`, authed(me.cookie))).json()) as { coverPhotoId: string | null }).coverPhotoId;

  assert.equal((await patch(elsewhere.id)).status, 400);
  assert.equal((await patch(cover.id)).status, 200);
  assert.equal(await coverOf(), cover.id);

  assert.equal((await app().request(`/api/trips/${tripId}/photos/${cover.id}`, authed(me.cookie, "DELETE"))).status, 204);
  assert.equal(await coverOf(), null);

  // A trip with a cover still deletes cleanly.
  const again = (await (await upload(me.cookie, tripId, { sourceHash: hash("f") })).json()) as Photo;
  await patch(again.id);
  assert.equal((await app().request(`/api/trips/${tripId}`, authed(me.cookie, "DELETE"))).status, 204);
});

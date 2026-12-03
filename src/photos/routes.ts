import { and, asc, eq, sql } from "drizzle-orm";
import { Hono, type Context } from "hono";
import { bodyLimit } from "hono/body-limit";
import { z } from "zod";
import { requireSession, type AuthenticatedEnv } from "../auth/session.ts";
import { getDb } from "../db/client.ts";
import { isUniqueViolation } from "../db/errors.ts";
import { dayEntries, photos, tripDays } from "../db/schema.ts";
import { jsonBody } from "../http/validate.ts";
import { membershipFor, tripNotFound, type Membership } from "../trips/authorize.ts";
import { readPhoto, removePhoto, savePhoto } from "./store.ts";

/**
 * The browser resizes before it uploads (ADR-0018), so these are ceilings on
 * what a correct client sends, with room to spare, not sizes to aim for.
 */
export const MAX_DISPLAY_BYTES = 1_048_576;
export const MAX_THUMB_BYTES = 153_600;
/** Both copies, the facts about them, and multipart's own overhead. */
const MAX_UPLOAD_BYTES = MAX_DISPLAY_BYTES + MAX_THUMB_BYTES + 16_384;

const uuid = z.string().uuid();

const facts = z
  .object({
    sourceHash: z.string().regex(/^[0-9a-f]{64}$/, "expected a SHA-256 in hex"),
    takenAt: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/, "expected YYYY-MM-DDTHH:MM:SS")
      .nullish(),
    lat: z.number().min(-90).max(90).nullish(),
    lng: z.number().min(-180).max(180).nullish(),
    width: z.number().int().min(1).max(10_000),
    height: z.number().int().min(1).max(10_000),
    /** Given when the photo is added from a day, which outranks the camera's clock. */
    dayId: uuid.nullish(),
    /**
     * False for a picture put into a document: it is kept and served like any
     * photo but is not one of the trip's, so it is not listed or placed on a day
     * by its clock.
     */
    gallery: z.boolean().optional(),
  })
  .refine((v) => (v.lat == null) === (v.lng == null), "lat and lng come together or not at all");

const patchPhoto = z
  .object({ dayId: uuid.nullable().optional(), entryId: uuid.nullable().optional() })
  .refine((v) => Object.keys(v).length > 0, { message: "nothing to update" });

async function memberOf(c: Context<AuthenticatedEnv>): Promise<{ tripId: string; membership: Membership } | undefined> {
  const tripId = c.req.param("tripId");
  if (tripId === undefined || !uuid.safeParse(tripId).success) return undefined;

  const membership = await membershipFor(tripId, c.get("userId"));
  return membership === undefined ? undefined : { tripId, membership };
}

const photoOnTrip = async (photoId: string, tripId: string) => {
  if (!uuid.safeParse(photoId).success) return undefined;
  const [row] = await getDb()
    .select()
    .from(photos)
    .where(and(eq(photos.id, photoId), eq(photos.tripId, tripId)))
    .limit(1);
  return row;
};

const dayOnTrip = async (dayId: string, tripId: string): Promise<boolean> => {
  const [row] = await getDb()
    .select({ id: tripDays.id })
    .from(tripDays)
    .where(and(eq(tripDays.id, dayId), eq(tripDays.tripId, tripId)))
    .limit(1);
  return row !== undefined;
};

/** A JPEG begins FF D8 FF. The server looks no further into the image than that. */
const looksLikeJpeg = (bytes: Uint8Array): boolean => bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;

async function filePart(value: unknown, name: string, max: number): Promise<Uint8Array | string> {
  if (!(value instanceof File)) return `${name}: expected a file`;
  if (value.size > max) return `${name}: larger than ${max} bytes`;
  const bytes = new Uint8Array(await value.arrayBuffer());
  return looksLikeJpeg(bytes) ? bytes : `${name}: not a JPEG`;
}

const notFound = (c: Context) => c.json({ error: "photo not found" }, 404);

export const photoRoutes = new Hono<AuthenticatedEnv>()
  .use("*", requireSession())

  .get("/:tripId/photos", async (c) => {
    const member = await memberOf(c);
    if (member === undefined) return tripNotFound(c);

    const rows = await getDb()
      .select()
      .from(photos)
      .where(and(eq(photos.tripId, member.tripId), eq(photos.inGallery, true)))
      // In the order they were taken; the ones with no time, in the order they arrived.
      .orderBy(sql`${photos.takenAt} asc nulls last`, asc(photos.createdAt));

    return c.json(rows);
  })

  .post(
    "/:tripId/photos",
    bodyLimit({ maxSize: MAX_UPLOAD_BYTES, onError: (c) => c.json({ error: "that upload is too large" }, 413) }),
    async (c) => {
      const member = await memberOf(c);
      if (member === undefined) return tripNotFound(c);
      const { tripId, membership } = member;

      const form = await c.req.parseBody().catch(() => undefined);
      if (form === undefined) return c.json({ error: "expected a multipart form" }, 400);

      let stated: unknown;
      try {
        stated = JSON.parse(typeof form.facts === "string" ? form.facts : "");
      } catch {
        return c.json({ error: "facts: expected JSON" }, 400);
      }
      const parsed = facts.safeParse(stated);
      if (!parsed.success) {
        const [issue] = parsed.error.issues;
        return c.json({ error: `facts: ${issue?.message ?? "invalid"}` }, 400);
      }
      const input = parsed.data;

      const display = await filePart(form.display, "display", MAX_DISPLAY_BYTES);
      if (typeof display === "string") return c.json({ error: display }, 400);
      const thumb = await filePart(form.thumb, "thumb", MAX_THUMB_BYTES);
      if (typeof thumb === "string") return c.json({ error: thumb }, 400);

      const alreadyHere = async () => {
        const [row] = await getDb()
          .select()
          .from(photos)
          .where(and(eq(photos.tripId, tripId), eq(photos.sourceHash, input.sourceHash)))
          .limit(1);
        return row;
      };

      // The same file dropped twice is one photo. Answered as a success, since
      // what the person wanted, the photo on the trip, is the case.
      const existing = await alreadyHere();
      if (existing !== undefined) {
        // A picture first put in a document, now added as a photo of the trip,
        // joins the photos rather than staying hidden as a duplicate.
        if (!existing.inGallery && input.gallery !== false) {
          const [promoted] = await getDb()
            .update(photos)
            .set({ inGallery: true, dayId: existing.dayId ?? (input.dayId != null && (await dayOnTrip(input.dayId, tripId)) ? input.dayId : null) })
            .where(eq(photos.id, existing.id))
            .returning();
          return c.json({ ...promoted, duplicate: true });
        }
        return c.json({ ...existing, duplicate: true });
      }

      let dayId: string | null = null;
      if (input.dayId != null) {
        if (!(await dayOnTrip(input.dayId, tripId))) return c.json({ error: "day not found" }, 404);
        dayId = input.dayId;
      } else if (input.takenAt != null && input.gallery !== false) {
        const [day] = await getDb()
          .select({ id: tripDays.id })
          .from(tripDays)
          .where(and(eq(tripDays.tripId, tripId), eq(tripDays.date, input.takenAt.slice(0, 10))))
          .limit(1);
        dayId = day?.id ?? null;
      }

      // Files first, then the row: a row is what makes a photo exist, so a
      // failure in between leaves an unreferenced directory, not a broken image.
      const id = crypto.randomUUID();
      await savePhoto(tripId, id, display, thumb);

      try {
        const [created] = await getDb()
          .insert(photos)
          .values({
            id,
            tripId,
            dayId,
            sourceHash: input.sourceHash,
            takenAt: input.takenAt ?? null,
            lat: input.lat ?? null,
            lng: input.lng ?? null,
            width: input.width,
            height: input.height,
            inGallery: input.gallery ?? true,
            addedByParticipantId: membership.participantId,
          })
          .returning();

        return c.json(created, 201);
      } catch (error: unknown) {
        await removePhoto(tripId, id);
        // Two uploads of one file raced; the other one won.
        if (isUniqueViolation(error, "photos_trip_source_unique")) {
          return c.json({ ...(await alreadyHere()), duplicate: true });
        }
        throw error;
      }
    },
  )

  .get("/:tripId/photos/:photoId/:size{display|thumb}", async (c) => {
    const member = await memberOf(c);
    if (member === undefined) return tripNotFound(c);

    const photo = await photoOnTrip(c.req.param("photoId"), member.tripId);
    if (photo === undefined) return notFound(c);

    const bytes = await readPhoto(member.tripId, photo.id, c.req.param("size") as "display" | "thumb").catch(() => undefined);
    if (bytes === undefined) return notFound(c);

    return c.body(new Uint8Array(bytes), 200, {
      "content-type": "image/jpeg",
      // The bytes behind an id never change, and only members may hold a copy.
      "cache-control": "private, max-age=31536000, immutable",
    });
  })

  .patch("/:tripId/photos/:photoId", jsonBody(patchPhoto), async (c) => {
    const member = await memberOf(c);
    if (member === undefined) return tripNotFound(c);
    const { tripId } = member;

    const photo = await photoOnTrip(c.req.param("photoId"), tripId);
    if (photo === undefined) return notFound(c);

    const patch = c.req.valid("json");
    let dayId = photo.dayId;
    let entryId = photo.entryId;

    if (patch.dayId !== undefined) {
      if (patch.dayId !== null && !(await dayOnTrip(patch.dayId, tripId))) return c.json({ error: "day not found" }, 404);
      // Moved to another day, it no longer goes with a plan from the old one.
      if (patch.dayId !== photo.dayId) entryId = null;
      dayId = patch.dayId;
    }

    if (patch.entryId !== undefined) {
      if (patch.entryId === null) {
        entryId = null;
      } else {
        // A plan belongs to a day, so going with a plan puts the photo on that day.
        const [entry] = await getDb()
          .select({ id: dayEntries.id, dayId: dayEntries.dayId })
          .from(dayEntries)
          .innerJoin(tripDays, eq(tripDays.id, dayEntries.dayId))
          .where(and(eq(dayEntries.id, patch.entryId), eq(tripDays.tripId, tripId)))
          .limit(1);
        if (entry === undefined) return c.json({ error: "entry not found" }, 404);
        entryId = entry.id;
        dayId = entry.dayId;
      }
    }

    const [updated] = await getDb().update(photos).set({ dayId, entryId }).where(eq(photos.id, photo.id)).returning();
    return c.json(updated);
  })

  .delete("/:tripId/photos/:photoId", async (c) => {
    const member = await memberOf(c);
    if (member === undefined) return tripNotFound(c);

    const photo = await photoOnTrip(c.req.param("photoId"), member.tripId);
    if (photo === undefined) return notFound(c);

    // Row first: once it is gone nothing links to the files, so a failure
    // removing them wastes a little disk and breaks nothing.
    await getDb().delete(photos).where(eq(photos.id, photo.id));
    await removePhoto(member.tripId, photo.id);
    return c.body(null, 204);
  });

import { and, eq } from "drizzle-orm";
import { Hono, type Context } from "hono";
import { bodyLimit } from "hono/body-limit";
import { z } from "zod";
import { requireSession, type AuthenticatedEnv } from "../auth/session.ts";
import { getDb } from "../db/client.ts";
import { bookings, documents, tripDays } from "../db/schema.ts";
import { jsonBody } from "../http/validate.ts";
import { membershipFor, tripNotFound } from "../trips/authorize.ts";
import { putDocument } from "./schema.ts";

/** A long day of writing is tens of kilobytes; pictures are stored as photos, not inline. */
const MAX_DOCUMENT_BYTES = 1_048_576;

const uuid = z.string().uuid();

type Owner = { tripId: string; column: "dayId" | "bookingId"; id: string };

/**
 * The day or booking the path names: "trip" when the caller is not on the trip,
 * which answers as a missing trip, and undefined when the trip has no such one.
 */
async function ownerFor(c: Context<AuthenticatedEnv>, kind: "days" | "bookings"): Promise<Owner | "trip" | undefined> {
  const tripId = c.req.param("tripId") ?? "";
  const id = c.req.param("ownerId") ?? "";
  if (!uuid.safeParse(tripId).success || (await membershipFor(tripId, c.get("userId"))) === undefined) return "trip";
  if (!uuid.safeParse(id).success) return undefined;

  const table = kind === "days" ? tripDays : bookings;
  const [row] = await getDb()
    .select({ id: table.id })
    .from(table)
    .where(and(eq(table.id, id), eq(table.tripId, tripId)))
    .limit(1);
  return row === undefined ? undefined : { tripId, column: kind === "days" ? "dayId" : "bookingId", id };
}

const current = async (owner: Owner) => {
  const [row] = await getDb()
    .select({ blocks: documents.blocks, revision: documents.revision })
    .from(documents)
    .where(eq(documents[owner.column], owner.id))
    .limit(1);
  // A day or booking nobody has written about yet has an empty document.
  return row ?? { blocks: [], revision: 0 };
};

const notFound = (c: Context, kind: "days" | "bookings") => c.json({ error: kind === "days" ? "day not found" : "booking not found" }, 404);

/**
 * The document for one day or one booking: read whole, saved whole. A save names
 * the revision it was made on, and one made on a stale revision is refused with
 * 409 and what is stored now, so two people editing one page find out rather
 * than the later save quietly erasing the earlier one (ADR-0020).
 */
export const documentRoutes = new Hono<AuthenticatedEnv>().use("*", requireSession());

for (const kind of ["days", "bookings"] as const) {
  documentRoutes
    .get(`/:tripId/${kind}/:ownerId/document`, async (c) => {
      const owner = await ownerFor(c, kind);
      if (owner === "trip") return tripNotFound(c);
      return owner === undefined ? notFound(c, kind) : c.json(await current(owner));
    })
    .put(
      `/:tripId/${kind}/:ownerId/document`,
      bodyLimit({ maxSize: MAX_DOCUMENT_BYTES, onError: (c) => c.json({ error: "that document is too large" }, 413) }),
      jsonBody(putDocument),
      async (c) => {
        const owner = await ownerFor(c, kind);
        if (owner === "trip") return tripNotFound(c);
        if (owner === undefined) return notFound(c, kind);
        const { blocks, revision } = c.req.valid("json");
        const returning = { blocks: documents.blocks, revision: documents.revision };

        // The first save makes the row; any later one moves it on by one, and
        // only from the revision it was made on. Losing either race saves nothing.
        const [saved] =
          revision === 0
            ? await getDb()
                .insert(documents)
                .values({ tripId: owner.tripId, [owner.column]: owner.id, blocks, revision: 1 })
                .onConflictDoNothing()
                .returning(returning)
            : await getDb()
                .update(documents)
                .set({ blocks, revision: revision + 1, updatedAt: new Date() })
                .where(and(eq(documents[owner.column], owner.id), eq(documents.revision, revision)))
                .returning(returning);

        if (saved !== undefined) return c.json(saved);
        return c.json({ error: "this page was changed by someone else", ...(await current(owner)) }, 409);
      },
    );
}

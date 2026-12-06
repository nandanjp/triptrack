import { and, eq, isNull } from "drizzle-orm";
import { Hono } from "hono";
import { z } from "zod";
import { jsonBody } from "../http/validate.ts";
import { getDb } from "../db/client.ts";
import { isUniqueViolation } from "../db/errors.ts";
import { users } from "../db/schema.ts";
import { hashPassword, verifyPassword } from "./password.ts";
import { beginFlow, completeFlow, origin, safeReturnTo, SignInError, takeFlow, type GoogleIdentity } from "./google.ts";
import { currentUserId, endSession, startSession } from "./session.ts";

/**
 * TypeScript is erased at runtime, so request bodies are validated rather than
 * trusted. ADR-0003 treats this as load-bearing, not ceremony.
 */
const credentials = z.object({
  email: z.string().trim().min(3).max(320).email(),
  // Long enough to matter, bounded so scrypt cannot be used as a CPU sink.
  password: z.string().min(12).max(200),
});

/** Case- and whitespace-insensitive, so one address is one account. */
const normaliseEmail = (email: string): string => email.trim().toLowerCase();

/**
 * The account a Google identity signs in to: the one already linked to it; else
 * a password account with the same address, which it claims; else a new one. Null
 * when the address belongs to an account linked to a different Google identity.
 *
 * Claiming clears the password. Google has verified the address and a password
 * sign-up never did, so whoever chose that password may not own the address: left
 * in place, it would be a way into the account of the person who does (ADR-0025).
 */
async function accountFor(identity: GoogleIdentity): Promise<string | null> {
  const db = getDb();
  const email = normaliseEmail(identity.email);

  const [linked] = await db.select({ id: users.id }).from(users).where(eq(users.googleSub, identity.sub)).limit(1);
  if (linked !== undefined) return linked.id;

  const [claimed] = await db
    .update(users)
    .set({ googleSub: identity.sub, passwordHash: null })
    .where(and(eq(users.email, email), isNull(users.googleSub)))
    .returning({ id: users.id });
  if (claimed !== undefined) return claimed.id;

  try {
    const [made] = await db.insert(users).values({ email, googleSub: identity.sub }).returning({ id: users.id });
    return made?.id ?? null;
  } catch (error: unknown) {
    if (isUniqueViolation(error, "users_email_unique")) return null;
    throw error;
  }
}

export const authRoutes = new Hono()
  .post("/register", jsonBody(credentials), async (c) => {
    const { email, password } = c.req.valid("json");
    const passwordHash = await hashPassword(password);

    try {
      const [user] = await getDb()
        .insert(users)
        .values({ email: normaliseEmail(email), passwordHash })
        .returning({ id: users.id, email: users.email });

      if (user === undefined) return c.json({ error: "could not create account" }, 500);

      await startSession(c, user.id);
      return c.json(user, 201);
    } catch (error: unknown) {
      // Taken by a password account or a Google one alike: either way, the address is someone's.
      if (isUniqueViolation(error, "users_email_unique")) {
        return c.json({ error: "that email is already registered" }, 409);
      }
      throw error;
    }
  })

  .post("/login", jsonBody(credentials), async (c) => {
    const { email, password } = c.req.valid("json");

    const [user] = await getDb()
      .select()
      .from(users)
      .where(eq(users.email, normaliseEmail(email)))
      .limit(1);

    // One message and one code for a missing account, a wrong password and an
    // account that signs in with Google only, so the response cannot be used to
    // enumerate addresses or learn how an account signs in.
    const ok = user?.passwordHash != null && (await verifyPassword(password, user.passwordHash));
    if (!ok || user === undefined) return c.json({ error: "invalid credentials" }, 401);

    await startSession(c, user.id);
    return c.json({ id: user.id, email: user.email });
  })

  .get("/google/start", (c) => c.redirect(beginFlow(c, safeReturnTo(c.req.query("return"))), 302))

  .get("/google/callback", async (c) => {
    /** Back to the sign-in page with a reason it knows how to word. */
    const failed = (reason: "cancelled" | "expired" | "failed" | "taken") => c.redirect(`${origin(c)}/login?signin=${reason}`, 302);
    const flow = takeFlow(c);
    const { state, code, error } = c.req.query();

    if (error !== undefined) return failed("cancelled");
    // No cookie, or a different one: this browser did not start this sign-in.
    if (flow === null || state === undefined || state !== flow.state || code === undefined) return failed("expired");

    let identity: GoogleIdentity;
    try {
      identity = await completeFlow(c, code, flow);
    } catch (e: unknown) {
      console.error(`sign-in failed: ${e instanceof SignInError ? e.message : String(e)}`);
      return failed("failed");
    }

    const userId = await accountFor(identity);
    if (userId === null) return failed("taken");
    await startSession(c, userId);
    return c.redirect(`${origin(c)}${flow.returnTo}`, 302);
  })

  .post("/logout", (c) => {
    endSession(c);
    return c.json({ status: "signed out" });
  })

  .get("/me", async (c) => {
    const userId = await currentUserId(c);
    if (userId === undefined) return c.json({ error: "not authenticated" }, 401);

    const [user] = await getDb()
      .select({ id: users.id, email: users.email })
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);

    // A valid cookie for a deleted account: clear it rather than 500.
    if (user === undefined) {
      endSession(c);
      return c.json({ error: "not authenticated" }, 401);
    }

    return c.json(user);
  });

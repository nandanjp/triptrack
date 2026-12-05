import { z } from "zod";
import { CALLOUT_COLORS, isSafeUrl, type Block } from "./model.ts";

/** Room for a long day's notes, and a ceiling well short of anything abusive. */
export const MAX_BLOCKS = 2_000;
const MAX_DEPTH = 8;

const url = z.string().max(2_000).refine(isSafeUrl, "expected an http, https or mailto address");

const span = z.strictObject({
  text: z.string().max(20_000),
  bold: z.literal(true).optional(),
  italic: z.literal(true).optional(),
  strike: z.literal(true).optional(),
  code: z.literal(true).optional(),
  href: url.optional(),
});
const text = z.array(span).max(500);
const id = z.number().int().positive().max(Number.MAX_SAFE_INTEGER);

const block: z.ZodType<Block> = z.lazy(() =>
  z.discriminatedUnion("type", [
    z.strictObject({ id, type: z.literal("paragraph"), text }),
    z.strictObject({ id, type: z.literal("heading"), level: z.union([z.literal(1), z.literal(2), z.literal(3)]), text }),
    z.strictObject({ id, type: z.enum(["bullet", "numbered"]), text, children: z.array(block) }),
    z.strictObject({ id, type: z.literal("check"), checked: z.boolean(), text, children: z.array(block) }),
    z.strictObject({ id, type: z.literal("quote"), text }),
    z.strictObject({ id, type: z.literal("divider") }),
    z
      .strictObject({ id, type: z.literal("image"), photoId: z.string().uuid().optional(), url: url.optional(), caption: text, width: z.number().min(0.2).max(1) })
      .refine((b) => b.photoId === undefined || b.url === undefined, "an image is a photo or an address, not both"),
    z.strictObject({ id, type: z.literal("video"), url, caption: text }),
    z.strictObject({ id, type: z.literal("bookmark"), url, title: z.string().max(500) }),
    z.strictObject({ id, type: z.literal("toggle"), text, children: z.array(block) }),
    z.strictObject({ id, type: z.literal("callout"), text, icon: z.string().min(1).max(16), color: z.enum(CALLOUT_COLORS) }),
    // The language is the kit's to list; any short name is kept, so a new one there does not refuse a save here.
    z.strictObject({ id, type: z.literal("code"), code: z.string().max(50_000), language: z.string().min(1).max(40) }),
    z.strictObject({
      id,
      type: z.literal("table"),
      rows: z.array(z.array(z.union([text, z.string().max(5_000)])).min(1).max(30)).min(1).max(200),
      header: z.boolean(),
    }),
  ]),
);

/** Counts blocks and depth together, since a schema cannot say "at most n in all". */
function measure(blocks: Block[], depth = 1): { count: number; depth: number } {
  let count = 0;
  let deepest = depth;
  for (const b of blocks) {
    count += 1;
    if ("children" in b && b.children.length > 0) {
      const inner = measure(b.children, depth + 1);
      count += inner.count;
      deepest = Math.max(deepest, inner.depth);
    }
  }
  return { count, depth: deepest };
}

export const putDocument = z
  .strictObject({
    blocks: z.array(block),
    /** The revision this edit was made on; the save is refused if it has moved on. */
    revision: z.number().int().min(0),
  })
  .superRefine((value, ctx) => {
    const { count, depth } = measure(value.blocks);
    if (count > MAX_BLOCKS) ctx.addIssue({ code: "custom", message: `a document holds at most ${MAX_BLOCKS} blocks` });
    if (depth > MAX_DEPTH) ctx.addIssue({ code: "custom", message: `lists nest at most ${MAX_DEPTH} deep` });
  });

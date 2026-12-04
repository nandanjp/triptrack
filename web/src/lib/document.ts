import type { Text } from "@/lib/rich-text.ts";

/*
 * A document as data: Notion's blocks, nested where Notion nests them. Plain
 * JSON, so an app stores it whole and validates it on its server; the editor in
 * components/editor edits exactly this shape.
 */

/** Every block has an id the editor chose, so one can be focused before it is saved. */
type Id = { id: number };

export type Block = Id &
  (
    | { type: "paragraph"; text: Text }
    | { type: "heading"; level: 1 | 2 | 3; text: Text }
    | { type: "bullet" | "numbered"; text: Text; children: Block[] }
    | { type: "check"; checked: boolean; text: Text; children: Block[] }
    | { type: "quote"; text: Text }
    | { type: "divider" }
    /**
     * A picture. `src` is what the browser loads; `ref` is the owner's own name
     * for an uploaded one (its id in the owner's store), kept beside it so the
     * owner can tell which uploads a document still uses. `width` is the share
     * of the column; `aspect` holds the shape so nothing moves while it loads.
     */
    | { type: "image"; src?: string; ref?: string; aspect?: number; caption: Text; width: number }
    /** A YouTube or Vimeo video, played in place. Empty until a link is given. */
    | { type: "video"; url: string; caption: Text }
    /** A web page as a card, with a name the writer types. */
    | { type: "bookmark"; url: string; title: string }
  );

/**
 * A block an app adds through a BlockExtension (components/editor): its own
 * `type`, and whatever fields it needs. One with `text` is written in like a
 * paragraph; one with `children` holds blocks; one with neither is picked whole.
 */
export type CustomBlock = { id: number; type: string; text?: Text; children?: AnyBlock[]; [field: string]: unknown };

/** What a document holds: the kit's blocks and any an app adds. */
export type AnyBlock = Block | CustomBlock;

/** List items nest under one another and run together as one list. */
export const LISTS = ["bullet", "numbered", "check"] as const;
export const isListType = (type: string): boolean => (LISTS as readonly string[]).includes(type);

/** The kinds that hold children. */
export const nests = (type: string): boolean => isListType(type);

/** Whether `child` may sit inside `parent`. Lists hold list items. */
export const holds = (parent: string, child: string): boolean => isListType(parent) && isListType(child);

/** Kinds without words: picked as a whole in the editor rather than given a caret. */
export const WHOLE = ["divider", "image", "video", "bookmark"] as const;
export const isWhole = (type: string): boolean => (WHOLE as readonly string[]).includes(type);

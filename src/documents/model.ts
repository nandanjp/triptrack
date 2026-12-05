/**
 * A day's or a booking's document: Notion's block model, shared by the API, which
 * validates and stores it, and the editor, which edits it. Like `money.ts`, it
 * touches neither the database nor the DOM, so both sides import it.
 */

/** A run of text with its marks. `href` is a web or mail address, never a script. */
export type Span = {
  text: string;
  bold?: true;
  italic?: true;
  strike?: true;
  code?: true;
  href?: string;
};
export type Text = Span[];

/** Blocks carry a number the editor chose, so one can be focused before it is saved. */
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
     * A picture: one of the trip's photos, or one on the web. `width` is the share
     * of the page it takes, so it reads the same on a phone and a desktop.
     */
    | { type: "image"; photoId?: string; url?: string; caption: Text; width: number }
    /** A video from YouTube or Vimeo, played in place. */
    | { type: "video"; url: string; caption: Text }
    /** A link to somewhere on the web, as a card. */
    | { type: "bookmark"; url: string; title: string }
    /** The kit's blocks beyond these (ADR-0024): a line that folds away what is under it, */
    | { type: "toggle"; text: Text; children: Block[] }
    /** a note that stands out, with an emoji and one of the nine colours, */
    | { type: "callout"; text: Text; icon: string; color: CalloutColor }
    /** a snippet in monospace, */
    | { type: "code"; code: string; language: string }
    /** and a simple table. A cell was once a plain string; it is rich text since. */
    | { type: "table"; rows: (Text | string)[][]; header: boolean }
  );

/** The kit's nine colours, which a callout takes one of. */
export const CALLOUT_COLORS = ["gray", "brown", "orange", "yellow", "green", "blue", "purple", "pink", "red"] as const;
export type CalloutColor = (typeof CALLOUT_COLORS)[number];

/** The kinds that hold children: list items nest under list items, and a toggle holds anything. */
export const NESTS = ["bullet", "numbered", "check", "toggle"] as const;

export const nests = (type: Block["type"]): boolean => (NESTS as readonly string[]).includes(type);

/** Kinds that are nothing but words, and so safe to show on a public link. */
export const TEXT_KINDS = ["paragraph", "heading", "bullet", "numbered", "check", "quote", "divider", "toggle", "callout", "code", "table"] as const;

/** A web or mail address. Anything else in a link — `javascript:` above all — is refused. */
export const isSafeUrl = (value: string): boolean => /^(https?:\/\/|mailto:)/i.test(value);

/** A document with everything but its words taken out, at every depth: what a public link may show. */
export const wordsOnly = (blocks: Block[]): Block[] =>
  blocks
    .filter((b) => (TEXT_KINDS as readonly string[]).includes(b.type))
    .map((b) => ("children" in b ? { ...b, children: wordsOnly(b.children) } : b));

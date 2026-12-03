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
  );

/** The kinds that hold children: list items nest under list items. */
export const NESTS = ["bullet", "numbered", "check"] as const;

export const nests = (type: Block["type"]): boolean => (NESTS as readonly string[]).includes(type);

/** Kinds that are nothing but words, and so safe to show on a public link. */
export const TEXT_KINDS = ["paragraph", "heading", "bullet", "numbered", "check", "quote", "divider"] as const;

/** A web or mail address. Anything else in a link — `javascript:` above all — is refused. */
export const isSafeUrl = (value: string): boolean => /^(https?:\/\/|mailto:)/i.test(value);

/**
 * Where a video link plays, or null when it is not one this knows how to embed.
 * YouTube is embedded from its privacy-enhanced domain, which sets no cookie until
 * the video is played.
 */
export function embedFor(url: string): string | null {
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    return null;
  }
  const host = u.hostname.replace(/^www\.|^m\./, "");
  if (host === "youtu.be") return `https://www.youtube-nocookie.com/embed/${u.pathname.slice(1)}`;
  if (host === "youtube.com") {
    const id = u.pathname === "/watch" ? u.searchParams.get("v") : (u.pathname.match(/^\/(?:shorts|embed|live)\/([\w-]+)/)?.[1] ?? null);
    return id === null ? null : `https://www.youtube-nocookie.com/embed/${id}`;
  }
  if (host === "vimeo.com") {
    const id = u.pathname.match(/^\/(\d+)/)?.[1];
    return id === undefined ? null : `https://player.vimeo.com/video/${id}?dnt=1`;
  }
  return null;
}

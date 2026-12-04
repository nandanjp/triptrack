// Rich text as data: a run of text is a list of spans, each with optional marks.
// Small enough to store as JSON and diff by eye, and the shape EditableText edits.
export type Span = {
  text: string;
  bold?: true;
  italic?: true;
  strike?: true;
  code?: true;
  href?: string;
  // An in-app destination, rendered as a mention rather than a link: "docs/intro".
  page?: string;
};
export type Text = Span[];

export const plain = (text: Text): string => text.map((s) => s.text).join("");

const sameMarks = (a: Span, b: Span) =>
  a.bold === b.bold && a.italic === b.italic && a.strike === b.strike && a.code === b.code && a.href === b.href && a.page === b.page;

// Drops empty spans and merges neighbours that carry the same marks. A page link
// never merges: two links to one page side by side are still two links.
export function normalize(text: Text): Text {
  const out: Text = [];
  for (const span of text) {
    if (span.text === "") continue;
    const last = out.at(-1);
    if (last && !span.page && sameMarks(last, span)) out[out.length - 1] = { ...last, text: last.text + span.text };
    else out.push(span);
  }
  return out;
}

// Splits at a character offset into what comes before and what comes after.
export function split(text: Text, at: number): [Text, Text] {
  const before: Text = [];
  const after: Text = [];
  let seen = 0;
  for (const span of text) {
    const cut = Math.min(Math.max(at - seen, 0), span.text.length);
    before.push({ ...span, text: span.text.slice(0, cut) });
    after.push({ ...span, text: span.text.slice(cut) });
    seen += span.text.length;
  }
  return [normalize(before), normalize(after)];
}

// Removes the characters in [from, to).
export function cut(text: Text, from: number, to: number): Text {
  return normalize([...split(text, from)[0], ...split(text, to)[1]]);
}

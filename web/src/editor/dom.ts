import { isSafeUrl, type Span, type Text } from "../../../src/documents/model.ts";
import { normalize } from "./spans.ts";

/* Bridges the span model and the DOM inside a contentEditable element, from the
   kit's lib/rich-text-dom. A link is written and read back only when it is a web
   or mail address, so a `javascript:` href pasted in as HTML never survives. */

const escape = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const UNDERLINE = "underline decoration-accent/50 underline-offset-[3px] hover:decoration-accent cursor-pointer";
const CODE = "rounded-[3px] bg-tag-red-bg/70 px-1.5 py-0.5 font-mono text-[0.85em] text-tag-red-ink";

export function spansToHtml(text: Text): string {
  return text
    .map((span) => {
      let html = escape(span.text);
      if (span.code) html = `<code class="${CODE}">${html}</code>`;
      if (span.strike) html = `<s>${html}</s>`;
      if (span.italic) html = `<em>${html}</em>`;
      if (span.bold) html = `<strong class="font-semibold">${html}</strong>`;
      if (span.href && isSafeUrl(span.href)) html = `<a href="${escape(span.href)}" target="_blank" rel="noreferrer" class="${UNDERLINE}">${html}</a>`;
      return html;
    })
    .join("");
}

type Marks = Omit<Span, "text">;

/** Reads back whatever the browser left after an edit: our own tags, plus what execCommand produces. */
export function readSpans(root: HTMLElement): Text {
  const out: Text = [];
  const walk = (node: Node, marks: Marks) => {
    if (node.nodeType === Node.TEXT_NODE) {
      out.push({ ...marks, text: (node.nodeValue ?? "").replace(/ /g, " ") });
      return;
    }
    if (!(node instanceof HTMLElement)) return;
    if (node.tagName === "BR") {
      out.push({ ...marks, text: "\n" });
      return;
    }
    const m = { ...marks };
    const tag = node.tagName;
    const { fontWeight, fontStyle, textDecorationLine } = node.style;
    if (tag === "B" || tag === "STRONG" || fontWeight === "bold" || Number(fontWeight) >= 600) m.bold = true;
    if (fontWeight === "normal" || fontWeight === "400") delete m.bold;
    if (tag === "I" || tag === "EM" || fontStyle === "italic") m.italic = true;
    if (tag === "S" || tag === "STRIKE" || tag === "DEL" || textDecorationLine.includes("line-through")) m.strike = true;
    if (tag === "CODE") m.code = true;
    const href = tag === "A" ? node.getAttribute("href") : null;
    if (href !== null && isSafeUrl(href)) m.href = href;
    node.childNodes.forEach((child) => walk(child, m));
  };
  root.childNodes.forEach((child) => walk(child, {}));
  return normalize(out);
}

const length = (node: Node): number => {
  if (node.nodeType === Node.TEXT_NODE) return node.nodeValue?.length ?? 0;
  if (node instanceof HTMLElement && node.tagName === "BR") return 1;
  let n = 0;
  node.childNodes.forEach((child) => (n += length(child)));
  return n;
};

/** The caret as a character offset into the element's text, or null when the selection is elsewhere or is a range. */
export function caretOffset(root: HTMLElement): number | null {
  const sel = window.getSelection();
  if (!sel || sel.rangeCount === 0 || !sel.isCollapsed) return null;
  const range = sel.getRangeAt(0);
  if (!root.contains(range.endContainer)) return null;
  const before = document.createRange();
  before.selectNodeContents(root);
  before.setEnd(range.endContainer, range.endOffset);
  return length(before.cloneContents());
}

export function setCaret(root: HTMLElement, at: number | "end"): void {
  root.focus();
  const sel = window.getSelection();
  if (!sel) return;
  const range = document.createRange();
  range.selectNodeContents(root);
  range.collapse(at !== "end");
  if (typeof at === "number" && at > 0) {
    let left = at;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const n = node.nodeValue?.length ?? 0;
      if (left <= n) {
        range.setStart(node, left);
        range.collapse(true);
        break;
      }
      left -= n;
    }
  }
  sel.removeAllRanges();
  sel.addRange(range);
}

export function caretRect(): DOMRect | null {
  const sel = window.getSelection();
  if (!sel || sel.rangeCount === 0) return null;
  const range = sel.getRangeAt(0);
  const rect = range.getClientRects()[0] ?? range.getBoundingClientRect();
  // An empty line has no rects; fall back to the element the caret sits in.
  if (rect.width === 0 && rect.height === 0 && range.startContainer instanceof Element) return range.startContainer.getBoundingClientRect();
  return rect;
}

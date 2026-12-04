import { isSafeUrl } from "../../../src/documents/model.ts";
import { normalize, type Span, type Text } from "@/lib/rich-text.ts";

/* Bridges the span model and the DOM inside a contentEditable element. A link is
   written and read back only when it is a web or mail address, so a `javascript:`
   href pasted in as HTML never survives (the kit's copy takes any href). */

const escape = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const UNDERLINE = "underline decoration-accent/50 underline-offset-[3px] hover:decoration-accent cursor-pointer";
const CODE = "rounded-[3px] bg-tag-red-bg/70 px-1.5 py-0.5 font-mono text-[0.85em] text-tag-red-ink";
const PAGE_ICON =
  '<svg class="mr-1 mb-0.5 inline size-[1em] text-ink-secondary" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="M10 9H8"/><path d="M16 13H8"/><path d="M16 17H8"/></svg>';

export function spansToHtml(text: Text): string {
  return text
    .map((span) => {
      // A page link is one uneditable token, as a Notion mention is.
      if (span.page)
        return `<a data-page="${escape(span.page)}" href="/${escape(span.page)}" contenteditable="false" class="font-medium cursor-pointer rounded-[3px] hover:bg-tint-hover">${PAGE_ICON}<span class="${UNDERLINE}">${escape(span.text)}</span></a>`;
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

// Reads back whatever the browser left after an edit: our own tags, plus the <b>,
// <i>, <strike> and styled spans that execCommand produces.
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
    if (node.dataset.page) {
      out.push({ text: node.textContent ?? "", page: node.dataset.page });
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

// The caret as a character offset into the element's text, or null when the
// selection is elsewhere or is a range.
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
  if (rect.width === 0 && rect.height === 0 && range.startContainer instanceof Element)
    return range.startContainer.getBoundingClientRect();
  return rect;
}

/**
 * Whether the caret sits on the first or the last visual line of `root`, where
 * ArrowUp or ArrowDown leaves the block, as in Notion. Measured, because a
 * wrapped paragraph has several lines and only its edges lead out. An empty
 * block, or a caret the browser cannot place, counts as both.
 */
export function caretOnEdgeLine(root: HTMLElement, edge: "first" | "last"): boolean {
  const rect = caretRect();
  if (rect === null || (rect.top === 0 && rect.bottom === 0)) return true;
  const box = root.getBoundingClientRect();
  const line = parseFloat(getComputedStyle(root).lineHeight) || rect.height || 20;
  return edge === "first" ? rect.top - box.top < line * 0.8 : box.bottom - rect.bottom < line * 0.8;
}

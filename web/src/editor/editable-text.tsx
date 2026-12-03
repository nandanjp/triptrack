import { useMemo, type ClipboardEvent, type KeyboardEvent, type MouseEvent } from "react";
import { isSafeUrl, type Text } from "../../../src/documents/model.ts";
import { cn } from "@/lib/utils.ts";
import { readSpans, spansToHtml } from "./dom.ts";

const escape = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");

/* Rich text edited in place, from the kit: bold, italic, strike, code and links
   over the span model. The browser owns the DOM while the user types: the markup
   is written once per `rev`, and every edit is read back into spans. Bump `rev`
   only when the text is replaced from outside (a split, a merge, a command).

   ⌘B and ⌘I are the browser's own; ⌘⇧S strikes through. Paste is plain text,
   except a web address: pasted over a selection it links the selection, and
   pasted on its own it arrives as a link. */
export function EditableText({
  id,
  text,
  rev = 0,
  onChange,
  onKeyDown,
  placeholder,
  alwaysShowPlaceholder,
  className,
}: {
  /** Put on the element as data-text, so it can be found to move focus to it. */
  id?: string;
  text: Text;
  rev?: number;
  onChange: (text: Text, el: HTMLElement) => void;
  onKeyDown?: (e: KeyboardEvent<HTMLDivElement>) => void;
  placeholder?: string;
  alwaysShowPlaceholder?: boolean;
  className?: string;
}) {
  // eslint-disable-next-line react-hooks/exhaustive-deps -- see the note above
  const html = useMemo(() => spansToHtml(text), [rev]);

  const onInput = (el: HTMLDivElement) => {
    // An emptied element keeps a stray <br>, which would defeat :empty and read back as a newline.
    if (el.textContent === "") el.innerHTML = "";
    onChange(readSpans(el), el);
  };

  const onPaste = (e: ClipboardEvent<HTMLDivElement>) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData("text/plain");
    const url = pasted.trim();
    if (/^https?:\/\/\S+$/i.test(url) && isSafeUrl(url)) {
      const selection = window.getSelection();
      if (selection && !selection.isCollapsed) document.execCommand("createLink", false, url);
      else document.execCommand("insertHTML", false, `<a href="${escape(url)}">${escape(url)}</a>&nbsp;`);
      onInput(e.currentTarget);
      return;
    }
    document.execCommand("insertText", false, pasted);
  };

  // A link opens in a new tab; the text around it stays editable.
  const onClick = (e: MouseEvent<HTMLDivElement>) => {
    const link = (e.target as Element).closest("a");
    if (!link) return;
    e.preventDefault();
    const href = link.getAttribute("href");
    if (href !== null && isSafeUrl(href)) window.open(href, "_blank", "noreferrer");
  };

  return (
    <div
      data-text={id}
      role="textbox"
      contentEditable
      suppressContentEditableWarning
      spellCheck
      data-placeholder={placeholder}
      className={cn(
        "min-w-0 break-words whitespace-pre-wrap outline-none [&_a]:underline [&_a]:decoration-accent/50 [&_a]:underline-offset-[3px] [&_b]:font-semibold",
        "empty:before:pointer-events-none empty:before:text-ink-tertiary",
        alwaysShowPlaceholder ? "empty:before:content-[attr(data-placeholder)]" : "focus:empty:before:content-[attr(data-placeholder)]",
        className,
      )}
      dangerouslySetInnerHTML={{ __html: html }}
      onInput={(e) => onInput(e.currentTarget)}
      onKeyDown={(e) => {
        // The model has no underline.
        if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "u") e.preventDefault();
        if ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key.toLowerCase() === "s") {
          e.preventDefault();
          document.execCommand("strikeThrough");
        }
        onKeyDown?.(e);
      }}
      onPaste={onPaste}
      onClick={onClick}
    />
  );
}

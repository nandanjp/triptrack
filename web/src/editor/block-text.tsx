import { useState, type KeyboardEvent } from "react";
import type { Text } from "../../../src/documents/model.ts";
import { CommandMenu } from "@/ui/command-menu.tsx";
import { caretOffset, caretRect } from "./dom.ts";
import { EditableText } from "./editable-text.tsx";
import { useEditor } from "./document.tsx";
import { BLOCK_KINDS, MARKDOWN_SHORTCUTS, hasText, kindOf, nests, type BlockKind, type Draft, type Node, type TextNode } from "./kinds.ts";
import { cut, normalize, plain, split } from "./spans.ts";
import { flat, locate } from "./tree.ts";

type Slash = { from: number; query: string; index: number; rect: DOMRect };

const kind = (key: string) => BLOCK_KINDS.find((k) => k.key === key)!;

/* The text of one block, with the keyboard behaviour that makes a column of
   separate elements feel like one document: Enter splits, Backspace at the start
   joins, Tab nests, arrows cross block edges, "/" opens the list of blocks. From
   endgame's editor. */
export function BlockText({ block, placeholder, alwaysShowPlaceholder, className }: { block: TextNode; placeholder?: string; alwaysShowPlaceholder?: boolean; className?: string }) {
  const ed = useEditor();
  const [slash, setSlash] = useState<Slash | null>(null);
  const matches = slash ? BLOCK_KINDS.filter((k) => k.label.toLowerCase().includes(slash.query.toLowerCase())) : [];

  const place = locate(ed.blocks, block.id)!;
  const parentId = place.parent?.id ?? null;
  const setText = (text: Text) => ed.edit(block.id, (b) => ({ ...b, text }) as Node, { rewrite: true });

  // Makes this block a `to` block holding `text`, or, where that is impossible,
  // keeps it and adds the new block below.
  const turnInto = (to: BlockKind, text: Text) => {
    const made = to.make(text);
    const empty = plain(text) === "" && block.children.length === 0;
    if (!("text" in made)) {
      setText(text);
      const id = ed.create(parentId, block.id, made);
      if (empty) ed.remove(block.id);
      // A divider leaves the writing to go on below it.
      if (made.type === "divider") ed.create(parentId, id, { type: "paragraph", text: [] }, { focus: true });
    } else if (!nests(made.type) && block.children.length > 0) {
      setText(text);
      ed.create(parentId, block.id, to.make([]), { focus: true });
    } else {
      ed.edit(block.id, (b) => ({ ...made, id: b.id, children: b.children }) as Node, { rewrite: true });
      ed.focus(block.id, "end");
    }
  };

  const onChange = (text: Text, el: HTMLElement) => {
    const typed = plain(text);
    const shortcut = MARKDOWN_SHORTCUTS[typed];
    if (shortcut && kindOf(block).key !== shortcut) return turnInto(kind(shortcut), []);

    ed.edit(block.id, (b) => ({ ...b, text }) as Node, { typing: true });

    const caret = caretOffset(el);
    if (caret === null) return setSlash(null);
    if (slash) {
      const query = typed.slice(slash.from + 1, caret);
      setSlash(caret <= slash.from || typed[slash.from] !== "/" || /\s/.test(query) ? null : { ...slash, query, index: 0 });
    } else if (typed[caret - 1] === "/" && (caret === 1 || /\s/.test(typed[caret - 2] ?? ""))) {
      const rect = caretRect();
      if (rect) setSlash({ from: caret - 1, query: "", index: 0, rect });
    }
  };

  const pick = (to: BlockKind) => {
    if (!slash) return;
    const rest = cut(block.text, slash.from, slash.from + 1 + slash.query.length);
    setSlash(null);
    if (plain(rest) === "") turnInto(to, []);
    else {
      setText(rest);
      ed.create(parentId, block.id, to.make([]), { focus: true });
    }
  };

  function outdent(caret: number | "end") {
    if (!place.parent) return;
    const grand = locate(ed.blocks, place.parent.id)!.parent;
    ed.move(block.id, grand?.id ?? null, place.parent.id);
    ed.focus(block.id, caret);
  }

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (slash && matches.length > 0) {
      const step = e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : 0;
      if (step) {
        e.preventDefault();
        setSlash({ ...slash, index: (slash.index + step + matches.length) % matches.length });
        return;
      }
      if (e.key === "Enter") {
        e.preventDefault();
        pick(matches[slash.index]!);
        return;
      }
    }
    if (e.key === "Escape") return setSlash(null);

    const caret = caretOffset(e.currentTarget);
    const length = plain(block.text).length;

    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      if (caret === null) return;
      // Enter on an empty list item, heading or quote backs out of it, one level at a time.
      if (length === 0 && block.type !== "paragraph" && block.children.length === 0) {
        if (place.parent) outdent(0);
        else turnInto(kind("text"), []);
        return;
      }
      const [before, after] = split(block.text, caret);
      const next: Draft = block.type === "check" ? { type: "check", checked: false, text: after } : nests(block.type) ? { type: block.type as "bullet" | "numbered", text: after } : { type: "paragraph", text: after };
      setText(before);
      // With children, the new item goes first among them, where the caret appears to be.
      if (block.children.length > 0) ed.create(block.id, null, next, { focus: true });
      else ed.create(parentId, block.id, next, { focus: true });
      return;
    }

    if (e.key === "Backspace" && caret === 0 && window.getSelection()?.isCollapsed) {
      if (block.type !== "paragraph") {
        e.preventDefault();
        if (block.children.length === 0) turnInto(kind("text"), block.text);
        return;
      }
      const order = flat(ed.blocks);
      const prev = order[order.findIndex((b) => b.id === block.id) - 1];
      if (!prev) return;
      e.preventDefault();
      if (!hasText(prev)) {
        // A picture or a card above is removed by its own menu, not by a stray Backspace.
        if (length === 0) {
          ed.remove(block.id);
          const before = order.slice(0, order.indexOf(prev) + 1).findLast(hasText);
          if (before) ed.focus(before.id);
        }
        return;
      }
      const joinAt = plain(prev.text).length;
      ed.edit(prev.id, (b) => ({ ...b, text: normalize([...prev.text, ...block.text]) }) as Node, { rewrite: true });
      ed.remove(block.id);
      ed.focus(prev.id, joinAt);
      return;
    }

    if (e.key === "Tab") {
      e.preventDefault();
      if (e.shiftKey) outdent(caret ?? "end");
      else {
        const above = place.siblings[place.index - 1];
        if (!above || !nests(above.type) || !nests(block.type)) return;
        ed.move(block.id, above.id, above.children.at(-1)?.id ?? null);
        ed.focus(block.id, caret ?? "end");
      }
      return;
    }

    if ((e.key === "ArrowUp" && caret === 0) || (e.key === "ArrowDown" && caret === length)) {
      const order = flat(ed.blocks).filter(hasText);
      const to = order[order.findIndex((b) => b.id === block.id) + (e.key === "ArrowUp" ? -1 : 1)];
      if (!to) return;
      e.preventDefault();
      ed.focus(to.id, e.key === "ArrowUp" ? "end" : 0);
    }
  };

  return (
    <>
      <EditableText
        id={String(block.id)}
        text={block.text}
        rev={ed.rev(block.id)}
        onChange={onChange}
        onKeyDown={onKeyDown}
        placeholder={placeholder}
        alwaysShowPlaceholder={alwaysShowPlaceholder}
        className={className}
      />
      {slash && matches.length > 0 && <CommandMenu title="Blocks" rect={slash.rect} commands={matches} index={slash.index} onPick={(c) => pick(c as BlockKind)} />}
    </>
  );
}

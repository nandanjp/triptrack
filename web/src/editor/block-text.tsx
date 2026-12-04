import { useState, type KeyboardEvent } from "react";
import type { Text } from "@/lib/rich-text.ts";
import { CommandMenu } from "@/ui/command-menu.tsx";
import { caretOffset, caretOnEdgeLine, caretRect } from "@/lib/rich-text-dom.ts";
import { EditableText } from "@/ui/editable-text.tsx";
import { useEditor } from "./editor-state.tsx";
import { hasText, isListType, type BlockKind, type Draft, type Node, type TextNode } from "./kinds.ts";
import { cut, normalize, plain, split } from "@/lib/rich-text.ts";
import { flat, locate } from "@/lib/tree.ts";

type Slash = { from: number; query: string; index: number; rect: DOMRect };

/* The text of one block, with the keyboard behaviour that makes a column of
   separate elements feel like one document: Enter splits, Backspace at the start
   joins, Tab nests, arrows cross block edges, "/" opens the list of blocks.
   Pictures, videos, cards and dividers above or below are selected by Backspace,
   Delete and the arrows, as in Notion (see editor-state). */
export function BlockText({
  block,
  placeholder,
  alwaysShowPlaceholder,
  className,
}: {
  block: TextNode;
  placeholder?: string;
  alwaysShowPlaceholder?: boolean;
  className?: string;
}) {
  const ed = useEditor();
  const { schema } = ed;
  const kind = (key: string) => schema.kind(key)!;
  const [slash, setSlash] = useState<Slash | null>(null);
  const matches = slash ? schema.kinds.filter((k) => k.label.toLowerCase().includes(slash.query.toLowerCase())) : [];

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
      // An extension that can take the caret (a table's first cell) gets it; the kit's own
      // pictures, videos and cards keep it in their address field instead.
      const id = ed.create(parentId, block.id, made, { focus: schema.extension(made.type)?.focus !== undefined });
      if (empty) ed.remove(block.id);
      // A divider leaves the writing to go on below it.
      if (made.type === "divider") ed.create(parentId, id, { type: "paragraph", text: [] }, { focus: true });
    } else if (block.children.some((child) => !schema.holds(made.type, child.type))) {
      setText(text);
      ed.create(parentId, block.id, to.make([]), { focus: true });
    } else {
      ed.edit(block.id, (b) => ({ ...made, id: b.id, children: b.children }) as Node, { rewrite: true });
      ed.focus(block.id, "end");
    }
  };

  const onChange = (text: Text, el: HTMLElement) => {
    const typed = plain(text);
    const shortcut = schema.shortcuts[typed];
    if (shortcut && schema.kind(shortcut) && schema.kindOf(block)?.key !== shortcut) return turnInto(kind(shortcut), []);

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
      // An empty last line inside a toggle steps back out of it, as Notion's do.
      if (length === 0 && block.type === "paragraph" && place.parent !== null && schema.toggle(place.parent.type) && place.index === place.siblings.length - 1) {
        outdent(0);
        return;
      }
      const [before, after] = split(block.text, caret);
      const next: Draft =
        block.type === "check"
          ? { type: "check", checked: false, text: after }
          : isListType(block.type)
            ? { type: block.type as "bullet" | "numbered", text: after }
            : { type: "paragraph", text: after };
      setText(before);
      // A toggle's own line names it; what Enter starts goes inside it.
      if (schema.toggle(block.type)) ed.create(block.id, null, next, { focus: true });
      // With children, the new item goes first among them, where the caret appears to be.
      else if (block.children.length > 0) ed.create(block.id, null, next, { focus: true });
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
        // As in Notion: an empty line goes, and the picture or card above is
        // selected; a second Backspace removes that. A line with words keeps them.
        if (length === 0) ed.remove(block.id);
        ed.select(prev.id);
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
        if (!above || !schema.holds(above.type, block.type)) return;
        ed.move(block.id, above.id, above.children.at(-1)?.id ?? null);
        ed.focus(block.id, caret ?? "end");
      }
      return;
    }

    // Delete at the end of a line takes in what follows: the next line's words,
    // or, when a picture or card is next, selects it to be deleted.
    if (e.key === "Delete" && caret === length && window.getSelection()?.isCollapsed) {
      const order = flat(ed.blocks);
      const next = order[order.findIndex((b) => b.id === block.id) + 1];
      if (next === undefined || block.children.length > 0) return;
      e.preventDefault();
      if (!hasText(next)) return ed.select(next.id);
      if (next.children.length > 0) return;
      ed.edit(block.id, (b) => ({ ...b, text: normalize([...block.text, ...next.text]) }) as Node, { rewrite: true });
      ed.remove(next.id);
      ed.focus(block.id, length);
      return;
    }

    // The arrows move through every block, landing on pictures and cards too. They
    // leave from anywhere on a block's first or last line, not only its very ends.
    if (
      (e.key === "ArrowUp" && (caret === 0 || caretOnEdgeLine(e.currentTarget, "first"))) ||
      (e.key === "ArrowDown" && (caret === length || caretOnEdgeLine(e.currentTarget, "last")))
    ) {
      const order = flat(ed.blocks);
      const to = order[order.findIndex((b) => b.id === block.id) + (e.key === "ArrowUp" ? -1 : 1)];
      if (!to) return;
      e.preventDefault();
      if (hasText(to)) ed.focus(to.id, e.key === "ArrowUp" ? "end" : 0);
      else ed.select(to.id);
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
        onLink={ed.onLink}
        placeholder={placeholder}
        alwaysShowPlaceholder={alwaysShowPlaceholder}
        className={className}
      />
      {slash && matches.length > 0 && <CommandMenu title="Blocks" rect={slash.rect} commands={matches} index={slash.index} onPick={(c) => pick(c as BlockKind)} />}
    </>
  );
}

import type { ComponentType } from "react";
import { Bookmark, Heading1, Heading2, Heading3, Image, List, ListOrdered, ListTodo, Minus, Quote, SquarePlay, Type, type LucideIcon } from "lucide-react";
import { isListType, type AnyBlock, type Block } from "@/lib/document.ts";
import type { Text } from "@/lib/rich-text.ts";
import type { TreeNode } from "@/lib/tree.ts";

export { isListType };

/** A block as the editor holds it: every kind has children, so the tree helpers work on all of them. */
type Flat<B> = B extends unknown ? Omit<B, "children" | "id"> : never;
/** Written out, not Omit'd: Omit over an index signature loses `type`. */
type CustomDraft = { type: string; text?: Text; [field: string]: unknown };
export type BuiltinDraft = Flat<Block>;
export type Draft = BuiltinDraft | CustomDraft;
export type Node = TreeNode<Draft>;
/** A node of one of the kit's own kinds, once an extension has been ruled out. */
export type BuiltinNode = TreeNode<BuiltinDraft>;
export type TextNode = Node & { text: Text };

export const hasText = (node: Node): node is TextNode => "text" in node && Array.isArray((node as { text?: unknown }).text);

/** An entry in the "/" menu: what it is called and the block it makes. */
export type BlockKind = { key: string; label: string; hint: string; icon: LucideIcon; make: (text: Text) => Draft };

/**
 * A block type an app adds to the editor: a spoiler, a table of items, anything
 * Notion would call a block. The kit's own blocks follow the same rules.
 *
 * - `kinds` are its entries in the "/" menu; `shortcuts` map what is typed at the
 *   start of an empty line ("!! ") to one of those entries' keys.
 * - `holds` says which blocks may sit inside it, by type. Without it, none.
 * - `toggle` makes it behave like Notion's toggle: Enter on its own line starts
 *   its first child, and Enter on an empty last child steps back out.
 * - `Edit` draws it in the editor, from the parts the kit exports (BlockRow,
 *   BlockText, BlockList, Caption, useEditor). `View` draws it read-only in
 *   DocumentView. A block with `text` takes a caret; one without is selected whole.
 * - `focus` puts the caret somewhere inside a block without `text` (a table's
 *   first cell) when the editor is asked to focus it, for example right after it
 *   is made from the "/" menu. Return false to have it selected instead.
 *
 * An extension may take the `type` of one of the kit's own blocks (not a list),
 * to draw it differently: an app's picture block with a picker of its own, say.
 * Its `kinds`, if it gives any, then replace the kit's entries for that type.
 */
export type BlockExtension<Fields extends object = Record<string, unknown>> = {
  type: string;
  kinds?: BlockKind[];
  shortcuts?: Record<string, string>;
  holds?: (childType: string) => boolean;
  toggle?: boolean;
  /** `Fields` are the extension's own, typed for it: `BlockExtension<{ stars: number }>`. */
  Edit: ComponentType<{ block: Node & Fields; depth: number }>;
  View?: ComponentType<{ block: AnyBlock & Fields; depth: number }>;
  focus?: (element: HTMLElement, at: number | "end") => boolean;
};

/**
 * Which of the kit's "/" entries an app offers, and what they are called. Keys
 * are the entries' own: text, h1, h2, h3, bullet, numbered, todo, quote, divider,
 * image, video, bookmark. A hidden entry's typed shortcut goes with it; blocks of
 * that kind already in a document are still drawn.
 */
export type KindOptions = { hide?: string[]; labels?: Record<string, string>; hints?: Record<string, string> };

const BUILTIN_KINDS: BlockKind[] = [
  { key: "text", label: "Text", hint: "Plain words", icon: Type, make: (text) => ({ type: "paragraph", text }) },
  { key: "h1", label: "Heading 1", hint: "A big section heading", icon: Heading1, make: (text) => ({ type: "heading", level: 1, text }) },
  { key: "h2", label: "Heading 2", hint: "A medium heading", icon: Heading2, make: (text) => ({ type: "heading", level: 2, text }) },
  { key: "h3", label: "Heading 3", hint: "A small heading", icon: Heading3, make: (text) => ({ type: "heading", level: 3, text }) },
  { key: "bullet", label: "Bulleted list", hint: "A simple list", icon: List, make: (text) => ({ type: "bullet", text }) },
  { key: "numbered", label: "Numbered list", hint: "A list in order", icon: ListOrdered, make: (text) => ({ type: "numbered", text }) },
  { key: "todo", label: "To-do", hint: "Something to tick off", icon: ListTodo, make: (text) => ({ type: "check", checked: false, text }) },
  { key: "quote", label: "Quote", hint: "Something someone said", icon: Quote, make: (text) => ({ type: "quote", text }) },
  { key: "divider", label: "Divider", hint: "A line between parts", icon: Minus, make: () => ({ type: "divider" }) },
  { key: "image", label: "Image", hint: "A picture", icon: Image, make: () => ({ type: "image", caption: [], width: 1 }) },
  { key: "video", label: "Video", hint: "From YouTube or Vimeo", icon: SquarePlay, make: () => ({ type: "video", url: "", caption: [] }) },
  { key: "bookmark", label: "Link", hint: "A web page, as a card", icon: Bookmark, make: () => ({ type: "bookmark", url: "", title: "" }) },
];

/** Typed at the start of an empty block, these turn it into that kind. */
const BUILTIN_SHORTCUTS: Record<string, string> = {
  "- ": "bullet",
  "* ": "bullet",
  "1. ": "numbered",
  "[] ": "todo",
  "# ": "h1",
  "## ": "h2",
  "### ": "h3",
  "> ": "quote",
  "---": "divider",
};

/** Everything the editor knows about block types: the kit's, then an app's. */
export type Schema = {
  kinds: BlockKind[];
  /** The kinds a block of text can be turned into. */
  textKinds: BlockKind[];
  shortcuts: Record<string, string>;
  kind: (key: string) => BlockKind | undefined;
  kindOf: (node: Node) => BlockKind | undefined;
  extension: (type: string) => AnyExtension | undefined;
  nests: (type: string) => boolean;
  holds: (parent: string, child: string) => boolean;
  toggle: (type: string) => boolean;
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- each extension has fields of its own
export type AnyExtension = BlockExtension<any>;

export function schemaFor(extensions: AnyExtension[] = [], options: KindOptions = {}): Schema {
  const byType = new Map(extensions.map((x) => [x.type, x]));
  const hidden = new Set(options.hide ?? []);
  const builtin = BUILTIN_KINDS.filter((k) => !hidden.has(k.key) && byType.get(k.make([]).type)?.kinds === undefined).map((k) => ({
    ...k,
    label: options.labels?.[k.key] ?? k.label,
    hint: options.hints?.[k.key] ?? k.hint,
  }));
  const kinds = [...builtin, ...extensions.flatMap((x) => x.kinds ?? [])];
  const offered = new Set(kinds.map((k) => k.key));
  const shortcuts = Object.fromEntries(
    Object.entries(Object.assign({}, BUILTIN_SHORTCUTS, ...extensions.map((x) => x.shortcuts ?? {})) as Record<string, string>).filter(([, key]) => offered.has(key)),
  );
  const holds = (parent: string, child: string) => {
    const x = byType.get(parent);
    if (x !== undefined) return x.holds?.(child) ?? false;
    return isListType(parent) && isListType(child);
  };
  const nests = (type: string) => {
    const x = byType.get(type);
    return x !== undefined ? x.holds !== undefined : isListType(type);
  };
  return {
    kinds,
    textKinds: kinds.filter((k) => "text" in k.make([])),
    shortcuts,
    kind: (key) => kinds.find((k) => k.key === key),
    kindOf: (node) =>
      kinds.find((k) => {
        const made = k.make([]) as { type: string; level?: number };
        return made.type === node.type && (made.type !== "heading" || made.level === (node as { level?: number }).level);
      }),
    extension: (type) => byType.get(type),
    nests,
    holds,
    toggle: (type) => byType.get(type)?.toggle === true,
  };
}

/** From the stored shape to the editor's, giving every block its children. */
export const toNodes = (blocks: AnyBlock[]): Node[] =>
  blocks.map((b) => ({ ...b, children: Array.isArray((b as { children?: unknown }).children) ? toNodes((b as { children: AnyBlock[] }).children) : [] }) as Node);

/** Back to the stored shape: only the kinds that hold children keep them. */
export const toBlocks = (nodes: Node[], schema: Schema): AnyBlock[] =>
  nodes.map((n) => {
    const { children, ...rest } = n;
    return (schema.nests(n.type) ? { ...rest, children: toBlocks(children, schema) } : rest) as AnyBlock;
  });

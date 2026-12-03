import { Bookmark, Heading1, Heading2, Heading3, Image, List, ListOrdered, ListTodo, Minus, Quote, SquarePlay, Type, type LucideIcon } from "lucide-react";
import type { Block, Text } from "../../../src/documents/model.ts";
import type { TreeNode } from "./tree.ts";

/** A block as the editor holds it: every kind has children, so the tree helpers work on all of them. */
type Flat<B> = B extends unknown ? Omit<B, "children" | "id"> : never;
export type Draft = Flat<Block>;
export type Node = TreeNode<Draft>;
export type TextNode = Extract<Node, { text: Text }>;

export const hasText = (node: Node): node is TextNode => "text" in node;

export type BlockKind = { key: string; label: string; hint: string; icon: LucideIcon; make: (text: Text) => Draft };

export const BLOCK_KINDS: BlockKind[] = [
  { key: "text", label: "Text", hint: "Plain words", icon: Type, make: (text) => ({ type: "paragraph", text }) },
  { key: "h1", label: "Heading 1", hint: "A big section heading", icon: Heading1, make: (text) => ({ type: "heading", level: 1, text }) },
  { key: "h2", label: "Heading 2", hint: "A medium heading", icon: Heading2, make: (text) => ({ type: "heading", level: 2, text }) },
  { key: "h3", label: "Heading 3", hint: "A small heading", icon: Heading3, make: (text) => ({ type: "heading", level: 3, text }) },
  { key: "bullet", label: "Bulleted list", hint: "A simple list", icon: List, make: (text) => ({ type: "bullet", text }) },
  { key: "numbered", label: "Numbered list", hint: "A list in order", icon: ListOrdered, make: (text) => ({ type: "numbered", text }) },
  { key: "todo", label: "To-do", hint: "Something to tick off", icon: ListTodo, make: (text) => ({ type: "check", checked: false, text }) },
  { key: "quote", label: "Quote", hint: "Something someone said", icon: Quote, make: (text) => ({ type: "quote", text }) },
  { key: "divider", label: "Divider", hint: "A line between parts", icon: Minus, make: () => ({ type: "divider" }) },
  { key: "image", label: "Image", hint: "A photo, or a picture from the web", icon: Image, make: () => ({ type: "image", caption: [], width: 1 }) },
  { key: "video", label: "Video", hint: "From YouTube or Vimeo", icon: SquarePlay, make: () => ({ type: "video", url: "", caption: [] }) },
  { key: "bookmark", label: "Link", hint: "A web page, as a card", icon: Bookmark, make: () => ({ type: "bookmark", url: "", title: "" }) },
];

/** The kinds a block of text can be turned into. */
export const TEXT_KINDS = BLOCK_KINDS.filter((k) => "text" in k.make([]));

export const kindOf = (node: Node): BlockKind =>
  BLOCK_KINDS.find((k) => {
    const made = k.make([]);
    return made.type === node.type && (made.type !== "heading" || (node.type === "heading" && made.level === node.level));
  })!;

/** Typed at the start of an empty block, these turn it into that kind. */
export const MARKDOWN_SHORTCUTS: Record<string, string> = {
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

/** From the stored shape to the editor's, giving every block its children. */
export const toNodes = (blocks: Block[]): Node[] => blocks.map((b) => ({ ...b, children: "children" in b ? toNodes(b.children) : [] }) as Node);

/** Back to the stored shape: only list items keep children. */
export const toBlocks = (nodes: Node[]): Block[] =>
  nodes.map((n) => {
    const { children, ...rest } = n;
    return (nests(n.type) ? { ...rest, children: toBlocks(children) } : rest) as Block;
  });

export const nests = (type: Node["type"]): boolean => type === "bullet" || type === "numbered" || type === "check";

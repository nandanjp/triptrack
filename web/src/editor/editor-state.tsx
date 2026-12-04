import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { AnyBlock } from "@/lib/document.ts";
import { contains, flat, insert, locate, remove, update } from "@/lib/tree.ts";
import { setCaret } from "@/lib/rich-text-dom.ts";
import { hasText, schemaFor, toBlocks, toNodes, type AnyExtension, type Draft, type Node, type Schema } from "./kinds.ts";

type FocusAt = number | "end";
type Drop = { id: number; side: "before" | "after" };

/** Uploads a picture and says where it can be loaded from; see DocumentEditor. */
export type UploadImage = (file: File, progress: (share: number) => void) => Promise<{ src: string; ref?: string; aspect?: number }>;

/** Refuses a link a reader's browser would load or open: why, or null to take it. */
export type CheckLink = (url: string, kind: "image" | "video" | "bookmark") => string | null;

type Editor = {
  schema: Schema;
  uploadImage?: UploadImage;
  checkLink?: CheckLink;
  blocks: Node[];
  /** Bumped when a block's text is replaced from outside its own element. */
  rev: (id: number) => number;
  /** Changes a block and tells the owner, saying whether it was typing. */
  edit: (id: number, fn: (node: Node) => Node, opts?: { typing?: boolean; rewrite?: boolean }) => void;
  create: (parentId: number | null, afterId: number | null, draft: Draft, opts?: { focus?: boolean }) => number;
  remove: (id: number) => void;
  move: (id: number, parentId: number | null, afterId: number | null) => void;
  focus: (id: number, at?: FocusAt) => void;
  /**
   * The block picked as a whole — a picture, video, link card or divider, which
   * have no caret of their own. While one is, Backspace or Delete removes it,
   * Enter starts a line below it and the arrows move on, as in Notion.
   */
  selected: number | null;
  select: (id: number | null) => void;
  drag: { id: number | null; drop: Drop | null; start: (id: number) => void; over: (drop: Drop | null) => void; end: () => void };
};

const Ctx = createContext<Editor | null>(null);

export function useEditor(): Editor {
  const editor = useContext(Ctx);
  if (!editor) throw new Error("useEditor outside DocumentProvider");
  return editor;
}

const TYPING = 1;
const CHANGE = 0;

/** New blocks are numbered here, above any the document already has, so one can be focused before it is saved. */
const nextId = (nodes: Node[]): number => nodes.reduce((max, n) => Math.max(max, n.id, nextId(n.children) - 1), 0) + 1;

/**
 * Holds a document's tree. Edits apply here, and `onChange` hears every one, with
 * the document in its stored shape and whether it was typing (save after a
 * pause) or a change of structure (save soon). Saving is the owner's.
 */
export function DocumentProvider({
  initial,
  onChange,
  uploadImage,
  checkLink,
  extensions,
  children,
}: {
  initial: AnyBlock[];
  onChange?: (blocks: AnyBlock[], cause: "typing" | "change") => void;
  uploadImage?: UploadImage;
  checkLink?: CheckLink;
  extensions?: AnyExtension[];
  children: ReactNode;
}) {
  // Built once: an app's extensions are fixed for the life of an editor.
  const [schema] = useState(() => schemaFor(extensions));
  const [blocks, setBlocks] = useState(() => toNodes(initial));
  const [revs, setRevs] = useState<Record<number, number>>({});
  const [dragId, setDragId] = useState<number | null>(null);
  const [drop, setDrop] = useState<Drop | null>(null);
  const [pendingFocus, setPendingFocus] = useState<{ id: number; at: FocusAt } | null>(null);
  const [selected, setSelected] = useState<number | null>(null);

  const tree = useRef(blocks);
  const counter = useRef(nextId(blocks));
  const listener = useRef(onChange);
  listener.current = onChange;
  const schedule = useCallback(
    (cause: number) => {
      listener.current?.(toBlocks(tree.current, schema), cause === TYPING ? "typing" : "change");
    },
    [schema],
  );

  useEffect(() => {
    if (!pendingFocus) return;
    const el = document.querySelector<HTMLElement>(`[data-text="${pendingFocus.id}"]`);
    if (el) setCaret(el, pendingFocus.at);
    setPendingFocus(null);
  }, [pendingFocus]);

  const commit = useCallback((next: Node[]) => {
    tree.current = next;
    setBlocks(next);
  }, []);

  /** Puts the caret in a block with text, or selects one without. */
  const land = useCallback((node: Node, at: FocusAt) => {
    if (hasText(node)) {
      setSelected(null);
      setPendingFocus({ id: node.id, at });
    } else setSelected(node.id);
  }, []);

  // The keys of a selected block. On the window, because a selected block holds
  // no caret: the text that had one is blurred, so typing cannot edit it unseen.
  useEffect(() => {
    if (selected === null) return;
    (document.activeElement as HTMLElement | null)?.blur?.();
    const onKey = (e: KeyboardEvent) => {
      // The target is an element when focus is somewhere, the window or document otherwise.
      if (e.target instanceof Element && e.target.closest("input, textarea, [contenteditable=true]")) return;
      const order = flat(tree.current);
      const index = order.findIndex((n) => n.id === selected);
      const node = order[index];
      if (node === undefined) return setSelected(null);
      const place = locate(tree.current, selected)!;

      if (e.key === "Backspace" || e.key === "Delete") {
        e.preventDefault();
        const before = order[index - 1];
        const after = order.slice(index + 1).find((n) => !contains(node, n.id));
        commit(remove(tree.current, selected));
        schedule(CHANGE);
        setSelected(null);
        // Where the caret goes next: the block above, else below, else a fresh line.
        if (before !== undefined) land(before, "end");
        else if (after !== undefined) land(after, 0);
        else {
          const id = counter.current++;
          commit(insert(tree.current, null, null, { type: "paragraph", text: [], id, children: [] } as Node));
          schedule(CHANGE);
          setPendingFocus({ id, at: 0 });
        }
      } else if (e.key === "Enter") {
        e.preventDefault();
        const id = counter.current++;
        commit(insert(tree.current, place.parent?.id ?? null, selected, { type: "paragraph", text: [], id, children: [] } as Node));
        schedule(CHANGE);
        setSelected(null);
        setPendingFocus({ id, at: 0 });
      } else if (e.key === "ArrowUp" || e.key === "ArrowDown") {
        const to = order[index + (e.key === "ArrowUp" ? -1 : 1)];
        if (to === undefined) return;
        e.preventDefault();
        land(to, e.key === "ArrowUp" ? "end" : 0);
      } else if (e.key === "Escape") setSelected(null);
    };
    // A press anywhere but on the selected block lets it go.
    const onDown = (e: PointerEvent) => {
      if (!(e.target instanceof Element && e.target.closest(`[data-block="${selected}"]`))) setSelected(null);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointerdown", onDown);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pointerdown", onDown);
    };
  }, [selected, commit, land]); // eslint-disable-line react-hooks/exhaustive-deps

  const editor = useMemo<Editor>(
    () => ({
      schema,
      uploadImage,
      checkLink,
      blocks,
      rev: (id) => revs[id] ?? 0,
      edit: (id, fn, opts) => {
        commit(update(tree.current, id, fn));
        if (opts?.rewrite) setRevs((r) => ({ ...r, [id]: (r[id] ?? 0) + 1 }));
        schedule(opts?.typing ? TYPING : CHANGE);
      },
      create: (parentId, afterId, draft, opts) => {
        const id = counter.current++;
        commit(insert(tree.current, parentId, afterId, { ...draft, id, children: [] } as Node));
        if (opts?.focus && "text" in draft) setPendingFocus({ id, at: 0 });
        schedule(CHANGE);
        return id;
      },
      remove: (id) => {
        commit(remove(tree.current, id));
        schedule(CHANGE);
      },
      move: (id, parentId, afterId) => {
        const place = locate(tree.current, id);
        if (!place || id === afterId || id === parentId || contains(place.node, parentId ?? -1)) return;
        commit(insert(remove(tree.current, id), parentId, afterId, place.node));
        schedule(CHANGE);
      },
      focus: (id, at = "end") => {
        setSelected(null);
        setPendingFocus({ id, at });
      },
      selected,
      select: setSelected,
      drag: {
        id: dragId,
        drop,
        start: setDragId,
        over: setDrop,
        end: () => {
          setDragId(null);
          setDrop(null);
        },
      },
    }),
    [schema, uploadImage, checkLink, blocks, revs, dragId, drop, commit, schedule, selected],
  );

  return <Ctx.Provider value={editor}>{children}</Ctx.Provider>;
}

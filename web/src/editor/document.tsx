import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { Block } from "../../../src/documents/model.ts";
import { contains, insert, locate, remove, update } from "./tree.ts";
import { setCaret } from "./dom.ts";
import { toBlocks, toNodes, type Draft, type Node } from "./kinds.ts";

type FocusAt = number | "end";
type Drop = { id: number; side: "before" | "after" };

/** What the document is about: it decides where pictures are kept and where saves go. */
export type DocumentOwner = { tripId: string; kind: "days" | "bookings"; id: string };

type Editor = {
  owner: DocumentOwner;
  blocks: Node[];
  /** Bumped when a block's text is replaced from outside its own element. */
  rev: (id: number) => number;
  /** Changes a block locally and saves the document: after a pause when typing, else soon. */
  edit: (id: number, fn: (node: Node) => Node, opts?: { typing?: boolean; rewrite?: boolean }) => void;
  create: (parentId: number | null, afterId: number | null, draft: Draft, opts?: { focus?: boolean }) => number;
  remove: (id: number) => void;
  move: (id: number, parentId: number | null, afterId: number | null) => void;
  focus: (id: number, at?: FocusAt) => void;
  drag: { id: number | null; drop: Drop | null; start: (id: number) => void; over: (drop: Drop | null) => void; end: () => void };
};

const Ctx = createContext<Editor | null>(null);

export function useEditor(): Editor {
  const editor = useContext(Ctx);
  if (!editor) throw new Error("useEditor outside DocumentProvider");
  return editor;
}

const TYPING_DELAY_MS = 700;
const CHANGE_DELAY_MS = 150;
/** A browser sends a keepalive request only up to 64 KB, so a bigger last save is not attempted on close. */
const KEEPALIVE_LIMIT = 60_000;

/** New blocks are numbered here, above any the document already has, so one can be focused before it is saved. */
const nextId = (nodes: Node[]): number => nodes.reduce((max, n) => Math.max(max, n.id, nextId(n.children) - 1), 0) + 1;

export type SaveState = { kind: "saved" } | { kind: "saving" } | { kind: "failed"; message: string } | { kind: "conflict"; blocks: Block[]; revision: number };

/**
 * Holds a document's tree and keeps the server in step with it. Edits apply
 * locally first and the whole document is saved after a pause, one save at a
 * time, each naming the revision it was made on. A save refused because someone
 * else saved first stops the saving: the page says so and offers their version,
 * rather than overwriting it (ADR-0020).
 */
export function DocumentProvider({
  owner,
  initial,
  revision,
  onState,
  children,
}: {
  owner: DocumentOwner;
  initial: Block[];
  revision: number;
  onState: (state: SaveState) => void;
  children: ReactNode;
}) {
  const [blocks, setBlocks] = useState(() => toNodes(initial));
  const [revs, setRevs] = useState<Record<number, number>>({});
  const [dragId, setDragId] = useState<number | null>(null);
  const [drop, setDrop] = useState<Drop | null>(null);
  const [pendingFocus, setPendingFocus] = useState<{ id: number; at: FocusAt } | null>(null);

  const tree = useRef(blocks);
  const counter = useRef(nextId(blocks));
  const saved = useRef(revision);
  const dirty = useRef(false);
  const sending = useRef(false);
  const stopped = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const url = `/api/trips/${owner.tripId}/${owner.kind}/${owner.id}/document`;

  const send = useCallback(
    async (keepalive = false) => {
      clearTimeout(timer.current);
      if (sending.current || stopped.current || !dirty.current) return;
      const body = JSON.stringify({ blocks: toBlocks(tree.current), revision: saved.current });
      if (keepalive && body.length > KEEPALIVE_LIMIT) return;
      sending.current = true;
      dirty.current = false;
      onState({ kind: "saving" });
      try {
        const res = await fetch(url, { method: "PUT", keepalive, headers: { "content-type": "application/json" }, body });
        const answer = (await res.json().catch(() => ({}))) as { blocks?: Block[]; revision?: number; error?: string };
        if (res.status === 409) {
          stopped.current = true;
          onState({ kind: "conflict", blocks: answer.blocks ?? [], revision: answer.revision ?? 0 });
          return;
        }
        if (!res.ok) throw new Error(answer.error ?? res.statusText);
        saved.current = answer.revision ?? saved.current + 1;
        onState({ kind: "saved" });
      } catch (err) {
        // Kept dirty, so the next edit tries again with everything.
        dirty.current = true;
        onState({ kind: "failed", message: err instanceof Error ? err.message : String(err) });
      } finally {
        sending.current = false;
      }
      // Anything typed while that save was in flight goes next.
      if (dirty.current && !stopped.current) timer.current = setTimeout(() => void send(), CHANGE_DELAY_MS);
    },
    [url, onState],
  );

  const schedule = useCallback(
    (delay: number) => {
      dirty.current = true;
      clearTimeout(timer.current);
      timer.current = setTimeout(() => void send(), delay);
    },
    [send],
  );

  // Typing that has not been saved yet must not be lost to a closed tab or a new page.
  useEffect(() => {
    const flush = () => void send(true);
    window.addEventListener("pagehide", flush);
    return () => {
      window.removeEventListener("pagehide", flush);
      flush();
    };
  }, [send]);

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

  const editor = useMemo<Editor>(
    () => ({
      owner,
      blocks,
      rev: (id) => revs[id] ?? 0,
      edit: (id, fn, opts) => {
        commit(update(tree.current, id, fn));
        if (opts?.rewrite) setRevs((r) => ({ ...r, [id]: (r[id] ?? 0) + 1 }));
        schedule(opts?.typing ? TYPING_DELAY_MS : CHANGE_DELAY_MS);
      },
      create: (parentId, afterId, draft, opts) => {
        const id = counter.current++;
        commit(insert(tree.current, parentId, afterId, { ...draft, id, children: [] } as Node));
        if (opts?.focus && "text" in draft) setPendingFocus({ id, at: 0 });
        schedule(CHANGE_DELAY_MS);
        return id;
      },
      remove: (id) => {
        commit(remove(tree.current, id));
        schedule(CHANGE_DELAY_MS);
      },
      move: (id, parentId, afterId) => {
        const place = locate(tree.current, id);
        if (!place || id === afterId || id === parentId || contains(place.node, parentId ?? -1)) return;
        commit(insert(remove(tree.current, id), parentId, afterId, place.node));
        schedule(CHANGE_DELAY_MS);
      },
      focus: (id, at = "end") => setPendingFocus({ id, at }),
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
    [owner, blocks, revs, dragId, drop, commit, schedule],
  );

  return <Ctx.Provider value={editor}>{children}</Ctx.Provider>;
}

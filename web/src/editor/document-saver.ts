import type { Block } from "../../../src/documents/model.ts";

/*
 * Keeps the server in step with a day's or a booking's document while it is
 * edited (ADR-0020). The kit's editor reports every change; this saves the whole
 * document after a pause, one save at a time, each naming the revision it was
 * made on. A save refused because someone else saved first stops the saving: the
 * page says so and offers their version, rather than overwriting it.
 */

export const TYPING_DELAY_MS = 700;
export const CHANGE_DELAY_MS = 150;
/** A browser sends a keepalive request only up to 64 KB, so a bigger last save is not attempted on close. */
const KEEPALIVE_LIMIT = 60_000;

export type DocumentSaveState = { kind: "saved" } | { kind: "saving" } | { kind: "failed"; message: string } | { kind: "conflict"; blocks: Block[]; revision: number };

type DocumentSaver = {
  /** The document as it now stands, and whether it was typing (save after a pause) or a change of structure (save soon). */
  change: (blocks: Block[], cause: "typing" | "change") => void;
  /** Saves now if anything is unsaved. `keepalive` lets the request outlive a closing page. */
  flush: (keepalive?: boolean) => Promise<void>;
};

export function documentSaver({
  url,
  revision,
  onState,
  send = fetch,
}: {
  url: string;
  revision: number;
  onState: (state: DocumentSaveState) => void;
  send?: typeof fetch;
}): DocumentSaver {
  let latest: Block[] = [];
  let saved = revision;
  let dirty = false;
  let sending = false;
  let stopped = false;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const schedule = (delay: number) => {
    clearTimeout(timer);
    timer = setTimeout(() => void flush(), delay);
  };

  async function flush(keepalive = false): Promise<void> {
    clearTimeout(timer);
    if (sending || stopped || !dirty) return;
    const body = JSON.stringify({ blocks: latest, revision: saved });
    if (keepalive && body.length > KEEPALIVE_LIMIT) return;
    sending = true;
    dirty = false;
    onState({ kind: "saving" });
    try {
      const res = await send(url, { method: "PUT", keepalive, headers: { "content-type": "application/json" }, body });
      const answer = (await res.json().catch(() => ({}))) as { blocks?: Block[]; revision?: number; error?: string };
      if (res.status === 409) {
        stopped = true;
        onState({ kind: "conflict", blocks: answer.blocks ?? [], revision: answer.revision ?? 0 });
        return;
      }
      if (!res.ok) throw new Error(answer.error ?? res.statusText);
      saved = answer.revision ?? saved + 1;
      onState({ kind: "saved" });
    } catch (err) {
      // Kept dirty, so the next edit tries again with everything. Not retried on
      // its own: a save the server refuses would be refused again.
      dirty = true;
      onState({ kind: "failed", message: err instanceof Error ? err.message : String(err) });
      return;
    } finally {
      sending = false;
    }
    // Anything typed while that save was in flight goes next.
    if (dirty && !stopped) schedule(CHANGE_DELAY_MS);
  }

  return {
    change: (blocks, cause) => {
      latest = blocks;
      dirty = true;
      schedule(cause === "typing" ? TYPING_DELAY_MS : CHANGE_DELAY_MS);
    },
    flush,
  };
}

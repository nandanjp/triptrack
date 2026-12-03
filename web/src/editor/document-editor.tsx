import { useCallback, useEffect, useState } from "react";
import type { Block } from "../../../src/documents/model.ts";
import { Button } from "@/ui/button.tsx";
import { BlockList } from "./blocks.tsx";
import { DocumentProvider, useEditor, type DocumentOwner, type SaveState } from "./document.tsx";
import { plain } from "./spans.ts";

type Loaded = { blocks: Block[]; revision: number; generation: number };

/**
 * A day's or a booking's document, edited in place: Notion's blocks, with
 * pictures, video and links. Loads once; afterwards the page is the truth and
 * the server is kept in step, until someone else's save gets there first.
 */
export function DocumentEditor({ owner }: { owner: DocumentOwner }) {
  const [doc, setDoc] = useState<Loaded | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [state, setState] = useState<SaveState>({ kind: "saved" });

  useEffect(() => {
    fetch(`/api/trips/${owner.tripId}/${owner.kind}/${owner.id}/document`)
      .then(async (res) => {
        const body = (await res.json()) as { blocks: Block[]; revision: number; error?: string };
        if (!res.ok) throw new Error(body.error ?? res.statusText);
        setDoc({ blocks: body.blocks, revision: body.revision, generation: 0 });
      })
      .catch((e: unknown) => setError(e instanceof Error ? e.message : String(e)));
  }, [owner.tripId, owner.kind, owner.id]);

  const onState = useCallback((next: SaveState) => setState(next), []);

  if (error !== null) return <p className="text-sm text-danger">{error}</p>;
  if (doc === null) return <div className="h-24 animate-pulse rounded-control bg-tint-hover" />;

  return (
    <div>
      {state.kind === "conflict" && (
        <div role="alert" className="mb-3 ml-12 flex flex-wrap items-center gap-3 rounded-surface bg-tag-orange-bg max-md:ml-10 px-3 py-2 text-sm text-tag-orange-ink">
          <span className="min-w-0 flex-1">Someone else on the trip changed this page while you were writing, so your latest changes were not saved.</span>
          <Button
            size="sm"
            onClick={() => {
              // Their version replaces this one; a new generation remounts every block on it.
              setDoc({ blocks: state.blocks, revision: state.revision, generation: doc.generation + 1 });
              setState({ kind: "saved" });
            }}
          >
            Show their version
          </Button>
        </div>
      )}
      {state.kind === "failed" && (
        <p role="alert" className="mb-3 ml-12 rounded-surface bg-danger-tint max-md:ml-10 px-3 py-2 text-sm">
          A change could not be saved ({state.message}). It will be tried again with your next edit.
        </p>
      )}
      <DocumentProvider key={doc.generation} owner={owner} initial={doc.blocks} revision={doc.revision} onState={onState}>
        <Body saving={state.kind === "saving"} />
      </DocumentProvider>
    </div>
  );
}

function Body({ saving }: { saving: boolean }) {
  const ed = useEditor();

  // Clicking the empty space under the last block continues the page, as in Notion.
  const continuePage = () => {
    const last = ed.blocks.at(-1);
    if (last?.type === "paragraph" && plain(last.text) === "") ed.focus(last.id);
    else ed.create(null, last?.id ?? null, { type: "paragraph", text: [] }, { focus: true });
  };

  return (
    // Room on the left for the margin controls, which hang outside each block. The
    // space under the blocks gives way to the first one, so starting to write in an
    // empty page does not make it taller.
    <div className="relative flex min-h-24 flex-col pl-12 max-md:pl-10">
      <BlockList blocks={ed.blocks} />
      <button type="button" aria-label="Continue writing" className="flex min-h-16 w-full flex-1 cursor-text items-start" onClick={continuePage}>
        {ed.blocks.length === 0 && <span className="mt-px px-0.5 py-[3px] text-left text-ink-tertiary">Write about it, or type “/” for pictures, video and links</span>}
      </button>
      <span aria-live="polite" className="absolute top-0 right-0 text-caption text-ink-tertiary">
        {saving && "Saving…"}
      </span>
    </div>
  );
}

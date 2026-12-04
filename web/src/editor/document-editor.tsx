import type { AnyBlock } from "@/lib/document.ts";
import { plain } from "@/lib/rich-text.ts";
import { BlockList } from "./blocks.tsx";
import { useImperativeHandle, useRef, type Ref } from "react";
import { DocumentProvider, useEditor, type CheckLink, type ImageExtras, type OnLink, type ProviderProps, type UploadImage } from "./editor-state.tsx";
import { hasText, toBlocks } from "./kinds.ts";

/**
 * A Notion-style page of blocks, edited in place: text, headings, lists, to-dos,
 * quotes, dividers, pictures, video and link cards. Enter splits, Backspace at the
 * start joins, Tab nests, "/" opens the list of blocks, and blocks without words
 * are selected and removed like Notion's. It holds the document while it is
 * edited and reports every change; storing it is the owner's.
 *
 * Remount it (with a `key`) to replace the document from outside, for example
 * with a newer version saved elsewhere.
 */
/** What an owner can do to an editor from outside it: `ref={handle}`. */
export type DocumentEditorHandle = {
  /** Puts the caret in a block, the first when no id is given (from a title, on Enter). */
  focus: (id?: number, at?: number | "end") => void;
  /** The document as it stands, in its stored shape. */
  blocks: () => AnyBlock[];
};

export function DocumentEditor({
  initial,
  onChange,
  uploadImage,
  checkLink,
  onLink,
  imageExtras,
  extensions,
  kinds,
  newId,
  ref,
  placeholder = "Write, or type “/” for headings, pictures, video and links",
  className,
}: ProviderProps & {
  ref?: Ref<DocumentEditorHandle>;
  placeholder?: string;
  className?: string;
}) {
  return (
    <DocumentProvider
      initial={initial}
      onChange={onChange}
      uploadImage={uploadImage}
      checkLink={checkLink}
      onLink={onLink}
      imageExtras={imageExtras}
      extensions={extensions}
      kinds={kinds}
      newId={newId}
    >
      <Body placeholder={placeholder} className={className} handle={ref} />
    </DocumentProvider>
  );
}

function Body({ placeholder, className, handle }: { placeholder: string; className?: string; handle?: Ref<DocumentEditorHandle> }) {
  const ed = useEditor();
  const latest = useRef(ed);
  latest.current = ed;
  useImperativeHandle(
    handle,
    () => ({
      focus: (id, at = 0) => {
        const target = id ?? latest.current.blocks[0]?.id;
        if (target !== undefined) latest.current.focus(target, at);
        else latest.current.create(null, null, { type: "paragraph", text: [] }, { focus: true });
      },
      blocks: () => toBlocks(latest.current.blocks, latest.current.schema),
    }),
    [],
  );

  // Clicking the empty space under the last block continues the page, as in Notion.
  const continuePage = () => {
    const last = ed.blocks.at(-1);
    if (last?.type === "paragraph" && hasText(last) && plain(last.text) === "") ed.focus(last.id);
    else ed.create(null, last?.id ?? null, { type: "paragraph", text: [] }, { focus: true });
  };

  return (
    // Room on the left for the margin controls, which hang outside each block.
    // The gutter is the margin controls' (HandleRow, 46px) and is always 3rem. A page may pull the
    // editor left to line its text up with a title, but by no more than its own padding, or the
    // controls land on whatever is beside the page. Phones have neither gutter nor controls.
    <div ref={ed.root} className={`relative flex min-h-24 flex-col pl-12 max-sm:pl-0 ${className ?? ""}`}>
      <BlockList blocks={ed.blocks} />
      <button type="button" aria-label="Continue writing" className="flex min-h-16 w-full flex-1 cursor-text items-start" onClick={continuePage}>
        {ed.blocks.length === 0 && <span className="mt-px px-0.5 py-[3px] text-left text-ink-tertiary">{placeholder}</span>}
      </button>
    </div>
  );
}

export type { CheckLink, ImageExtras, OnLink, UploadImage };

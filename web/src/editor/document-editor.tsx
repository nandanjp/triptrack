import type { AnyBlock } from "@/lib/document.ts";
import { plain } from "@/lib/rich-text.ts";
import { BlockList } from "./blocks.tsx";
import { DocumentProvider, useEditor, type CheckLink, type UploadImage } from "./editor-state.tsx";
import { hasText, type AnyExtension } from "./kinds.ts";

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
export function DocumentEditor({
  initial,
  onChange,
  uploadImage,
  checkLink,
  extensions,
  placeholder = "Write, or type “/” for headings, pictures, video and links",
  className,
}: {
  initial: AnyBlock[];
  /** Every edit, with whether it was typing (save after a pause) or a change of structure (save soon). */
  onChange?: (blocks: AnyBlock[], cause: "typing" | "change") => void;
  /** Turns a chosen, dropped or pasted file into a loadable picture. Without it, pictures are links only. */
  uploadImage?: UploadImage;
  /** The owner's rule for links to pictures, videos and pages: why one is refused, or null. */
  checkLink?: CheckLink;
  /** An app's own block types (see BlockExtension), offered alongside the kit's. */
  extensions?: AnyExtension[];
  placeholder?: string;
  className?: string;
}) {
  return (
    <DocumentProvider initial={initial} onChange={onChange} uploadImage={uploadImage} checkLink={checkLink} extensions={extensions}>
      <Body placeholder={placeholder} className={className} />
    </DocumentProvider>
  );
}

function Body({ placeholder, className }: { placeholder: string; className?: string }) {
  const ed = useEditor();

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
    <div className={`relative flex min-h-24 flex-col pl-12 max-sm:pl-0 ${className ?? ""}`}>
      <BlockList blocks={ed.blocks} />
      <button type="button" aria-label="Continue writing" className="flex min-h-16 w-full flex-1 cursor-text items-start" onClick={continuePage}>
        {ed.blocks.length === 0 && <span className="mt-px px-0.5 py-[3px] text-left text-ink-tertiary">{placeholder}</span>}
      </button>
    </div>
  );
}

export type { CheckLink, UploadImage };

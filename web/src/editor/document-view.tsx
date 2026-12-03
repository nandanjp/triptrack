import type { Block, Text } from "../../../src/documents/model.ts";
import { cn } from "@/lib/utils.ts";
import { spansToHtml } from "./dom.ts";

/* A document's words, read-only: what the public link shows of a day. Pictures,
   video and link cards never reach it (ADR-0020), so only the kinds of text are drawn. */

/** Safe as HTML: spansToHtml escapes the text and drops any link that is not a web or mail address. */
const Words = ({ text, className }: { text: Text; className?: string }) => (
  <span className={cn("break-words whitespace-pre-wrap", className)} dangerouslySetInnerHTML={{ __html: spansToHtml(text) }} />
);

export function DocumentView({ blocks, className }: { blocks: Block[]; className?: string }) {
  if (blocks.length === 0) return null;
  return <div className={cn("grid gap-1 text-sm text-ink-secondary [&_a]:underline [&_a]:decoration-accent/50", className)}>{blocks.map(render)}</div>;
}

function render(block: Block) {
  switch (block.type) {
    case "paragraph":
      return <p key={block.id}>{block.text.length === 0 ? " " : <Words text={block.text} />}</p>;
    case "heading":
      return (
        <p key={block.id} className="mt-1 font-semibold text-ink">
          <Words text={block.text} />
        </p>
      );
    case "quote":
      return (
        <blockquote key={block.id} className="border-l-2 border-ink pl-3">
          <Words text={block.text} />
        </blockquote>
      );
    case "divider":
      return <hr key={block.id} className="my-1 border-hairline" />;
    case "bullet":
    case "numbered":
    case "check":
      return (
        <div key={block.id} className="flex gap-2">
          <span aria-hidden className="w-4 shrink-0 text-ink-tertiary">
            {block.type === "check" ? (block.checked ? "☑" : "☐") : "•"}
          </span>
          <div className="min-w-0">
            <Words text={block.text} className={cn(block.type === "check" && block.checked && "line-through")} />
            {block.children.length > 0 && <DocumentView blocks={block.children} className="mt-1" />}
          </div>
        </div>
      );
    default:
      return null;
  }
}

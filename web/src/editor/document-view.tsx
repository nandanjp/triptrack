import { createContext, useContext, type ReactNode } from "react";
import { ExternalLink, Globe } from "lucide-react";
import type { AnyBlock, Block } from "@/lib/document.ts";
import { hostOf, isSafeHref, videoEmbed } from "@/lib/embed.ts";
import type { Span, Text } from "@/lib/rich-text.ts";
import { cn } from "@/lib/utils.ts";
import { Image } from "@/ui/image.tsx";
import type { AnyExtension } from "./kinds.ts";

/*
 * A document read-only, for readers: what DocumentEditor writes, drawn as React
 * elements, never as HTML. A link that is not a web or mail address is dropped
 * to its words. An app's own blocks are drawn by their extension's `View`.
 */

const Extensions = createContext<Map<string, AnyExtension>>(new Map());

/** How much room a document takes: a page of its own, or `compact`, inside a list or card. */
export type Density = "page" | "compact";
const Dense = createContext<Density>("page");

const safe = isSafeHref;

export function Spans({ text }: { text: Text }) {
  return text.map((span, i) => <SpanView key={i} span={span} />);
}

function SpanView({ span }: { span: Span }) {
  let node: ReactNode = span.text;
  if (span.code) node = <code className="rounded-[3px] bg-tint-hover px-1 py-0.5 font-mono text-[0.9em] text-danger">{node}</code>;
  if (span.bold) node = <strong className="font-semibold">{node}</strong>;
  if (span.italic) node = <em>{node}</em>;
  if (span.strike) node = <s>{node}</s>;
  if (span.page !== undefined) node = <span className="font-medium text-accent-text">{node}</span>;
  else if (span.href !== undefined && safe(span.href)) {
    node = (
      <a href={span.href} target="_blank" rel="noreferrer nofollow ugc" className="underline decoration-ink-tertiary underline-offset-2 hover:decoration-ink">
        {node}
      </a>
    );
  }
  return node;
}

const HEADINGS = {
  page: { 1: "text-h1 mt-10 mb-1", 2: "text-h2 mt-8 mb-1", 3: "text-h3 mt-6 mb-0.5" },
  // Inside a list, a heading ranks by weight more than size, so it never outgrows what holds it.
  compact: { 1: "text-lg font-semibold mt-4 mb-0.5", 2: "text-base font-semibold mt-3 mb-0.5", 3: "text-sm font-semibold mt-2" },
} as const;
const SPACE = {
  page: { p: "my-2 leading-relaxed", quote: "my-4 px-4 text-lg", figure: "my-6", divider: "my-6", list: "my-1" },
  compact: { p: "my-1", quote: "my-2 px-3", figure: "my-3", divider: "my-3", list: "my-0.5" },
} as const;
const BULLETS = ["list-disc", "list-[circle]", "list-[square]"];

/** Draws `blocks`. Pass the same `extensions` the editor was given, for an app's own blocks. */
export function DocumentView({ blocks, extensions, density = "page", className }: { blocks: AnyBlock[]; extensions?: AnyExtension[]; density?: Density; className?: string }) {
  return (
    <Extensions value={new Map((extensions ?? []).map((x) => [x.type, x]))}>
      <Dense value={density}>
        <div className={cn("text-ink", className)}>
          <Blocks blocks={blocks} />
        </div>
      </Dense>
    </Extensions>
  );
}

/** The blocks of one level, lists run together. An extension's `View` uses this for its children. */
export function Blocks({ blocks, depth = 0 }: { blocks: AnyBlock[]; depth?: number }) {
  const extensions = useContext(Extensions);
  const space = SPACE[useContext(Dense)];
  const out: ReactNode[] = [];
  for (let i = 0; i < blocks.length; i += 1) {
    const block = blocks[i]!;
    const extension = extensions.get(block.type);
    if (extension !== undefined) {
      if (extension.View !== undefined) out.push(<extension.View key={block.id} block={block} depth={depth} />);
      continue;
    }
    const b = block as Block;
    if (b.type === "bullet" || b.type === "numbered" || b.type === "check") {
      const run: Extract<Block, { type: "bullet" | "numbered" | "check" }>[] = [];
      while (i < blocks.length && blocks[i]!.type === b.type) run.push(blocks[i++] as (typeof run)[number]);
      i -= 1;
      const List = b.type === "numbered" ? "ol" : "ul";
      out.push(
        <List key={b.id} className={cn(space.list, "pl-6", b.type === "numbered" ? "list-decimal" : b.type === "bullet" ? BULLETS[depth % 3] : "list-none pl-1")}>
          {run.map((item) => (
            <li key={item.id} className="py-0.5 pl-1">
              {item.type === "check" ? (
                <span className="flex items-start gap-2">
                  <span aria-hidden className={cn("mt-1 flex size-3.5 shrink-0 items-center justify-center rounded-[3px] text-[10px] shadow-[inset_0_0_0_1px_var(--hairline-strong)]", item.checked && "bg-accent text-accent-ink")}>
                    {item.checked ? "✓" : ""}
                  </span>
                  <span className={cn(item.checked && "text-ink-secondary line-through")}>
                    <Spans text={item.text} />
                  </span>
                </span>
              ) : (
                <Spans text={item.text} />
              )}
              {item.children.length > 0 && <Blocks blocks={item.children} depth={depth + 1} />}
            </li>
          ))}
        </List>,
      );
      continue;
    }
    out.push(<BlockView key={b.id} block={b} />);
  }
  return out;
}

function BlockView({ block }: { block: Block }) {
  const density = useContext(Dense);
  const space = SPACE[density];
  switch (block.type) {
    case "paragraph":
      return (
        <p className={cn("min-h-[1.5em]", space.p)}>
          <Spans text={block.text} />
        </p>
      );
    case "heading":
      return (
        <div role="heading" aria-level={block.level + 1} className={cn("text-accent-text first:mt-0", HEADINGS[density][block.level])}>
          <Spans text={block.text} />
        </div>
      );
    case "quote":
      return (
        <blockquote className={cn("border-l-[3px] border-ink leading-relaxed", space.quote)}>
          <Spans text={block.text} />
        </blockquote>
      );
    case "divider":
      return <hr className={cn("border-hairline-strong", space.divider)} />;
    case "image":
      if (block.src === undefined) return null;
      return (
        <figure className={cn("mx-auto", space.figure)} style={{ width: `${block.width * 100}%` }}>
          <Image src={block.src} aspect={block.aspect} alt="" loading="lazy" className="rounded-surface" />
          {block.caption.length > 0 && (
            <figcaption className="mt-2 text-center text-sm text-ink-secondary">
              <Spans text={block.caption} />
            </figcaption>
          )}
        </figure>
      );
    case "video": {
      const embed = block.url === "" ? null : videoEmbed(block.url);
      if (embed === null) return null;
      return (
        <figure className={space.figure}>
          <div className="aspect-video overflow-hidden rounded-surface bg-surface-sunken">
            <iframe
              src={embed}
              title={`Video from ${hostOf(embed)}`}
              className="size-full"
              allow="fullscreen; picture-in-picture; encrypted-media"
              sandbox="allow-scripts allow-same-origin allow-presentation allow-popups"
              referrerPolicy="strict-origin-when-cross-origin"
              loading="lazy"
            />
          </div>
          {block.caption.length > 0 && (
            <figcaption className="mt-2 text-sm text-ink-secondary">
              <Spans text={block.caption} />
            </figcaption>
          )}
        </figure>
      );
    }
    case "bookmark":
      if (block.url === "" || !safe(block.url)) return null;
      return (
        <a href={block.url} target="_blank" rel="noreferrer nofollow ugc" className={cn(density === "compact" ? "my-2" : "my-4", "flex items-center gap-3 rounded-surface px-3.5 py-3 shadow-[inset_0_0_0_1px_var(--hairline)] transition-colors duration-100 hover:bg-tint-hover")}>
          <span className="flex size-9 shrink-0 items-center justify-center rounded-control bg-accent-tint text-accent-text">
            <Globe className="size-4" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate font-medium text-ink">{block.title || hostOf(block.url)}</span>
            <span className="block truncate text-sm text-ink-tertiary">{block.url}</span>
          </span>
          <ExternalLink className="size-4 shrink-0 text-ink-secondary" />
        </a>
      );
  }
}

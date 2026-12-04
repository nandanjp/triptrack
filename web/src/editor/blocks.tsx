import { useState, type ReactNode } from "react";
import { Maximize2, Trash2 } from "lucide-react";
import type { Text } from "@/lib/rich-text.ts";
import { cn } from "@/lib/utils.ts";
import { Checkbox } from "@/ui/checkbox.tsx";
import { DropdownMenuCheckboxItem, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator } from "@/ui/dropdown-menu.tsx";
import { EditableText } from "@/ui/editable-text.tsx";
import { HandleRow } from "@/ui/handle-row.tsx";
import { ImageBlock } from "@/ui/image-block.tsx";
import { LinkBlock } from "@/ui/link-block.tsx";
import { VideoBlock } from "@/ui/video-block.tsx";
import { locate } from "@/lib/tree.ts";
import { BlockText } from "./block-text.tsx";
import { useEditor } from "./editor-state.tsx";
import { hasText, isListType, type BuiltinNode, type Node } from "./kinds.ts";

type Of<T extends BuiltinNode["type"]> = Extract<BuiltinNode, { type: T }>;

/** What a press on a selectable block leaves to the control it landed on. An extension marks
  any other area that handles its own presses (rows that open a dialog) with `data-own-press`. */
const OWN_CLICK = "input, textarea, a, iframe, button:not(:disabled), [contenteditable=true], [role=slider], [data-own-press]";

/* One block's own line, with Notion's margin controls from HandleRow: "+" adds a
   block below, and the grip drags it and, on a click, opens its menu. Blocks
   without words — pictures, videos, cards, dividers — are picked as a whole by a
   click and show it with an outline; see editor-state for what keys then do.
   A list item's children sit outside the row, so hovering a child never lights
   up its parent's controls. `menu` adds an extension's own entries
   (DropdownMenuItem elements) to the grip's menu, above Delete. */
export function BlockRow({ block, className, children, open, menu }: { block: Node; className?: string; children: ReactNode; open?: () => void; menu?: ReactNode }) {
  const ed = useEditor();
  const place = locate(ed.blocks, block.id)!;
  const parentId = place.parent?.id ?? null;
  const { drag } = ed;
  const current = ed.schema.kindOf(block);
  const selectable = !hasText(block);
  const selected = ed.selected === block.id;

  return (
    <HandleRow
      className={className}
      onAdd={() => ed.create(parentId, block.id, { type: "paragraph", text: [] }, { focus: true })}
      dragging={drag.id !== null}
      onDragStart={() => drag.start(block.id)}
      onDragEnd={drag.end}
      onDragOverSide={(side) => (drag.drop?.id !== block.id || drag.drop.side !== side) && drag.over({ id: block.id, side })}
      onDrop={() => {
        if (drag.id !== null && drag.drop) {
          const target = locate(ed.blocks, drag.drop.id)!;
          const afterId = drag.drop.side === "after" ? target.node.id : (target.siblings[target.index - 1]?.id ?? null);
          ed.move(drag.id, target.parent?.id ?? null, afterId);
        }
        drag.end();
      }}
      drop={drag.drop?.id === block.id && drag.id !== block.id ? drag.drop.side : null}
      menu={
        <>
          {hasText(block) && (
            <>
              <DropdownMenuLabel>Turn into</DropdownMenuLabel>
              {ed.schema.textKinds.map((k) => (
                <DropdownMenuCheckboxItem
                  key={k.key}
                  checked={k.key === current?.key}
                  // A block with children can only become something that can hold them.
                  disabled={block.children.some((child) => !ed.schema.holds(k.make([]).type, child.type))}
                  onSelect={() => ed.edit(block.id, (b) => ({ ...k.make(hasText(b) ? b.text : []), id: b.id, children: b.children }) as Node, { rewrite: true })}
                >
                  {k.label}
                </DropdownMenuCheckboxItem>
              ))}
              <DropdownMenuSeparator />
            </>
          )}
          {open !== undefined && (
            <DropdownMenuItem onSelect={open}>
              <Maximize2 />
              Open picture
            </DropdownMenuItem>
          )}
          {menu !== undefined && (
            <>
              {menu}
              <DropdownMenuSeparator />
            </>
          )}
          <DropdownMenuItem danger onSelect={() => ed.remove(block.id)}>
            <Trash2 />
            Delete
          </DropdownMenuItem>
        </>
      }
    >
      {selectable ? (
        <div
          data-block={block.id}
          aria-selected={selected}
          onPointerDown={(e) => {
            if (!(e.target as HTMLElement).closest(OWN_CLICK)) ed.select(block.id);
          }}
          className={cn("rounded-surface transition-shadow duration-100", selected && "shadow-[0_0_0_2px_var(--accent),0_0_0_5px_var(--accent-tint)]")}
        >
          {children}
        </div>
      ) : (
        children
      )}
    </HandleRow>
  );
}

type ListNode = Extract<BuiltinNode, { type: "bullet" | "numbered" | "check" }>;
const isList = (b: Node): b is ListNode => isListType(b.type);

/** Consecutive list items of one kind form one list, so numbering restarts where a run is interrupted. */
function runs(blocks: Node[]): (Node | ListNode[])[] {
  const out: (Node | ListNode[])[] = [];
  for (const block of blocks) {
    const last = out.at(-1);
    if (isList(block) && Array.isArray(last) && last[0]!.type === block.type) last.push(block);
    else out.push(isList(block) ? [block] : block);
  }
  return out;
}

export function BlockList({ blocks, depth = 0 }: { blocks: Node[]; depth?: number }) {
  const ed = useEditor();
  // A page that is one empty paragraph still says what it is for, focused or not.
  const alone = depth === 0 && blocks.length === 1;
  return runs(blocks).map((entry) => {
    // An app's own block draws itself.
    const extension = Array.isArray(entry) ? undefined : ed.schema.extension(entry.type);
    if (extension !== undefined && !Array.isArray(entry)) return <extension.Edit key={entry.id} block={entry} depth={depth} />;
    return builtin(entry as BuiltinNode | ListNode[], depth, alone);
  });
}

/** The kit's own kinds, drawn. */
function builtin(entry: BuiltinNode | ListNode[], depth: number, alone: boolean) {
  if (Array.isArray(entry)) {
    const List = entry[0]!.type === "numbered" ? "ol" : "ul";
    return (
      <List key={entry[0]!.id}>
        {entry.map((block, index) => (
          <ListItem key={block.id} block={block} depth={depth} index={index} />
        ))}
      </List>
    );
  }
  switch (entry.type) {
    case "paragraph":
      return (
        <BlockRow key={entry.id} block={entry} className="my-px">
          <BlockText
            block={entry}
            placeholder="Write, or type '/' for pictures, video and more"
            alwaysShowPlaceholder={alone}
            className="min-h-[1.5em] px-0.5 py-[3px]"
          />
        </BlockRow>
      );
    case "heading":
      return <Heading key={entry.id} block={entry} />;
    case "quote":
      return (
        <BlockRow key={entry.id} block={entry} className="my-1">
          <BlockText block={entry} placeholder="Quote" alwaysShowPlaceholder className="border-l-[3px] border-ink px-3.5 py-[3px] text-lg" />
        </BlockRow>
      );
    case "divider":
      return (
        <BlockRow key={entry.id} block={entry}>
          {/* The space around the line is part of what a click selects. */}
          <div className="cursor-pointer py-2.5">
            <hr className="border-hairline-strong" />
          </div>
        </BlockRow>
      );
    case "image":
      return <PictureBlock key={entry.id} block={entry} />;
    case "video":
      return <VideoEmbed key={entry.id} block={entry} />;
    case "bookmark":
      return <Bookmark key={entry.id} block={entry} />;
    default:
      return null;
  }
}

/* Rank comes from size and the space above, nothing else. A heading sits much
   closer to what follows it than to what came before. */
const HEADINGS = { 1: "text-h1 mt-8 mb-1", 2: "text-h2 mt-6 mb-1", 3: "text-h3 mt-4 mb-0.5" } as const;

function Heading({ block }: { block: Of<"heading"> }) {
  return (
    <BlockRow block={block} className={cn("first:mt-0", HEADINGS[block.level])}>
      {/* Colour sits apart from the size class: tailwind-merge takes both for text colours and keeps one. */}
      <div role="heading" aria-level={block.level + 1} className="text-accent-text">
        <BlockText block={block} placeholder={`Heading ${block.level}`} alwaysShowPlaceholder className="px-0.5 py-[3px]" />
      </div>
    </BlockRow>
  );
}

/** Notion cycles the bullet by depth: disc, ring, square. Drawn as shapes, since the glyphs fall back to emoji on some platforms. */
const BULLETS = ["rounded-full bg-current", "rounded-full border border-current", "bg-current"];

function ListItem({ block, depth, index }: { block: ListNode; depth: number; index: number }) {
  const ed = useEditor();
  const marker =
    block.type === "check" ? (
      <Checkbox checked={block.checked} onCheckedChange={(checked) => ed.edit(block.id, (b) => (b.type === "check" ? { ...b, checked: checked === true } : b))} />
    ) : block.type === "numbered" ? (
      <span className="tabular-nums">{index + 1}.</span>
    ) : (
      <span className={cn("size-[5px]", BULLETS[depth % BULLETS.length])} />
    );
  const done = block.type === "check" && block.checked;

  return (
    <li className="my-px">
      <BlockRow block={block}>
        <div className="flex items-start px-0.5 py-[3px]">
          <span contentEditable={false} className="flex h-[1.5em] w-6 shrink-0 items-center justify-center text-accent-text select-none">
            {marker}
          </span>
          <BlockText
            block={block}
            placeholder={block.type === "check" ? "To-do" : "List"}
            alwaysShowPlaceholder
            className={cn("flex-1", done && "text-ink-secondary line-through decoration-ink-tertiary")}
          />
        </div>
      </BlockRow>
      {block.children.length > 0 && (
        <div className="pl-6">
          <BlockList blocks={block.children} depth={depth + 1} />
        </div>
      )}
    </li>
  );
}

/** A caption under a picture or a video: rich text of its own, saved with the block. Enter goes on below. */
export function Caption({ block, text }: { block: Node; text: Text }) {
  const ed = useEditor();
  return (
    <EditableText
      text={text}
      rev={ed.rev(block.id)}
      placeholder="Add a caption"
      onLink={ed.onLink}
      className="px-0.5 text-center"
      onChange={(caption) => ed.edit(block.id, (b) => ({ ...b, caption }) as Node, { typing: true })}
      onKeyDown={(e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          const place = locate(ed.blocks, block.id)!;
          ed.create(place.parent?.id ?? null, block.id, { type: "paragraph", text: [] }, { focus: true });
        }
      }}
    />
  );
}

/**
 * ImageBlock in a document. A file is handed to the owner's `uploadImage`, which
 * says where it can be loaded from; without one, only links are taken. Once it
 * has a picture the block is selected, so Enter goes on writing below it. A click
 * selects it; opening it larger is in its menu.
 */
export function PictureBlock({ block }: { block: Of<"image"> }) {
  const ed = useEditor();
  const [busy, setBusy] = useState<number | false>(false);
  const [error, setError] = useState<string>();
  const set = (patch: Partial<Of<"image">>) => ed.edit(block.id, (b) => ({ ...b, ...patch }) as Node);
  const upload = ed.uploadImage;

  const onFile = async (file: File) => {
    if (!upload) return;
    setError(undefined);
    setBusy(0);
    try {
      const image = await upload(file, setBusy);
      set({ src: image.src, ref: image.ref, aspect: image.aspect });
      ed.select(block.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  // Which addresses are fine to show is the owner's rule; the kit takes what it is given.
  const src = block.src;
  // A picture an app's extra supplies is selected like one uploaded, so Enter writes below it.
  const extras =
    ed.imageExtras?.(block, (patch) => {
      set(patch);
      if (patch.src !== undefined) ed.select(block.id);
    }) ?? {};

  return (
    <BlockRow block={block} className="my-2" open={src === undefined ? undefined : () => window.open(src, "_blank", "noreferrer")}>
      <ImageBlock
        src={src}
        aspect={block.aspect}
        width={block.width}
        onWidthChange={(width) => set({ width })}
        onFile={upload ? (file) => void onFile(file) : undefined}
        onLink={(url) => {
          const refused = ed.checkLink?.(url, "image") ?? null;
          if (refused !== null) return setError(refused);
          setError(undefined);
          set({ src: url, ref: undefined, aspect: undefined });
          ed.select(block.id);
        }}
        busy={busy === false ? false : busy}
        error={error}
        more={extras.more}
        actions={extras.actions}
        placeholder={extras.placeholder}
        caption={src === undefined ? undefined : <Caption block={block} text={block.caption} />}
      />
    </BlockRow>
  );
}

function VideoEmbed({ block }: { block: Of<"video"> }) {
  const ed = useEditor();
  return (
    <BlockRow block={block} className="my-2">
      <VideoBlock
        url={block.url}
        check={ed.checkLink === undefined ? undefined : (url) => ed.checkLink!(url, "video")}
        onLink={(url) => {
          ed.edit(block.id, (b) => ({ ...b, url }) as Node);
          ed.select(block.id);
        }}
        caption={<Caption block={block} text={block.caption} />}
      />
    </BlockRow>
  );
}

function Bookmark({ block }: { block: Of<"bookmark"> }) {
  const ed = useEditor();
  return (
    <BlockRow block={block} className="my-2">
      <LinkBlock
        url={block.url}
        title={block.title}
        check={ed.checkLink === undefined ? undefined : (url) => ed.checkLink!(url, "bookmark")}
        onTitleChange={(title) => ed.edit(block.id, (b) => ({ ...b, title }) as Node, { typing: true })}
        onTitleEnter={() => {
          const place = locate(ed.blocks, block.id)!;
          ed.create(place.parent?.id ?? null, block.id, { type: "paragraph", text: [] }, { focus: true });
        }}
        onLink={(url) => {
          ed.edit(block.id, (b) => ({ ...b, url }) as Node);
          ed.select(block.id);
        }}
      />
    </BlockRow>
  );
}

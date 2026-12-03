import { useEffect, useState, type ReactNode } from "react";
import { ExternalLink, Globe, Images, Trash2 } from "lucide-react";
import { embedFor, isSafeUrl, type Text } from "../../../src/documents/model.ts";
import { api, photoUrl, type Photo } from "../api.ts";
import { sendWithProgress } from "@/lib/files.ts";
import { preparePhoto } from "@/lib/photo-prep.ts";
import { cn } from "@/lib/utils.ts";
import { Checkbox } from "@/ui/checkbox.tsx";
import { DropdownMenuCheckboxItem, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator } from "@/ui/dropdown-menu.tsx";
import { HandleRow } from "@/ui/handle-row.tsx";
import { ImageBlock } from "@/ui/image-block.tsx";
import { Popover, PopoverContent, PopoverTrigger } from "@/ui/popover.tsx";
import { BlockText } from "./block-text.tsx";
import { useEditor } from "./document.tsx";
import { EditableText } from "./editable-text.tsx";
import { TEXT_KINDS, hasText, kindOf, nests, type Node } from "./kinds.ts";
import { locate } from "./tree.ts";

type Of<T extends Node["type"]> = Extract<Node, { type: T }>;

/* One block's own line, with Notion's margin controls from the kit's HandleRow:
   "+" adds a block below, and the grip drags it and, on a click, opens its menu.
   A list item's children sit outside the row, so hovering a child never lights up
   its parent's controls. */
function BlockRow({ block, className, children }: { block: Node; className?: string; children: ReactNode }) {
  const ed = useEditor();
  const place = locate(ed.blocks, block.id)!;
  const parentId = place.parent?.id ?? null;
  const { drag } = ed;
  const current = kindOf(block);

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
              {TEXT_KINDS.map((k) => (
                <DropdownMenuCheckboxItem
                  key={k.key}
                  checked={k.key === current.key}
                  // A block with children can only become something that holds children.
                  disabled={block.children.length > 0 && !nests(k.make([]).type)}
                  onSelect={() => ed.edit(block.id, (b) => ({ ...k.make(hasText(b) ? b.text : []), id: b.id, children: b.children }) as Node, { rewrite: true })}
                >
                  {k.label}
                </DropdownMenuCheckboxItem>
              ))}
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
      {children}
    </HandleRow>
  );
}

type ListNode = Of<"bullet" | "numbered" | "check">;
const isList = (b: Node): b is ListNode => nests(b.type);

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
  return runs(blocks).map((entry) => {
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
            <BlockText block={entry} placeholder="Write, or type '/' for pictures, video and more" className="min-h-[1.5em] px-0.5 py-[3px]" />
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
          <BlockRow key={entry.id} block={entry} className="py-2">
            <hr className="border-hairline-strong" />
          </BlockRow>
        );
      case "image":
        return <PictureBlock key={entry.id} block={entry} />;
      case "video":
        return <VideoBlock key={entry.id} block={entry} />;
      case "bookmark":
        return <BookmarkBlock key={entry.id} block={entry} />;
      default:
        return null;
    }
  });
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
          <BlockText block={block} placeholder={block.type === "check" ? "To-do" : "List"} alwaysShowPlaceholder className={cn("flex-1", done && "text-ink-secondary line-through decoration-ink-tertiary")} />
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

/** A caption under a picture or a video: rich text of its own, saved with the block. */
function Caption({ block, text }: { block: Node; text: Text }) {
  const ed = useEditor();
  return (
    <EditableText
      text={text}
      rev={ed.rev(block.id)}
      placeholder="Add a caption"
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
 * The kit's ImageBlock, with this app's meaning of a picture: one chosen or
 * dropped is resized in the browser and kept as one of the trip's photos, marked
 * as belonging to the document rather than the gallery (ADR-0020); one of the
 * trip's photos can be chosen; or a link to a picture on the web is kept as a link.
 */
function PictureBlock({ block }: { block: Of<"image"> }) {
  const ed = useEditor();
  const { tripId, kind, id } = ed.owner;
  const [busy, setBusy] = useState<number | false>(false);
  const [error, setError] = useState<string>();

  const set = (patch: Partial<Of<"image">>) => ed.edit(block.id, (b) => ({ ...b, ...patch }) as Node);

  const upload = async (file: File) => {
    setError(undefined);
    setBusy(0);
    try {
      const { display, thumb, ...facts } = await preparePhoto(file);
      const form = new FormData();
      form.set("facts", JSON.stringify({ ...facts, gallery: false, ...(kind === "days" ? { dayId: id } : {}) }));
      form.set("display", display, "display.jpg");
      form.set("thumb", thumb, "thumb.jpg");
      const { status, body } = await sendWithProgress("POST", `/api/trips/${tripId}/photos`, form, setBusy);
      if (status >= 400) throw new Error(typeof body === "object" && body !== null && "error" in body ? String(body.error) : `It could not be saved (${status})`);
      set({ photoId: (body as Photo).id, url: undefined });
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  const src = block.photoId !== undefined ? photoUrl(tripId, block.photoId, "display") : block.url !== undefined && isSafeUrl(block.url) ? block.url : undefined;

  return (
    <BlockRow block={block} className="my-2">
      <ImageBlock
        src={src}
        placeholder={block.photoId === undefined ? undefined : photoUrl(tripId, block.photoId, "thumb")}
        width={block.width}
        onWidthChange={(width) => set({ width })}
        onFile={(file) => void upload(file)}
        onLink={(url) => set({ url, photoId: undefined })}
        busy={busy === false ? false : busy}
        error={error}
        more={<TripPhotoPicker tripId={tripId} onPick={(photo) => set({ photoId: photo.id, url: undefined })} />}
        onOpen={src === undefined ? undefined : () => window.open(src, "_blank", "noreferrer")}
        caption={src === undefined ? undefined : <Caption block={block} text={block.caption} />}
      />
    </BlockRow>
  );
}

/** The trip's own photos, to put one in a document without adding it again. */
function TripPhotoPicker({ tripId, onPick }: { tripId: string; onPick: (photo: Photo) => void }) {
  const [open, setOpen] = useState(false);
  const [photos, setPhotos] = useState<Photo[] | null>(null);

  useEffect(() => {
    if (open && photos === null) void api.photos(tripId).then(setPhotos, () => setPhotos([]));
  }, [open, photos, tripId]);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button type="button" className="flex h-8 shrink-0 items-center gap-2 rounded-control px-3 font-medium text-ink-secondary transition-colors duration-100 hover:bg-tint-hover hover:text-ink [&_svg]:size-4">
          <Images />
          From this trip
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-80 p-2">
        {photos === null ? (
          <p className="p-2 text-sm text-ink-tertiary">Looking…</p>
        ) : photos.length === 0 ? (
          <p className="p-2 text-sm text-ink-tertiary">This trip has no photos yet.</p>
        ) : (
          <ul className="grid max-h-72 grid-cols-3 gap-1.5 overflow-y-auto">
            {photos.map((photo) => (
              <li key={photo.id}>
                <button
                  type="button"
                  aria-label={photo.takenAt === null ? "Use this photo" : `Use the photo taken ${photo.takenAt.slice(0, 10)} at ${photo.takenAt.slice(11, 16)}`}
                  onClick={() => {
                    setOpen(false);
                    onPick(photo);
                  }}
                  className="block aspect-square w-full overflow-hidden rounded-control bg-tint-hover transition-transform duration-150 hover:scale-[1.04]"
                >
                  <img src={photoUrl(tripId, photo.id, "thumb")} alt="" loading="lazy" className="size-full object-cover" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </PopoverContent>
    </Popover>
  );
}

/** Where a link is asked for: an address field that commits on Enter. */
function AddressField({ placeholder, check, onCommit, icon }: { placeholder: string; check: (url: string) => string | null; onCommit: (url: string) => void; icon: ReactNode }) {
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | null>(null);
  return (
    <form
      className="flex flex-wrap items-center gap-2 rounded-surface bg-tint-hover px-4 py-3 text-sm"
      onSubmit={(e) => {
        e.preventDefault();
        const url = value.trim();
        const problem = check(url);
        if (problem !== null) setError(problem);
        else onCommit(url);
      }}
    >
      <span className="text-ink-tertiary [&_svg]:size-4">{icon}</span>
      <input autoFocus value={value} onChange={(e) => setValue(e.target.value)} placeholder={placeholder} aria-label={placeholder} className="h-8 min-w-0 flex-1 bg-transparent text-ink outline-none placeholder:text-ink-tertiary" />
      {error !== null && <span className="w-full text-danger">{error}</span>}
    </form>
  );
}

function VideoBlock({ block }: { block: Of<"video"> }) {
  const ed = useEditor();
  const embed = block.url === "" ? null : embedFor(block.url);
  return (
    <BlockRow block={block} className="my-2">
      {embed === null ? (
        <AddressField
          icon={<Globe />}
          placeholder="Paste a YouTube or Vimeo link, then Enter"
          check={(url) => (embedFor(url) === null ? "That is not a YouTube or Vimeo link." : null)}
          onCommit={(url) => ed.edit(block.id, (b) => ({ ...b, url }) as Node)}
        />
      ) : (
        <figure>
          <div className="aspect-video overflow-hidden rounded-surface bg-surface-sunken">
            <iframe
              src={embed}
              title={`Video from ${new URL(embed).hostname}`}
              className="size-full"
              allow="fullscreen; picture-in-picture; encrypted-media"
              // The player gets to run and go full screen, and nothing else on this page.
              sandbox="allow-scripts allow-same-origin allow-presentation allow-popups"
              referrerPolicy="strict-origin-when-cross-origin"
              loading="lazy"
            />
          </div>
          <figcaption className="mt-1.5 text-sm text-ink-secondary">
            <Caption block={block} text={block.caption} />
          </figcaption>
        </figure>
      )}
    </BlockRow>
  );
}

const hostOf = (url: string) => {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
};

/** A web page as a card: its name, which can be changed, and where it lives. */
function BookmarkBlock({ block }: { block: Of<"bookmark"> }) {
  const ed = useEditor();
  return (
    <BlockRow block={block} className="my-2">
      {block.url === "" ? (
        <AddressField
          icon={<Globe />}
          placeholder="Paste a link to a web page, then Enter"
          check={(url) => (/^https?:\/\//i.test(url) ? null : "That needs to be a web address, starting http:// or https://.")}
          onCommit={(url) => ed.edit(block.id, (b) => ({ ...b, url }) as Node)}
        />
      ) : (
        <div className="group/card flex items-center gap-3 rounded-surface px-3.5 py-3 shadow-[inset_0_0_0_1px_var(--hairline)] transition-colors duration-100 hover:bg-tint-hover">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-control bg-tint-hover text-ink-secondary">
            <Globe className="size-4" />
          </span>
          <div className="min-w-0 flex-1">
            <input
              defaultValue={block.title}
              placeholder={hostOf(block.url)}
              aria-label="Name of the link"
              onChange={(e) => ed.edit(block.id, (b) => ({ ...b, title: e.target.value }) as Node, { typing: true })}
              className="w-full truncate bg-transparent font-medium text-ink outline-none placeholder:text-ink"
            />
            <p className="truncate text-sm text-ink-tertiary">{block.url}</p>
          </div>
          <a href={isSafeUrl(block.url) ? block.url : undefined} target="_blank" rel="noreferrer" aria-label={`Open ${hostOf(block.url)}`} className="flex size-8 shrink-0 items-center justify-center rounded-control text-ink-secondary transition-colors hover:bg-tint-active hover:text-ink">
            <ExternalLink className="size-4" />
          </a>
        </div>
      )}
    </BlockRow>
  );
}

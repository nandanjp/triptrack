import { ImagePlus, Link2, LoaderCircle } from "lucide-react";
import { useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { Image } from "@/ui/image.tsx";
import { cn } from "@/lib/utils.ts";

/** The narrowest a picture can be made, as a share of the page. */
export const MIN_IMAGE_WIDTH = 0.2;

const clampWidth = (w: number) => Math.min(1, Math.max(MIN_IMAGE_WIDTH, Math.round(w * 100) / 100));

/* A picture in a document, as Notion has it: centred, as wide as you drag it, with
   a caption under it. Before it has a picture it is an invitation to add one:
   choose a file, drop one on it, paste one, or paste a link to one on the web.

   It holds no picture itself. The owner decides what a file becomes (an upload,
   a data URL) and passes back `src`; `busy` shows while that is under way. Width
   is a share of the column, so a picture reads the same on a phone and a wide
   screen; it changes live while a side handle is dragged and is reported once,
   when the handle is let go. The arrow keys move a focused handle by 5%. */
export function ImageBlock({
  src,
  placeholder,
  aspect,
  alt = "",
  width,
  onWidthChange,
  onFile,
  onLink,
  busy,
  error,
  caption,
  onOpen,
  actions,
  more,
  className,
}: {
  src?: string;
  /** A small version of the same picture, shown blurred while `src` loads. */
  placeholder?: string;
  /** Width over height, when known, so nothing below moves as it loads. */
  aspect?: number;
  alt?: string;
  /** Share of the column, from MIN_IMAGE_WIDTH to 1. */
  width: number;
  onWidthChange?: (width: number) => void;
  /** A file chosen, dropped or pasted onto the empty block. */
  onFile?: (file: File) => void;
  /** A link to a picture, pasted into the empty block. */
  onLink?: (url: string) => void;
  /** True, or progress from 0 to 1, while a picture is being made ready. */
  busy?: boolean | number;
  error?: string;
  /** Under the picture: usually an EditableText. */
  caption?: ReactNode;
  /** A click on the picture: open it larger. */
  onOpen?: () => void;
  /** Buttons for the picture's top right corner, shown on hover. */
  actions?: ReactNode;
  /** More ways to find a picture, offered beside the file button when empty. */
  more?: ReactNode;
  className?: string;
}) {
  const [dragging, setDragging] = useState<number | null>(null);
  const [dropping, setDropping] = useState(false);
  const [link, setLink] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const shown = dragging ?? width;

  if (src === undefined) {
    const working = busy !== undefined && busy !== false;
    return (
      <div
        tabIndex={-1}
        className={cn(
          "flex flex-col gap-3 rounded-surface bg-tint-hover p-4 text-sm text-ink-secondary transition-shadow duration-150 outline-none sm:flex-row sm:items-center",
          dropping && "shadow-[0_0_0_2px_var(--accent)]",
          className,
        )}
        onDragOver={(e) => {
          if (!onFile || !e.dataTransfer.types.includes("Files")) return;
          e.preventDefault();
          e.stopPropagation();
          setDropping(true);
        }}
        onDragLeave={() => setDropping(false)}
        onDrop={(e) => {
          const file = [...e.dataTransfer.files].find((f) => f.type.startsWith("image/"));
          if (!onFile || !file) return;
          e.preventDefault();
          e.stopPropagation();
          setDropping(false);
          onFile(file);
        }}
        onPaste={(e) => {
          const file = [...e.clipboardData.files].find((f) => f.type.startsWith("image/"));
          if (file && onFile) {
            e.preventDefault();
            onFile(file);
          }
        }}
      >
        {working ? (
          <span className="flex items-center gap-2">
            <LoaderCircle className="size-4 animate-spin" />
            {typeof busy === "number" ? `Adding the picture… ${Math.round(busy * 100)}%` : "Adding the picture…"}
          </span>
        ) : (
          <>
            {onFile && (
              <>
                <button
                  type="button"
                  onClick={() => input.current?.click()}
                  className="flex h-8 shrink-0 items-center gap-2 rounded-control bg-surface px-3 font-medium text-ink shadow-xs transition-colors duration-100 hover:bg-surface-overlay [&_svg]:size-4"
                >
                  <ImagePlus />
                  Choose a picture
                </button>
                <input
                  ref={input}
                  type="file"
                  accept="image/*"
                  hidden
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    e.target.value = "";
                    if (file) onFile(file);
                  }}
                />
              </>
            )}
            {more}
            {onLink && (
              <form
                className="flex min-w-0 flex-1 items-center gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (/^https?:\/\//i.test(link.trim())) onLink(link.trim());
                }}
              >
                <Link2 className="size-4 shrink-0 text-ink-tertiary" />
                <input
                  value={link}
                  onChange={(e) => setLink(e.target.value)}
                  placeholder={onFile ? "or paste a link to a picture" : "Paste a link to a picture, then Enter"}
                  aria-label="Link to a picture"
                  className="h-8 min-w-0 flex-1 bg-transparent text-ink outline-none placeholder:text-ink-tertiary"
                />
              </form>
            )}
          </>
        )}
        {error && <span className="text-danger">{error}</span>}
      </div>
    );
  }

  // Dragging one side moves both, since the picture stays centred: the change in
  // width is twice how far the pointer moved.
  const drag = (side: -1 | 1) => ({
    onPointerDown: (e: PointerEvent<HTMLSpanElement>) => {
      if (!onWidthChange || !frame.current) return;
      e.preventDefault();
      const handle = e.currentTarget;
      // Captured, so the drag keeps coming here however far the pointer strays.
      handle.setPointerCapture(e.pointerId);
      const column = frame.current.parentElement!.getBoundingClientRect().width;
      const start = { x: e.clientX, width };
      let last = width;
      const move = (ev: globalThis.PointerEvent) => {
        last = clampWidth(start.width + (side * (ev.clientX - start.x) * 2) / column);
        setDragging(last);
      };
      // A cancelled drag (the browser took the pointer for a scroll or a drag of
      // its own) keeps the width reached, rather than snapping back.
      const end = () => {
        handle.removeEventListener("pointermove", move);
        handle.removeEventListener("pointerup", end);
        handle.removeEventListener("pointercancel", end);
        setDragging(null);
        if (last !== width) onWidthChange(last);
      };
      handle.addEventListener("pointermove", move);
      handle.addEventListener("pointerup", end);
      handle.addEventListener("pointercancel", end);
    },
    onKeyDown: (e: KeyboardEvent<HTMLSpanElement>) => {
      const step = e.key === "ArrowRight" ? side * 0.05 : e.key === "ArrowLeft" ? -side * 0.05 : 0;
      if (step === 0 || !onWidthChange) return;
      e.preventDefault();
      const next = clampWidth(width + step);
      if (next !== width) onWidthChange(next);
    },
  });

  const handle = (side: -1 | 1) =>
    onWidthChange && (
      <span
        role="slider"
        tabIndex={0}
        aria-label="Picture width"
        aria-valuemin={MIN_IMAGE_WIDTH * 100}
        aria-valuemax={100}
        aria-valuenow={Math.round(shown * 100)}
        aria-valuetext={`${Math.round(shown * 100)}% of the page`}
        {...drag(side)}
        className={cn(
          "absolute top-1/2 z-10 flex h-16 max-h-[60%] w-3 -translate-y-1/2 cursor-ew-resize touch-none items-center justify-center opacity-0 transition-opacity duration-100 group-hover/image:opacity-100 focus-visible:opacity-100 max-md:hidden",
          side === -1 ? "left-1" : "right-1",
          dragging !== null && "opacity-100",
        )}
      >
        {/* A pill that reads on any picture: a dark core with a light edge. */}
        <span className="h-full w-1.5 rounded-full bg-black/55 shadow-[0_0_0_1px_rgb(255_255_255/0.7)]" />
      </span>
    );

  return (
    <figure className={cn("flex flex-col items-center", className)}>
      {/* No native drag: the browser picking up the picture would steal the pointer from a handle. */}
      <div ref={frame} className="group/image relative max-w-full select-none" style={{ width: `${shown * 100}%` }} onDragStart={(e) => e.preventDefault()}>
        {handle(-1)}
        <button type="button" onClick={onOpen} disabled={!onOpen} aria-label={alt === "" ? "Open the picture" : `Open ${alt}`} className="block w-full cursor-zoom-in overflow-hidden rounded-surface disabled:cursor-default">
          <Image src={src} placeholder={placeholder} aspect={aspect} alt={alt} fit="cover" draggable={false} className="w-full" />
        </button>
        {handle(1)}
        {actions && <div className="absolute top-2 right-2 flex gap-1 opacity-0 transition-opacity duration-100 group-hover/image:opacity-100 focus-within:opacity-100 max-md:opacity-100">{actions}</div>}
        {dragging !== null && (
          <span className="numeric absolute top-2 left-2 rounded-control bg-black/60 px-1.5 py-0.5 text-caption text-white">{Math.round(dragging * 100)}%</span>
        )}
      </div>
      {caption !== undefined && <figcaption className="mt-1.5 w-full max-w-full text-sm text-ink-secondary" style={{ width: `${shown * 100}%` }}>{caption}</figcaption>}
    </figure>
  );
}

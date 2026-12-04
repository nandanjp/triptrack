import { useEffect, useState } from "react";
import { Images } from "lucide-react";
import { api, photoUrl, type Photo } from "../api.ts";
import type { Text } from "@/lib/rich-text.ts";
import { ImageBlock } from "@/ui/image-block.tsx";
import { Popover, PopoverContent, PopoverTrigger } from "@/ui/popover.tsx";
import { BlockRow, Caption } from "./blocks.tsx";
import { useEditor } from "./editor-state.tsx";
import type { BlockExtension, Node } from "./kinds.ts";

/*
 * The kit's picture block with this app's third source: one of the trip's own
 * photos, "From this trip" (ADR-0020). The kit's editor does not pass anything to
 * ImageBlock's `more` slot, so this replaces its picture block for the type
 * "image": an extension's `Edit` is drawn in place of the kit's own for its type.
 * Otherwise it is the kit's PictureBlock, built from the parts the kit exports.
 */

type Picture = { src?: string; ref?: string; aspect?: number; caption: Text; width: number };

/** Photos are fixed per editor, so the trip is bound once, where the editor is made. */
export function tripPicture(tripId: string): BlockExtension<Picture> {
  return { type: "image", Edit: ({ block }) => <TripPicture tripId={tripId} block={block} /> };
}

function TripPicture({ tripId, block }: { tripId: string; block: Node & Picture }) {
  const ed = useEditor();
  const [busy, setBusy] = useState<number | false>(false);
  const [error, setError] = useState<string>();
  const set = (patch: Partial<Picture>) => ed.edit(block.id, (b) => ({ ...b, ...patch }) as Node);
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

  const src = block.src;

  return (
    <BlockRow block={block} className="my-2" open={src === undefined ? undefined : () => window.open(src, "_blank", "noreferrer")}>
      <ImageBlock
        src={src}
        placeholder={block.ref === undefined ? undefined : photoUrl(tripId, block.ref, "thumb")}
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
        busy={busy}
        error={error}
        more={
          <TripPhotoPicker
            tripId={tripId}
            onPick={(photo) => {
              set({ src: photoUrl(tripId, photo.id, "display"), ref: photo.id, aspect: photo.width / photo.height });
              ed.select(block.id);
            }}
          />
        }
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

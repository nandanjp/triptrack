import { useEffect, useState } from "react";
import { Images } from "lucide-react";
import { api, photoUrl, type Photo } from "../api.ts";
import { Popover, PopoverContent, PopoverTrigger } from "@/ui/popover.tsx";
import type { ImageExtras } from "./document-editor.tsx";
import { useEditor } from "./editor-state.tsx";

/*
 * This app's additions to the kit's picture block (ADR-0020, ADR-0022): a third
 * source beside a file and a link, one of the trip's own photos ("From this
 * trip"), and a photo's thumbnail shown blurred while the full one loads.
 */
export function tripImageExtras(tripId: string): ImageExtras {
  return (block, set) => ({
    placeholder: block.ref === undefined ? undefined : photoUrl(tripId, block.ref, "thumb"),
    more: <TripPhotoPicker tripId={tripId} blockId={block.id} onPick={(photo) => set({ src: photoUrl(tripId, photo.id, "display"), ref: photo.id, aspect: photo.width / photo.height })} />,
  });
}

/** The trip's own photos, to put one in a document without adding it again. */
function TripPhotoPicker({ tripId, blockId, onPick }: { tripId: string; blockId: number; onPick: (photo: Photo) => void }) {
  const ed = useEditor();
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
                    // Selected, as the kit's own sources leave a picture, so Enter goes on writing below.
                    ed.select(blockId);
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

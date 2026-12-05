import { useEffect, useState } from "react";
import { Images } from "lucide-react";
import { api, photoUrl, type Photo } from "../api.ts";
import { Button, EmptyState, ErrorState, Image, Popover, PopoverContent, PopoverTrigger, Skeleton } from "@kujoforall/paper-ui";
import { type ImageExtras } from "@kujoforall/paper-ui/editor";

/*
 * This app's additions to the kit's picture block (ADR-0020, ADR-0022): a third
 * source beside a file and a link, one of the trip's own photos ("From this
 * trip"), and a photo's thumbnail shown blurred while the full one loads.
 */
export function tripImageExtras(tripId: string): ImageExtras {
  return (block, set) => ({
    placeholder: block.ref === undefined ? undefined : photoUrl(tripId, block.ref, "thumb"),
    more: <TripPhotoPicker tripId={tripId} onPick={(photo) => set({ src: photoUrl(tripId, photo.id, "display"), ref: photo.id, aspect: photo.width / photo.height })} />,
  });
}

/** The trip's own photos, to put one in a document without adding it again. */
function TripPhotoPicker({ tripId, onPick }: { tripId: string; onPick: (photo: Photo) => void }) {
  const [open, setOpen] = useState(false);
  const [photos, setPhotos] = useState<Photo[] | null>(null);
  const [failed, setFailed] = useState<string | null>(null);

  useEffect(() => {
    if (open && photos === null && failed === null) void api.photos(tripId).then(setPhotos, (e: unknown) => setFailed(e instanceof Error ? e.message : String(e)));
  }, [open, photos, failed, tripId]);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="ghost" className="shrink-0 text-ink-secondary">
          <Images />
          From this trip
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-80 p-2">
        {failed !== null ? (
          <ErrorState compact title="The trip's photos could not be loaded" detail={failed} action={<Button size="sm" onClick={() => setFailed(null)}>Try again</Button>} />
        ) : photos === null ? (
          <ul aria-label="Loading" className="grid grid-cols-3 gap-1.5">
            {Array.from({ length: 6 }, (_, i) => (
              <li key={i}>
                <Skeleton className="aspect-square" />
              </li>
            ))}
          </ul>
        ) : photos.length === 0 ? (
          <EmptyState compact icon={Images} title="No photos on this trip yet" description="Add some from the trip's Photos, or upload one here." />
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
                  className="group block w-full overflow-hidden rounded-control"
                >
                  <Image src={photoUrl(tripId, photo.id, "thumb")} alt="" ratio="square" loading="lazy" className="rounded-control" imgClassName="transition-transform duration-(--duration-base) group-hover:scale-[1.04]" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </PopoverContent>
    </Popover>
  );
}

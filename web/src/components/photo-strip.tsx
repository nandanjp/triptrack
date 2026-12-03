import { photoUrl, type Photo } from "../api.ts";
import { cn } from "@/lib/utils.ts";

const HEIGHTS = { sm: "h-16", md: "h-28" } as const;

/* A row of a day's photos, each at the row's height and its own width, so
   portrait and landscape sit side by side without cropping either. The width
   comes from the stored dimensions, so nothing shifts as the images load. */
export function PhotoStrip({
  tripId,
  photos,
  size = "md",
  onOpen,
  className,
}: {
  tripId: string;
  photos: Photo[];
  size?: keyof typeof HEIGHTS;
  onOpen: (photo: Photo) => void;
  className?: string;
}) {
  return (
    <ul className={cn("flex flex-wrap gap-1.5", className)}>
      {photos.map((photo) => (
        <li key={photo.id} className="animate-rise-in">
          <button
            type="button"
            onClick={() => onOpen(photo)}
            aria-label={photo.takenAt === null ? "Open photo" : `Open photo taken at ${photo.takenAt.slice(11, 16)}`}
            className={cn(
              "block overflow-hidden rounded-control bg-tint-hover transition-[transform,box-shadow] duration-150 ease-out-notion hover:scale-[1.03] hover:shadow-md active:scale-100",
              HEIGHTS[size],
            )}
            style={{ aspectRatio: `${photo.width} / ${photo.height}` }}
          >
            <img src={photoUrl(tripId, photo.id, "thumb")} alt="" loading="lazy" decoding="async" className="size-full object-cover" />
          </button>
        </li>
      ))}
    </ul>
  );
}

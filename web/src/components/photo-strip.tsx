import type { ReactNode } from "react";
import { photoUrl, type Photo } from "../api.ts";
import { cn } from "@kujoforall/paper-ui/lib/utils";
import { Image } from "@kujoforall/paper-ui";

/** `square` crops every photo to the same tile; the others keep each photo's own shape at the row's height. */
export const STRIP_SIZES = { square: "size-24", md: "h-28", lg: "h-32 md:h-44" } as const;

/* A row of a day's photos. Squares make an even row for a glance at many days;
   a day's own page keeps portrait and landscape uncropped side by side. Widths
   come from the stored dimensions, so nothing shifts as the images load. */
export function PhotoStrip({
  tripId,
  photos,
  size = "md",
  onOpen,
  className,
  children,
}: {
  tripId: string;
  photos: Photo[];
  size?: keyof typeof STRIP_SIZES;
  onOpen: (photo: Photo) => void;
  className?: string;
  /** Goes at the end of the row, after the photos: the way to add more. */
  children?: ReactNode;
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
              "block overflow-hidden rounded-control bg-tint-hover transition-[transform,box-shadow] duration-(--duration-base) ease-out-notion hover:scale-[1.03] hover:shadow-md active:scale-100",
              STRIP_SIZES[size],
            )}
            style={size === "square" ? undefined : { aspectRatio: `${photo.width} / ${photo.height}` }}
          >
            <Image src={photoUrl(tripId, photo.id, "thumb")} alt="" loading="lazy" decoding="async" className="size-full rounded-none" />
          </button>
        </li>
      ))}
      {children !== undefined && <li className="flex items-center">{children}</li>}
    </ul>
  );
}

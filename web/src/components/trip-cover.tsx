import type { ReactNode } from "react";
import { CoverArt } from "@/components/cover-art.tsx";
import { IconTile } from "@/components/icon-tile.tsx";
import { TRIP_ICON, type TripLook } from "@/lib/trip-look.ts";
import { cn } from "@kujoforall/paper-ui/lib/utils";
import { Image } from "@kujoforall/paper-ui";

/* A trip's cover: a picture of the trip when one is chosen, otherwise its colour as
   a soft band with its scenery along it; its icon sits on the bottom edge either
   way. `children` is laid over the top right corner. */
export function TripCover({ look, photo, className, children }: { look: TripLook; photo?: string; className?: string; children?: ReactNode }) {
  return (
    <div className={cn("relative mb-3", className)}>
      {photo === undefined ? (
        <div aria-hidden className="relative h-28 overflow-hidden rounded-overlay" style={{ background: `linear-gradient(100deg, var(--tag-${look.color}-bg), transparent 90%)` }}>
          <CoverArt key={look.cover} cover={look.cover} color={look.color} className="absolute right-4 bottom-0 h-24 w-96 max-w-[72%]" />
        </div>
      ) : (
        <div aria-hidden className="relative h-40 overflow-hidden rounded-overlay md:h-56" style={{ backgroundColor: `var(--tag-${look.color}-bg)` }}>
          <Image key={photo} src={photo} alt="" decoding="async" className="size-full rounded-none" />
        </div>
      )}
      {children !== undefined && <div className="absolute top-2 right-2">{children}</div>}
      {/* The tile sits on an opaque chip, so the band does not show through its tint. */}
      <span className="relative -mt-7 ml-4 block w-fit rounded-overlay bg-surface p-1">
        <IconTile key={look.icon} icon={TRIP_ICON[look.icon]} color={look.color} size="lg" className="animate-pop" />
      </span>
    </div>
  );
}

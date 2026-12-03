import type { ReactNode } from "react";
import { CoverArt } from "@/components/cover-art.tsx";
import { IconTile } from "@/components/icon-tile.tsx";
import { TRIP_ICON, type TripLook } from "@/lib/trip-look.ts";
import { cn } from "@/lib/utils.ts";

/* A trip's cover: its colour as a soft band with its scenery along it, and its icon
   sitting on the bottom edge. `children` is laid over the band's top right corner. */
export function TripCover({ look, className, children }: { look: TripLook; className?: string; children?: ReactNode }) {
  return (
    <div className={cn("relative mb-3", className)}>
      <div aria-hidden className="relative h-28 overflow-hidden rounded-overlay" style={{ background: `linear-gradient(100deg, var(--tag-${look.color}-bg), transparent 90%)` }}>
        <CoverArt key={look.cover} cover={look.cover} color={look.color} className="absolute right-4 bottom-0 h-24 w-96 max-w-[72%]" />
      </div>
      {children !== undefined && <div className="absolute top-2 right-2">{children}</div>}
      {/* The tile sits on an opaque chip, so the band does not show through its tint. */}
      <span className="relative -mt-7 ml-4 block w-fit rounded-overlay bg-surface p-1">
        <IconTile key={look.icon} icon={TRIP_ICON[look.icon]} color={look.color} size="lg" className="animate-pop" />
      </span>
    </div>
  );
}

import { useEffect, useState } from "react";
import { Check } from "lucide-react";
import { TRIP_COLORS, TRIP_COVERS, TRIP_ICONS, type TripCover as Cover } from "../../src/trips/look.ts";
import { api, type TripDetail } from "./api.ts";
import { CoverArt } from "@/components/cover-art.tsx";
import { Field } from "@/components/field.tsx";
import { TripCover } from "@/components/trip-cover.tsx";
import { TRIP_ICON, tripLook, type TripLook } from "@/lib/trip-look.ts";
import { cn } from "@/lib/utils.ts";
import { Button } from "@/ui/button.tsx";
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/ui/dialog.tsx";

const COVER_NAMES: Record<Cover, string> = {
  route: "Route",
  peaks: "Peaks",
  waves: "Waves",
  skyline: "Skyline",
  sunrise: "Sunrise",
};

const RING = "outline-2 outline-offset-2 outline-accent";

/** Colour, icon and cover for a trip, previewed as they are picked. */
export function TripLookDialog({
  trip,
  open,
  onOpenChange,
  onSaved,
}: {
  trip: TripDetail;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSaved: () => void;
}) {
  const [look, setLook] = useState<TripLook>(() => tripLook(trip));
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Opened again, it starts from how the trip looks now, not from an abandoned try.
  useEffect(() => {
    if (!open) return;
    setLook(tripLook(trip));
    setError(null);
  }, [open, trip]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>Change the look</DialogTitle>
          <DialogDescription>Everyone on the trip sees it this way, and so does anyone with the shared link.</DialogDescription>
        </DialogHeader>
        <DialogBody className="grid gap-5">
          <TripCover look={look} className="mb-0" />

          <Field label="Colour">
            <div className="flex flex-wrap gap-2.5 py-1" role="radiogroup" aria-label="Colour">
              {TRIP_COLORS.map((color) => (
                <button
                  key={color}
                  type="button"
                  role="radio"
                  aria-checked={look.color === color}
                  aria-label={color}
                  title={color}
                  onClick={() => setLook({ ...look, color })}
                  className={cn("flex size-7 items-center justify-center rounded-full transition-transform duration-150 hover:scale-110 active:scale-95", look.color === color && RING)}
                  style={{ backgroundColor: `var(--tag-${color}-ink)` }}
                >
                  {look.color === color && <Check className="size-3.5 animate-pop text-surface" strokeWidth={3} />}
                </button>
              ))}
            </div>
          </Field>

          <Field label="Icon">
            <div className="grid grid-cols-8 gap-1.5" role="radiogroup" aria-label="Icon">
              {TRIP_ICONS.map((icon) => {
                const Icon = TRIP_ICON[icon];
                const on = look.icon === icon;
                return (
                  <button
                    key={icon}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    aria-label={icon}
                    title={icon}
                    onClick={() => setLook({ ...look, icon })}
                    className={cn(
                      "flex aspect-square items-center justify-center rounded-control text-ink-secondary transition-[background-color,color,transform] duration-150 hover:bg-tint-hover hover:text-ink active:scale-90 [&_svg]:size-[1.125rem]",
                      on && "shadow-[inset_0_0_0_1.5px_var(--accent)]",
                    )}
                    style={on ? { backgroundColor: `var(--tag-${look.color}-bg)`, color: `var(--tag-${look.color}-ink)` } : undefined}
                  >
                    <Icon />
                  </button>
                );
              })}
            </div>
          </Field>

          <Field label="Cover">
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-5" role="radiogroup" aria-label="Cover">
              {TRIP_COVERS.map((cover) => (
                <button
                  key={cover}
                  type="button"
                  role="radio"
                  aria-checked={look.cover === cover}
                  onClick={() => setLook({ ...look, cover })}
                  className={cn(
                    "group grid gap-1 rounded-control p-1.5 text-caption text-ink-secondary transition-colors hover:bg-tint-hover hover:text-ink",
                    look.cover === cover && "bg-tint-hover text-ink shadow-[inset_0_0_0_1.5px_var(--accent)]",
                  )}
                >
                  <span className="relative block h-10 overflow-hidden rounded-[0.1875rem]" style={{ backgroundColor: `var(--tag-${look.color}-bg)` }}>
                    <CoverArt cover={cover} color={look.color} className="absolute right-0 bottom-0 h-9 w-[125%]" />
                  </span>
                  {COVER_NAMES[cover]}
                </button>
              ))}
            </div>
          </Field>

          {error !== null && <p className="text-sm text-danger">{error}</p>}
        </DialogBody>
        <DialogFooter>
          <Button variant="secondary" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            variant="primary"
            disabled={busy}
            onClick={() => {
              setError(null);
              setBusy(true);
              api
                .updateTrip(trip.id, look)
                .then(() => {
                  onSaved();
                  onOpenChange(false);
                })
                .catch((e: unknown) => setError(e instanceof Error ? e.message : String(e)))
                .finally(() => setBusy(false));
            }}
          >
            {busy ? "Working" : "Save"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

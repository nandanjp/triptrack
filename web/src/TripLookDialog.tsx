import { useEffect, useState } from "react";
import { Check, ImageOff, ImagePlus } from "lucide-react";
import { TRIP_COLORS, TRIP_COVERS, TRIP_ICONS, type TripCover as Cover } from "../../src/trips/look.ts";
import { api, photoUrl, type Photo, type TripDetail } from "./api.ts";
import { CoverArt } from "@/components/cover-art.tsx";
import { TripCover } from "@/components/trip-cover.tsx";
import { pickFiles } from "@kujoforall/paper-ui/lib/files";
import { uploadPhoto } from "@/lib/photo-prep.ts";
import { TRIP_ICON, tripLook, type TripLook } from "@/lib/trip-look.ts";
import { cn } from "@kujoforall/paper-ui/lib/utils";
import { Button, Callout, Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, Field, Image } from "@kujoforall/paper-ui";

const COVER_NAMES: Record<Cover, string> = {
  route: "Route",
  peaks: "Peaks",
  waves: "Waves",
  skyline: "Skyline",
  sunrise: "Sunrise",
};

const RING = "outline-2 outline-offset-2 outline-accent";
const TILE =
  "flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-control text-ink-secondary shadow-edge transition-colors hover:bg-tint-hover hover:text-ink [&_svg]:size-4";

/**
 * The cover's picture while it is being chosen. A new file is only uploaded on
 * Save, so one picked and then thought better of leaves nothing behind.
 */
type Picture = { kind: "none" } | { kind: "photo"; id: string } | { kind: "file"; file: File; url: string };

const pictureOf = (trip: TripDetail): Picture => (trip.coverPhotoId === null ? { kind: "none" } : { kind: "photo", id: trip.coverPhotoId });

/** Picture, colour, icon and scenery for a trip, previewed as they are picked. */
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
  const [picture, setPicture] = useState<Picture>(() => pictureOf(trip));
  const [photos, setPhotos] = useState<Photo[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Opened again, it starts from how the trip looks now, not from an abandoned try.
  useEffect(() => {
    if (!open) return;
    setLook(tripLook(trip));
    setPicture(pictureOf(trip));
    setError(null);
    api.photos(trip.id).then(setPhotos, (e: unknown) => {
      setPhotos([]);
      setError(`The trip's photos could not be loaded: ${e instanceof Error ? e.message : String(e)}`);
    });
  }, [open, trip]);

  // A picked file is shown from memory until it is saved or replaced.
  useEffect(() => {
    if (picture.kind !== "file") return;
    return () => {
      URL.revokeObjectURL(picture.url);
    };
  }, [picture]);

  const shown = picture.kind === "none" ? undefined : picture.kind === "file" ? picture.url : photoUrl(trip.id, picture.id, "display");
  // The current cover can be a picture uploaded for it, which is not among the photos.
  const choices = [...(trip.coverPhotoId !== null && photos !== null && !photos.some((p) => p.id === trip.coverPhotoId) ? [trip.coverPhotoId] : []), ...(photos ?? []).map((p) => p.id)];

  const save = async () => {
    setError(null);
    setBusy(true);
    try {
      const coverPhotoId = picture.kind === "none" ? null : picture.kind === "photo" ? picture.id : (await uploadPhoto(trip.id, picture.file, { gallery: false })).id;
      await api.updateTrip(trip.id, { ...look, coverPhotoId });
      onSaved();
      onOpenChange(false);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {/* The body scrolls on its own, so Save stays in reach under a tall picture. */}
      <DialogContent className="flex max-w-xl flex-col overflow-hidden">
        <DialogHeader>
          <DialogTitle>Change the look</DialogTitle>
          <DialogDescription>Everyone on the trip sees it this way, and so does anyone with the shared link.</DialogDescription>
        </DialogHeader>
        <DialogBody className="grid min-h-0 gap-5 overflow-y-auto">
          <TripCover look={look} photo={shown} className="mb-0" />

          <Field label="Picture">
            <div className="-m-1 flex max-h-40 flex-wrap gap-1.5 overflow-y-auto p-1" role="radiogroup" aria-label="Picture">
              <button
                type="button"
                role="radio"
                aria-checked={picture.kind === "none"}
                onClick={() => setPicture({ kind: "none" })}
                className={cn(TILE, "flex-col gap-0.5 text-caption", picture.kind === "none" && RING)}
              >
                <ImageOff />
                Scenery
              </button>
              <button
                type="button"
                role="radio"
                aria-checked={picture.kind === "file"}
                aria-label="Upload a picture"
                onClick={() => pickFiles(([file]) => file !== undefined && setPicture({ kind: "file", file, url: URL.createObjectURL(file) }), { accept: "image/*" })}
                className={cn(TILE, "flex-col gap-0.5 text-caption", picture.kind === "file" && RING)}
              >
                {picture.kind === "file" ? <Image src={picture.url} alt="" className="size-full rounded-none" /> : <ImagePlus />}
                {picture.kind !== "file" && "Upload"}
              </button>
              {choices.map((id) => (
                <button
                  key={id}
                  type="button"
                  role="radio"
                  aria-checked={picture.kind === "photo" && picture.id === id}
                  aria-label="Use this photo"
                  onClick={() => setPicture({ kind: "photo", id })}
                  className={cn(TILE, picture.kind === "photo" && picture.id === id && RING)}
                >
                  <Image src={photoUrl(trip.id, id, "thumb")} alt="" loading="lazy" className="size-full rounded-none" />
                </button>
              ))}
            </div>
          </Field>

          <Field label="Colour">
            <div className="flex flex-wrap gap-2.5 py-1" role="radiogroup" aria-label="Colour">
              {TRIP_COLORS.map((color) => (
                <button
                  key={color}
                  type="button"
                  role="radio"
                  aria-checked={look.color === color}
                  aria-label={color}
                  onClick={() => setLook({ ...look, color })}
                  className={cn("flex size-7 items-center justify-center rounded-full transition-transform duration-(--duration-base) hover:scale-110 active:scale-95", look.color === color && RING)}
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
                    onClick={() => setLook({ ...look, icon })}
                    className={cn(
                      "flex aspect-square items-center justify-center rounded-control text-ink-secondary transition-[background-color,color,transform] duration-(--duration-base) hover:bg-tint-hover hover:text-ink active:scale-90 [&_svg]:size-4.5",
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

          {picture.kind === "none" && (
            <Field label="Scenery">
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
                    <span className="relative block h-10 overflow-hidden rounded-small" style={{ backgroundColor: `var(--tag-${look.color}-bg)` }}>
                      <CoverArt cover={cover} color={look.color} className="absolute right-0 bottom-0 h-9 w-[125%]" />
                    </span>
                    {COVER_NAMES[cover]}
                  </button>
                ))}
              </div>
            </Field>
          )}

          {error !== null && (
        <Callout tone="danger" role="alert">
          {error}
        </Callout>
      )}
        </DialogBody>
        <DialogFooter>
          <Button variant="secondary" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button variant="primary" loading={busy} onClick={() => void save()}>
            Save
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

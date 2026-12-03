import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, MapPin, Trash2 } from "lucide-react";
import { api, photoUrl, type Day, type Photo } from "../api.ts";
import { dayLabel } from "@/components/day-parts.tsx";
import { OptionSelect } from "@/components/option-select.tsx";
import { cn } from "@/lib/utils.ts";
import { Button } from "@/ui/button.tsx";
import { Dialog, DialogContent, DialogTitle } from "@/ui/dialog.tsx";

/** Radix keeps the empty string for "nothing chosen", so absence needs a name. */
const NONE = "__none__";

const taken = (iso: string): string =>
  new Date(iso).toLocaleString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

/* One photo at the size it is kept, with where it belongs underneath: which day,
   and which plan of that day. Left and right step through `photos`, which is
   whatever set it was opened from. */
export function PhotoViewer({
  tripId,
  photos,
  days,
  openId,
  onOpenChange,
  onChange,
}: {
  tripId: string;
  photos: Photo[];
  days: Day[];
  /** The photo showing, or null for closed. */
  openId: string | null;
  onOpenChange: (id: string | null) => void;
  onChange: () => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);

  const index = photos.findIndex((p) => p.id === openId);
  const photo = index < 0 ? undefined : photos[index];
  const previous = index > 0 ? photos[index - 1] : undefined;
  const next = index >= 0 ? photos[index + 1] : undefined;

  useEffect(() => {
    setConfirming(false);
    setError(null);
  }, [openId]);

  /**
   * The photo on screen. Stepping to another fades this one out first, and the
   * next fades in once it has gone; opening the viewer shows its photo at once.
   */
  const [shown, setShown] = useState<string | null>(openId);
  useEffect(() => {
    if (openId === null || shown === null) setShown(openId);
  }, [openId, shown]);
  const leaving = photo !== undefined && shown !== photo.id ? photos.find((p) => p.id === shown) : undefined;
  const onScreen = leaving ?? photo;

  // The neighbours load ahead, so the one stepped to is usually ready to fade in.
  useEffect(() => {
    for (const p of [previous, next]) if (p !== undefined) new Image().src = photoUrl(tripId, p.id, "display");
  }, [tripId, previous, next]);

  const act = async (fn: () => Promise<unknown>) => {
    setError(null);
    try {
      await fn();
      onChange();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : String(e));
    }
  };

  const day = photo === undefined ? undefined : days.find((d) => d.id === photo.dayId);

  return (
    <Dialog open={photo !== undefined} onOpenChange={(open) => !open && onOpenChange(null)}>
      <DialogContent
        className="flex max-h-[92dvh] max-w-4xl flex-col overflow-hidden"
        aria-describedby={undefined}
        onKeyDown={(event) => {
          // Not while a list is open or a field has the keys.
          if ((event.target as HTMLElement).closest("[role=combobox],[role=listbox]") !== null) return;
          if (event.key === "ArrowLeft" && previous !== undefined) onOpenChange(previous.id);
          if (event.key === "ArrowRight" && next !== undefined) onOpenChange(next.id);
        }}
      >
        <DialogTitle className="sr-only">Photo</DialogTitle>
        {photo !== undefined && (
          <>
            <div className="relative flex min-h-0 flex-1 items-center justify-center bg-surface-sunken">
              {onScreen !== undefined && (
                <img
                  key={onScreen.id}
                  src={photoUrl(tripId, onScreen.id, "display")}
                  alt=""
                  width={onScreen.width}
                  height={onScreen.height}
                  // Held at nothing once faded, until the next takes its place.
                  className={cn("max-h-[62dvh] w-auto max-w-full object-contain", leaving === undefined ? "animate-fade-in" : "animate-fade-out [animation-fill-mode:forwards]")}
                  onAnimationEnd={() => setShown(openId)}
                />
              )}
              {previous !== undefined && (
                <Button variant="secondary" size="icon" aria-label="Previous photo" className="absolute top-1/2 left-2 -translate-y-1/2" onClick={() => onOpenChange(previous.id)}>
                  <ChevronLeft />
                </Button>
              )}
              {next !== undefined && (
                <Button variant="secondary" size="icon" aria-label="Next photo" className="absolute top-1/2 right-2 -translate-y-1/2" onClick={() => onOpenChange(next.id)}>
                  <ChevronRight />
                </Button>
              )}
            </div>

            <div className="grid gap-3 border-t border-hairline px-5 py-4">
              <p className="numeric flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-ink-secondary">
                <span>{photo.takenAt === null ? "No time recorded" : taken(photo.takenAt)}</span>
                {photo.lat !== null && photo.lng !== null && (
                  <a
                    href={`https://www.openstreetmap.org/?mlat=${photo.lat}&mlon=${photo.lng}#map=16/${photo.lat}/${photo.lng}`}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center gap-1 underline decoration-ink-tertiary underline-offset-2 hover:text-ink"
                  >
                    <MapPin className="size-3.5 text-tag-green-ink" />
                    Where it was taken
                  </a>
                )}
                <span className="ml-auto">
                  {index + 1} of {photos.length}
                </span>
              </p>

              <div className="flex flex-wrap items-center gap-2">
                <OptionSelect
                  aria-label="Day"
                  className="w-44"
                  value={photo.dayId ?? NONE}
                  onValueChange={(value) => act(() => api.movePhoto(tripId, photo.id, { dayId: value === NONE ? null : value }))}
                  options={[{ value: NONE, label: "No day" }, ...days.map((d) => ({ value: d.id, label: dayLabel(d) }))]}
                />
                {day !== undefined && day.entries.length > 0 && (
                  <OptionSelect
                    aria-label="Plan"
                    className="w-56"
                    value={photo.entryId ?? NONE}
                    onValueChange={(value) => act(() => api.movePhoto(tripId, photo.id, { entryId: value === NONE ? null : value }))}
                    options={[{ value: NONE, label: "No plan in particular" }, ...day.entries.map((e) => ({ value: e.id, label: e.title }))]}
                  />
                )}

                <span className="flex-1" />

                {confirming ? (
                  <>
                    <Button variant="ghost" size="sm" onClick={() => setConfirming(false)}>
                      Keep it
                    </Button>
                    <Button
                      variant="danger"
                      size="sm"
                      onClick={() =>
                        act(async () => {
                          await api.removePhoto(tripId, photo.id);
                          // On to a neighbour, so deleting several is not open, delete, open, delete.
                          onOpenChange(next?.id ?? previous?.id ?? null);
                        })
                      }
                    >
                      Delete photo
                    </Button>
                  </>
                ) : (
                  <Button variant="ghost" size="sm" onClick={() => setConfirming(true)}>
                    <Trash2 />
                    Delete
                  </Button>
                )}
              </div>

              {error !== null && <p className="text-sm text-danger">{error}</p>}
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

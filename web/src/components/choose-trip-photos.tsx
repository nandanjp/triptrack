import { useEffect, useState } from "react";
import { Images } from "lucide-react";
import { api, photoUrl, type Day, type Photo } from "../api.ts";
import { dayLabel } from "@/components/day-parts.tsx";
import { Button, Callout, Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, EmptyState, Image, ImageCard, Skeleton } from "@kujoforall/paper-ui";

/**
 * Photos already on the trip, put on a day without uploading them again: the ones
 * on no day first, then each other day's. A photo is on one day at a time, so one
 * chosen from another day moves here, and the dialog says so.
 */
export function ChooseTripPhotos({
  tripId,
  day,
  days,
  open,
  onOpenChange,
  onAdded,
}: {
  tripId: string;
  day: { id: string; label: string };
  days: Day[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onAdded: () => void;
}) {
  const [photos, setPhotos] = useState<Photo[] | null>(null);
  const [chosen, setChosen] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setChosen(new Set());
    setError(null);
    setPhotos(null);
    api.photos(tripId).then(setPhotos, (e: unknown) => setError(e instanceof Error ? e.message : String(e)));
  }, [open, tripId]);

  const elsewhere = (photos ?? []).filter((p) => p.dayId !== day.id);
  const groups = [
    { key: "none", label: "Not on a day", photos: elsewhere.filter((p) => p.dayId === null) },
    ...days.filter((d) => d.id !== day.id).map((d) => ({ key: d.id, label: dayLabel(d), photos: elsewhere.filter((p) => p.dayId === d.id) })),
  ].filter((g) => g.photos.length > 0);
  const moving = [...chosen].filter((id) => elsewhere.find((p) => p.id === id)?.dayId != null).length;

  const toggle = (id: string) => {
    const next = new Set(chosen);
    if (!next.delete(id)) next.add(id);
    setChosen(next);
  };

  const add = async () => {
    setBusy(true);
    setError(null);
    try {
      await Promise.all([...chosen].map((id) => api.movePhoto(tripId, id, { dayId: day.id })));
      onAdded();
      onOpenChange(false);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {/* The body scrolls on its own, so the button to add stays in reach. */}
      <DialogContent className="flex max-w-2xl flex-col overflow-hidden">
        <DialogHeader>
          <DialogTitle>Add photos from this trip</DialogTitle>
          <DialogDescription>For {day.label}. A photo is kept on one day, so one from another day moves here.</DialogDescription>
        </DialogHeader>
        <DialogBody className="grid min-h-0 gap-5 overflow-y-auto">
          {photos === null && error === null && (
            <ul aria-label="Loading" className="grid grid-cols-4 gap-1.5 sm:grid-cols-6">
              {Array.from({ length: 12 }, (_, i) => (
                <li key={i}>
                  <Skeleton className="aspect-square rounded-overlay" />
                </li>
              ))}
            </ul>
          )}
          {photos !== null && groups.length === 0 && (
            <EmptyState
              compact
              icon={Images}
              title={photos.length === 0 ? "This trip has no photos yet" : "Nothing else to add"}
              description={photos.length === 0 ? "Upload some first, from the trip's Photos." : `Every photo on this trip is already on ${day.label}.`}
            />
          )}
          {groups.map((group) => (
            <section key={group.key}>
              <h3 className="mb-2 text-caption font-medium text-ink-tertiary">
                {group.label} <span className="tabular-nums">{group.photos.length}</span>
              </h3>
              <ul className="grid grid-cols-4 gap-1.5 sm:grid-cols-6">
                {group.photos.map((photo) => {
                  const on = chosen.has(photo.id);
                  return (
                    <li key={photo.id}>
                      {/* The kit's card, always picking: a press ticks it, and the button
                          inside keeps it in reach of the keyboard. */}
                      <ImageCard selecting selected={on} onSelect={() => toggle(photo.id)}>
                        <button type="button" aria-pressed={on} aria-label={photo.takenAt === null ? "Photo" : `Photo taken at ${photo.takenAt.slice(11, 16)}`} className="block w-full">
                          <Image src={photoUrl(tripId, photo.id, "thumb")} alt="" ratio="square" loading="lazy" />
                        </button>
                      </ImageCard>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
          {error !== null && (
            <Callout tone="danger" role="alert">
              {error}
            </Callout>
          )}
        </DialogBody>
        <DialogFooter>
          {moving > 0 && <span className="mr-auto text-caption text-ink-tertiary">{moving === 1 ? "1 moves from another day" : `${moving} move from other days`}</span>}
          <Button variant="secondary" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button variant="primary" loading={busy} disabled={chosen.size === 0} onClick={() => void add()}>
            {chosen.size === 0 ? `Add to ${day.label}` : `Add ${chosen.size} to ${day.label}`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

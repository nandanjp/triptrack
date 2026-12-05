import { useState } from "react";
import { CalendarDays, Clock, Info, ListTodo, MapPin, Trash2 } from "lucide-react";
import { api, photoUrl, type Day, type Photo } from "../api.ts";
import { dayLabel } from "@/components/day-parts.tsx";
import { OptionSelect } from "@/components/option-select.tsx";
import { Button, ImageViewer, Property, PropertyList, TextLink, Tooltip, useConfirm, useToast } from "@kujoforall/paper-ui";

/** Radix keeps the empty string for "nothing chosen", so absence needs a name. */
const NONE = "__none__";

const taken = (iso: string): string =>
  new Date(iso).toLocaleString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

/* One photo as large as the window allows, in the kit's ImageViewer: the arrows
   and a swipe step through `photos` (whatever set it was opened from), and the
   neighbours load ahead. Beside it, where it belongs: when and where it was
   taken, which day, and which plan of that day. */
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
  const confirm = useConfirm();
  const toast = useToast();
  const [details, setDetails] = useState(true);

  const index = photos.findIndex((p) => p.id === openId);
  const photo = index < 0 ? undefined : photos[index];
  if (photo === undefined) return null;
  const previous = photos[index - 1];
  const next = photos[index + 1];
  const day = days.find((d) => d.id === photo.dayId);

  const act = async (fn: () => Promise<unknown>) => {
    try {
      await fn();
      onChange();
    } catch (e: unknown) {
      toast({ tone: "error", message: e instanceof Error ? e.message : String(e) });
    }
  };

  const remove = async () => {
    const yes = await confirm({ title: "Delete this photo?", description: "It goes from the trip, and from any day or page it is on. This cannot be undone.", confirmLabel: "Delete photo", danger: true });
    if (!yes) return;
    await act(async () => {
      await api.removePhoto(tripId, photo.id);
      // On to a neighbour, so deleting several is not open, delete, open, delete.
      onOpenChange(next?.id ?? previous?.id ?? null);
    });
  };

  return (
    <ImageViewer
      title="Photo"
      items={photos.map((p) => ({ id: p.id, src: photoUrl(tripId, p.id, "display"), placeholder: photoUrl(tripId, p.id, "thumb"), alt: "", aspect: p.width / p.height }))}
      id={photo.id}
      onShow={onOpenChange}
      onClose={() => onOpenChange(null)}
      panelOpen={details}
      toolbar={
        <>
          <Tooltip content={details ? "Hide details" : "Show details"}>
            <Button variant="ghost" size="icon" aria-label="Details" aria-pressed={details} onClick={() => setDetails((d) => !d)}>
              <Info />
            </Button>
          </Tooltip>
          <Tooltip content="Delete">
            <Button variant="ghost" size="icon" aria-label="Delete" onClick={() => void remove()}>
              <Trash2 />
            </Button>
          </Tooltip>
        </>
      }
      panel={
        <PropertyList className="p-4">
          <Property icon={Clock} label="Taken">
            <span className="px-1.5 text-sm tabular-nums">{photo.takenAt === null ? "No time recorded" : taken(photo.takenAt)}</span>
          </Property>
          {photo.lat !== null && photo.lng !== null && (
            <Property icon={MapPin} label="Where">
              <TextLink variant="action" external className="px-1.5 text-sm" href={`https://www.openstreetmap.org/?mlat=${photo.lat}&mlon=${photo.lng}#map=16/${photo.lat}/${photo.lng}`}>
                On the map
              </TextLink>
            </Property>
          )}
          <Property icon={CalendarDays} label="Day">
            <OptionSelect
              aria-label="Day"
              size="sm"
              className="w-full"
              value={photo.dayId ?? NONE}
              onValueChange={(value) => void act(() => api.movePhoto(tripId, photo.id, { dayId: value === NONE ? null : value }))}
              options={[{ value: NONE, label: "No day" }, ...days.map((d) => ({ value: d.id, label: dayLabel(d) }))]}
            />
          </Property>
          {day !== undefined && day.entries.length > 0 && (
            <Property icon={ListTodo} label="Plan">
              <OptionSelect
                aria-label="Plan"
                size="sm"
                className="w-full"
                value={photo.entryId ?? NONE}
                onValueChange={(value) => void act(() => api.movePhoto(tripId, photo.id, { entryId: value === NONE ? null : value }))}
                options={[{ value: NONE, label: "No plan in particular" }, ...day.entries.map((e) => ({ value: e.id, label: e.title }))]}
              />
            </Property>
          )}
        </PropertyList>
      }
    />
  );
}

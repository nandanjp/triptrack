import { useCallback, useEffect, useState } from "react";
import { Camera, ImagePlus } from "lucide-react";
import { api, type Day, type Photo } from "./api.ts";
import { PhotoStrip } from "@/components/photo-strip.tsx";
import { PhotoViewer } from "@/components/photo-viewer.tsx";
import { ListPlaceholder } from "@/components/placeholders.tsx";
import { Empty, Panel, PanelHeader } from "@/components/section.tsx";
import { PhotoUploader } from "@/components/photo-uploader.tsx";
import { carriesFiles, filesFromDrop } from "@/lib/files.ts";
import { cn } from "@/lib/utils.ts";
import { Button } from "@/ui/button.tsx";

const dayLabel = (day: Day): string =>
  day.date === null
    ? `Day ${day.dayNumber}`
    : new Date(`${day.date}T00:00:00`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });

/** Every photo on the trip, under the day it belongs to. */
export function Photos({ tripId, version, onChange }: { tripId: string; version: number; onChange: () => void }) {
  const [photos, setPhotos] = useState<Photo[] | null>(null);
  const [days, setDays] = useState<Day[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [dropping, setDropping] = useState(false);
  const [adding, setAdding] = useState(false);
  /** Files dropped on the page; the dialog opens on them, ready to be looked over. */
  const [dropped, setDropped] = useState<File[]>([]);

  const load = useCallback(() => {
    Promise.all([api.photos(tripId), api.days(tripId)])
      .then(([p, d]) => {
        setPhotos(p);
        setDays(d);
      })
      .catch((e: unknown) => setError(e instanceof Error ? e.message : String(e)));
  }, [tripId]);

  useEffect(load, [load, version]);

  if (photos === null) return <ListPlaceholder rows={3} />;

  const groups = [
    ...days.map((day) => ({ key: day.id, label: dayLabel(day), photos: photos.filter((p) => p.dayId === day.id) })),
    { key: "loose", label: "Not on a day", photos: photos.filter((p) => p.dayId === null) },
  ].filter((group) => group.photos.length > 0);

  // Left and right in the viewer follow the page: day by day, then the loose ones.
  const ordered = groups.flatMap((group) => group.photos);

  return (
    <div
      className="grid animate-rise-in gap-7"
      onDragOver={(event) => {
        if (!carriesFiles(event)) return;
        event.preventDefault();
        setDropping(true);
      }}
      onDragLeave={() => setDropping(false)}
      onDrop={(event) => {
        if (!carriesFiles(event)) return;
        event.preventDefault();
        setDropping(false);
        void filesFromDrop(event.dataTransfer).then((files) => {
          setDropped(files);
          setAdding(true);
        });
      }}
    >
      <Panel className={cn("transition-shadow duration-150", dropping && "shadow-[0_0_0_2px_var(--accent)]")}>
        <PanelHeader
          title="Photos"
          description="A few from each day, to remember it by. Small copies are kept here; the full-size ones stay wherever you took them."
          action={
            <Button variant="primary" size="sm" onClick={() => setAdding(true)}>
              <ImagePlus />
              Add photos
            </Button>
          }
        />
        {photos.length === 0 ? (
          <Empty icon={Camera} color="pink">
            No photos yet. Add some and each one goes to the day it was taken, by the time the camera wrote into it.
          </Empty>
        ) : (
          <div className="divide-y divide-hairline">
            {groups.map((group) => (
              <section key={group.key} className="px-4 py-3">
                <h3 className="numeric mb-2 flex items-baseline gap-2 text-sm font-medium text-ink-secondary">
                  {group.label}
                  <span className="text-caption font-normal text-ink-tertiary">{group.photos.length}</span>
                </h3>
                <PhotoStrip tripId={tripId} photos={group.photos} onOpen={(photo) => setOpenId(photo.id)} />
              </section>
            ))}
          </div>
        )}
      </Panel>

      {error !== null && <p className="text-sm text-danger">{error}</p>}

      <PhotoUploader tripId={tripId} open={adding} onOpenChange={setAdding} dropped={dropped} onAdded={load} />

      <PhotoViewer
        tripId={tripId}
        photos={ordered}
        days={days}
        openId={openId}
        onOpenChange={setOpenId}
        onChange={() => {
          load();
          onChange();
        }}
      />
    </div>
  );
}

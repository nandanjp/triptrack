import { useCallback, useEffect, useRef, useState, type DragEvent } from "react";
import { Camera, ImagePlus } from "lucide-react";
import { api, type Day, type Photo } from "./api.ts";
import { PhotoStrip } from "@/components/photo-strip.tsx";
import { PhotoViewer } from "@/components/photo-viewer.tsx";
import { ListPlaceholder } from "@/components/placeholders.tsx";
import { Empty, Panel, PanelBody, PanelHeader } from "@/components/section.tsx";
import { UploadStatus } from "@/components/upload-status.tsx";
import { usePhotoUpload } from "@/lib/photo-upload.ts";
import { cn } from "@/lib/utils.ts";
import { Button } from "@/ui/button.tsx";

const dayLabel = (day: Day): string =>
  day.date === null
    ? `Day ${day.dayNumber}`
    : new Date(`${day.date}T00:00:00`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });

const images = (files: FileList | null): File[] => [...(files ?? [])].filter((file) => file.type.startsWith("image/"));

/** Every photo on the trip, under the day it belongs to. */
export function Photos({ tripId, version, onChange }: { tripId: string; version: number; onChange: () => void }) {
  const [photos, setPhotos] = useState<Photo[] | null>(null);
  const [days, setDays] = useState<Day[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [dropping, setDropping] = useState(false);
  const picker = useRef<HTMLInputElement>(null);

  const load = useCallback(() => {
    Promise.all([api.photos(tripId), api.days(tripId)])
      .then(([p, d]) => {
        setPhotos(p);
        setDays(d);
      })
      .catch((e: unknown) => setError(e instanceof Error ? e.message : String(e)));
  }, [tripId]);

  useEffect(load, [load, version]);

  const upload = usePhotoUpload(tripId, load);

  if (photos === null) return <ListPlaceholder rows={3} />;

  const groups = [
    ...days.map((day) => ({ key: day.id, label: dayLabel(day), photos: photos.filter((p) => p.dayId === day.id) })),
    { key: "loose", label: "Not on a day", photos: photos.filter((p) => p.dayId === null) },
  ].filter((group) => group.photos.length > 0);

  // Left and right in the viewer follow the page: day by day, then the loose ones.
  const ordered = groups.flatMap((group) => group.photos);

  const drop = (event: DragEvent) => {
    event.preventDefault();
    setDropping(false);
    void upload.add(images(event.dataTransfer.files));
  };

  return (
    <div
      className="grid animate-rise-in gap-7"
      onDragOver={(event) => {
        event.preventDefault();
        setDropping(true);
      }}
      onDragLeave={() => setDropping(false)}
      onDrop={drop}
    >
      <Panel className={cn("transition-shadow duration-150", dropping && "shadow-[0_0_0_2px_var(--accent)]")}>
        <PanelHeader
          title="Photos"
          description="A few from each day, to remember it by. Small copies are kept here; the full-size ones stay wherever you took them."
          action={
            <Button variant="primary" size="sm" disabled={upload.report?.running === true} onClick={() => picker.current?.click()}>
              <ImagePlus />
              Add photos
            </Button>
          }
        />
        <input
          ref={picker}
          type="file"
          accept="image/*"
          multiple
          hidden
          onChange={(event) => {
            void upload.add(images(event.target.files));
            // So choosing the same files again is still a change.
            event.target.value = "";
          }}
        />

        {upload.report !== null && (
          <PanelBody className="border-b border-hairline">
            <UploadStatus report={upload.report} onDismiss={upload.dismiss} />
          </PanelBody>
        )}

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

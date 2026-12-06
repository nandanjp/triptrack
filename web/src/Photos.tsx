import { justify, masonry } from "@kujoforall/paper-ui/lib/justified";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Camera, ImagePlus } from "lucide-react";
import { api, photoUrl, type Day, type Photo } from "./api.ts";
import { Link, tripPath } from "./routing.ts";
import { dayLabel } from "@/components/day-parts.tsx";
import { PhotoViewer } from "@/components/photo-viewer.tsx";
import { ListPlaceholder, LoadFailed } from "@/components/placeholders.tsx";
import { Panel } from "@/components/section.tsx";
import { PhotoUploader } from "@/components/photo-uploader.tsx";
import { carriesFiles, filesFromDrop } from "@kujoforall/paper-ui/lib/files";
import { bento } from "@kujoforall/paper-ui/lib/bento";
import { cn } from "@kujoforall/paper-ui/lib/utils";
import { Badge, Button, Callout, EmptyState, Image, Segmented, tagColorFor } from "@kujoforall/paper-ui";

const LAYOUTS = [
  { value: "bento", label: "Bento" },
  { value: "board", label: "Board" },
  { value: "days", label: "By day" },
] as const;
type Layout = (typeof LAYOUTS)[number]["value"];

/** Which layout this browser last chose. A convenience, so a failure to read or write it changes nothing. */
const LAYOUT_KEY = "triptrack:photo-layout";
const storedLayout = (): Layout => {
  try {
    const stored = localStorage.getItem(LAYOUT_KEY);
    return LAYOUTS.some((l) => l.value === stored) ? (stored as Layout) : "bento";
  } catch {
    return "bento";
  }
};

type Group = { key: string; day: Day | null; photos: Photo[] };

const aspect = (photo: Photo) => photo.width / photo.height;

/**
 * Every photo on the trip, laid out three ways: a bento of each day, with its
 * best-placed photo given the most room; a board of columns, each photo at its
 * own shape; and the plain rows under each day.
 */
export function Photos({ tripId, version, onChange }: { tripId: string; version: number; onChange: () => void }) {
  const [photos, setPhotos] = useState<Photo[] | null>(null);
  const [days, setDays] = useState<Day[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [dropping, setDropping] = useState(false);
  const [adding, setAdding] = useState(false);
  /** Files dropped on the page; the dialog opens on them, ready to be looked over. */
  const [dropped, setDropped] = useState<File[]>([]);
  const [layout, setLayout] = useState<Layout>(storedLayout);

  const load = useCallback(() => {
    Promise.all([api.photos(tripId), api.days(tripId)])
      .then(([p, d]) => {
        setPhotos(p);
        setDays(d);
      })
      .catch((e: unknown) => setError(e instanceof Error ? e.message : String(e)));
  }, [tripId]);

  useEffect(load, [load, version]);

  if (photos === null) return error === null ? <ListPlaceholder rows={3} /> : <LoadFailed what="The photos" error={error} retry={() => { setError(null); load(); }} />;

  const groups: Group[] = [
    ...days.map((day) => ({ key: day.id, day, photos: photos.filter((p) => p.dayId === day.id) })),
    { key: "loose", day: null, photos: photos.filter((p) => p.dayId === null) },
  ].filter((group) => group.photos.length > 0);

  const dayCount = groups.filter((g) => g.day !== null).length;
  // Left and right in the viewer follow the page: day by day, then the loose ones.
  const ordered = groups.flatMap((group) => group.photos);

  const choose = (next: Layout) => {
    setLayout(next);
    try {
      localStorage.setItem(LAYOUT_KEY, next);
    } catch {
      // Remembering is a nicety; the choice still holds for this visit.
    }
  };

  return (
    <div
      className={cn("grid animate-rise-in gap-6 rounded-overlay transition-shadow duration-(--duration-base)", dropping && "shadow-[0_0_0_2px_var(--accent)]")}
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
      <header className="flex flex-wrap items-center gap-3">
        <p className="tabular-nums min-w-0 flex-1 text-sm text-ink-secondary">
          {photos.length === 0 ? "Small copies are kept here; the full-size ones stay wherever you took them." : `${photos.length} ${photos.length === 1 ? "photo" : "photos"}${dayCount === 0 ? "" : ` from ${dayCount} ${dayCount === 1 ? "day" : "days"}`}`}
        </p>
        {photos.length > 0 && <Segmented label="Layout" options={LAYOUTS} value={layout} onChange={choose} className="w-full sm:w-64" />}
        <Button variant="primary" size="sm" onClick={() => setAdding(true)}>
          <ImagePlus />
          Add photos
        </Button>
      </header>

      {photos.length === 0 ? (
        <Panel>
          <EmptyState compact icon={Camera} title="No photos yet" description="Add some and each one goes to the day it was taken, by the time the camera wrote into it." />
        </Panel>
      ) : layout === "bento" ? (
        <div className="grid gap-10">
          {groups.map((group) => (
            <Bento key={group.key} tripId={tripId} group={group} onOpen={setOpenId} />
          ))}
        </div>
      ) : layout === "board" ? (
        <Board tripId={tripId} photos={ordered} days={days} onOpen={setOpenId} />
      ) : (
        <Panel className="divide-y divide-hairline">
          {groups.map((group) => (
            <section key={group.key} className="px-4 py-3">
              <GroupHeading tripId={tripId} group={group} />
              <DayRows tripId={tripId} photos={group.photos} onOpen={(photo) => setOpenId(photo.id)} />
            </section>
          ))}
        </Panel>
      )}

      {error !== null && (
        <Callout tone="danger" role="alert">
          {error}
        </Callout>
      )}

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

function GroupHeading({ tripId, group }: { tripId: string; group: Group }) {
  const area = group.day?.locations[0];
  return (
    <h3 className="tabular-nums mb-2.5 flex flex-wrap items-center gap-2 text-sm font-medium text-ink-secondary">
      {group.day === null ? (
        "Not on a day"
      ) : (
        <Link href={tripPath(tripId, "days", group.day.id)} className="-mx-1 rounded-control px-1 text-ink transition-colors hover:bg-tint-hover">
          {dayLabel(group.day)}
        </Link>
      )}
      {area !== undefined && (
        <Badge color={tagColorFor(area.name)}>{area.name}</Badge>
      )}
      <span className="text-caption font-normal text-ink-tertiary">{group.photos.length}</span>
    </h3>
  );
}

/**
 * The shape of a day's cells: the middle shape of its photos, held between 2:3
 * and 4:3. Phones take portraits, so a day of them gets tall cells and each
 * portrait fills one with next to no cropping; a day of landscapes gets wide ones.
 */
function cellShape(photos: Photo[]): number {
  const sorted = photos.map(aspect).sort((a, b) => a - b);
  const middle = sorted[Math.floor(sorted.length / 2)] ?? 1;
  return Math.min(Math.max(middle, 2 / 3), 4 / 3);
}

/**
 * How much room a photo asks for, against its day's cell: one much wider than
 * a cell takes two columns, one much taller two rows, and the first of a day
 * with enough company two of each, so every day opens on one photo and the
 * rest gather around it.
 */
function ask(photo: Photo, index: number, count: number, cell: number): [number, number] {
  if (index === 0 && count >= 4) return [2, 2];
  const relative = aspect(photo) / cell;
  if (relative >= 1.6) return [2, 1];
  if (relative <= 0.62) return [1, 2];
  return [1, 1];
}

/** The width of an element, kept current as it changes. */
function useWidth() {
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const el = box.current;
    if (el === null) return;
    const observer = new ResizeObserver(([entry]) => setWidth(Math.round(entry!.contentRect.width)));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return [box, width] as const;
}

/* A day's photos as rows that each fill the width (the kit's justify), every photo
   uncropped in its own shape. A strip of one fixed height left a day of portraits
   as three or four small ones and a ragged gap on a phone. The rows are low, for a
   glance across many days; a last row that is not full keeps that height. */
function DayRows({ tripId, photos, onOpen }: { tripId: string; photos: Photo[]; onOpen: (photo: Photo) => void }) {
  const [box, width] = useWidth();
  const rows = justify(photos, width, { id: (p) => p.id, aspect, rowHeight: Math.round(Math.min(180, Math.max(110, width / 3.4))), gap: 6 });
  return (
    <div ref={box} className="grid gap-1.5">
      {rows.map((line) =>
        line.kind !== "row" ? null : (
          <div key={line.key} className="flex gap-1.5" style={{ height: line.height - 6 }}>
            {line.cells.map(({ item, width: w }) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onOpen(item)}
                aria-label={item.takenAt === null ? "Open photo" : `Open photo taken at ${item.takenAt.slice(11, 16)}`}
                className="block shrink-0 animate-rise-in overflow-hidden rounded-control bg-tint-hover transition-[transform,box-shadow] duration-(--duration-base) ease-out-notion hover:scale-[1.03] hover:shadow-md active:scale-100"
                style={{ width: w }}
              >
                <Image src={photoUrl(tripId, item.id, "thumb")} alt="" loading="lazy" decoding="async" className="size-full rounded-none" />
              </button>
            ))}
          </div>
        ),
      )}
    </div>
  );
}

function Bento({ tripId, group, onOpen }: { tripId: string; group: Group; onOpen: (id: string) => void }) {
  const [box, width] = useWidth();
  const portrait = cellShape(group.photos) < 1;
  // Tall cells are narrower, so a portrait day fits more of them across.
  const across = width < 560 ? (portrait ? 3 : 2) : width < 1100 ? (portrait ? 5 : 4) : portrait ? 7 : 6;
  const cell = cellShape(group.photos);
  const GAP = 8;
  const cellWidth = (width - GAP * (across - 1)) / across;
  const asked = group.photos.map((photo, index) => ask(photo, index, group.photos.length, cell));
  // A day too small to fill a row is one row of the same size of cell that ends
  // short, rather than having photos stretched, and cropped, across the rest.
  const wide = asked.reduce((sum, [w]) => sum + Math.min(w, across), 0);
  const columns = Math.min(across, wide);
  const asks = wide < across ? asked.map(([w]): [number, number] => [w, 1]) : asked;
  const { tiles } = bento(group.photos, columns, (_, index) => asks[index]!, { aspect, cell });
  return (
    <section>
      <GroupHeading tripId={tripId} group={group} />
      <div ref={box}>
        <div
          className="grid"
          style={{ gap: GAP, gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`, gridAutoRows: Math.round(cellWidth / cell), maxWidth: columns * cellWidth + GAP * (columns - 1) }}
        >
          {width > 0 &&
            tiles.map(({ item, col, row, width: w, height: h }, index) => (
              <div
                key={item.id}
                className="animate-rise-in"
                style={{ gridColumn: `${col + 1} / span ${w}`, gridRow: `${row + 1} / span ${h}`, animationDelay: `${Math.min(index, 12) * 30}ms`, animationFillMode: "both" }}
              >
                <Tile tripId={tripId} photo={item} onOpen={onOpen} className="size-full" />
              </div>
            ))}
        </div>
      </div>
    </section>
  );
}

function Tile({ tripId, photo, onOpen, className, caption }: { tripId: string; photo: Photo; onOpen: (id: string) => void; className?: string; caption?: string }) {
  return (
    <button
      type="button"
      onClick={() => onOpen(photo.id)}
      aria-label={photo.takenAt === null ? "Open photo" : `Open photo taken at ${photo.takenAt.slice(11, 16)}`}
      className={cn("group/tile relative block overflow-hidden rounded-surface bg-tint-hover shadow-xs transition-[transform,box-shadow] duration-(--duration-slow) ease-out-notion hover:shadow-md active:scale-[0.99]", className)}
    >
      <Image
        src={photoUrl(tripId, photo.id, "display")}
        placeholder={photoUrl(tripId, photo.id, "thumb")}
        alt=""
        loading="lazy"
        className="size-full"
        imgClassName="transition-transform duration-(--duration-reveal) ease-out-notion group-hover/tile:scale-[1.04]"
      />
      {(caption !== undefined || photo.takenAt !== null) && (
        // A scrim, so white text reads on any photo.
        <span className="pointer-events-none absolute inset-x-0 bottom-0 flex items-end justify-between gap-2 bg-gradient-to-t from-on-media-strong to-transparent px-2.5 pt-6 pb-2 text-left text-caption font-medium text-on-media-ink opacity-0 transition-opacity duration-(--duration-base) group-hover/tile:opacity-100 group-focus-visible/tile:opacity-100">
          <span className="truncate">{caption}</span>
          {photo.takenAt !== null && <span className="tabular-nums shrink-0">{photo.takenAt.slice(11, 16)}</span>}
        </span>
      )}
    </button>
  );
}

/** Columns by the room there is: two on a phone, up to five on a wide screen. */
const columnsFor = (width: number) => (width < 560 ? 2 : width < 900 ? 3 : width < 1240 ? 4 : 5);

function Board({ tripId, photos, days, onOpen }: { tripId: string; photos: Photo[]; days: Day[]; onOpen: (id: string) => void }) {
  const [box, width] = useWidth();

  const { places, height } = masonry(photos, width, { aspect: (p) => Math.min(Math.max(aspect(p), 0.5), 2.2), columns: columnsFor(width), gap: 10 });
  const labelFor = (photo: Photo) => {
    const day = days.find((d) => d.id === photo.dayId);
    return day === undefined ? "Not on a day" : dayLabel(day);
  };

  return (
    <div ref={box} className="relative" style={{ height }}>
      {places.map(({ item, x, y, width: w, height: h }, index) => (
        <div key={item.id} className="absolute animate-rise-in" style={{ left: x, top: y, width: w, height: h, animationDelay: `${Math.min(index, 16) * 25}ms`, animationFillMode: "both" }}>
          <Tile tripId={tripId} photo={item} onOpen={onOpen} caption={labelFor(item)} className="size-full" />
        </div>
      ))}
    </div>
  );
}

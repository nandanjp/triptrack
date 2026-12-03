import { useState } from "react";
import { ChevronLeft, ChevronRight, ImagePlus, MoreHorizontal, Trash2 } from "lucide-react";
import { api, type Participant } from "./api.ts";
import { Link, navigate, tripPath, useCrumbs } from "./routing.ts";
import { useItinerary } from "@/hooks/use-itinerary.ts";
import { cn } from "@/lib/utils.ts";
import { Badge } from "@/ui/badge.tsx";
import { Button } from "@/ui/button.tsx";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/ui/dropdown-menu.tsx";
import { ConfirmDialog, type Confirmation } from "@/components/confirm-dialog.tsx";
import { Costs } from "@/components/costs.tsx";
import { DocumentEditor } from "@/editor/document-editor.tsx";
import { AddEntry, DayDate, DayFacts, EntryRow, dayLabel, tint, today } from "@/components/day-parts.tsx";
import { PhotoStrip, STRIP_SIZES } from "@/components/photo-strip.tsx";
import { ChooseTripPhotos } from "@/components/choose-trip-photos.tsx";
import { PhotoUploader } from "@/components/photo-uploader.tsx";
import { PhotoViewer } from "@/components/photo-viewer.tsx";
import { PagePlaceholder } from "@/components/placeholders.tsx";

const SECTION = "mb-2 text-caption font-medium text-accent-text/80";

/** One day of the trip as a page of its own: its plans, its photos, and the day either side. */
export function DayPage({
  tripId,
  tripName,
  dayId,
  participants,
  myParticipantId,
  startDate,
  version,
  onChange,
}: {
  tripId: string;
  tripName: string;
  dayId: string;
  participants: Participant[];
  myParticipantId: string;
  startDate: string | null;
  version: number;
  onChange: () => void;
}) {
  const { data, error, setError, reload } = useItinerary(tripId, version);
  const [viewing, setViewing] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [choosing, setChoosing] = useState(false);
  const [confirming, setConfirming] = useState<Confirmation | null>(null);

  const index = data?.days.findIndex((d) => d.id === dayId) ?? -1;
  const day = data?.days[index];

  useCrumbs([
    { label: "Trips", href: "/" },
    { label: tripName, href: tripPath(tripId) },
    { label: "Days", href: tripPath(tripId) },
    { label: day === undefined ? "Day" : dayLabel(day) },
  ]);

  const act = async (fn: () => Promise<unknown>) => {
    setError(null);
    try {
      await fn();
      reload();
      onChange();
      return true;
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : String(e));
      return false;
    }
  };

  if (data === null) return error === null ? <PagePlaceholder /> : <p className="text-danger">{error}</p>;

  if (day === undefined) {
    return (
      <div className="max-w-prose">
        <h1 className="text-h1 text-ink">This day is not on the trip any more</h1>
        <p className="mt-2 text-ink-secondary">It may have been deleted by someone else on the trip.</p>
        <Button variant="secondary" className="mt-5" asChild>
          <Link href={tripPath(tripId)}>
            <ChevronLeft />
            All days
          </Link>
        </Button>
      </div>
    );
  }

  const { days, locations, bookings, photos } = data;
  const before = days[index - 1];
  const after = days[index + 1];
  const dayPhotos = photos.filter((p) => p.dayId === day.id);
  const area = day.locations[0];

  return (
    <article className="group/day mx-auto w-full max-w-[52rem] @7xl:max-w-[58rem] animate-rise-in">
      <nav aria-label="Days" className="mb-8 flex items-center justify-between gap-2 text-sm">
        {before === undefined ? (
          <span />
        ) : (
          <Button variant="ghost" size="sm" asChild className="text-ink-secondary">
            <Link href={tripPath(tripId, "days", before.id)}>
              <ChevronLeft />
              {dayLabel(before)}
            </Link>
          </Button>
        )}
        {after !== undefined && (
          <Button variant="ghost" size="sm" asChild className="text-ink-secondary">
            <Link href={tripPath(tripId, "days", after.id)}>
              {dayLabel(after)}
              <ChevronRight />
            </Link>
          </Button>
        )}
      </nav>

      <header className="flex items-start gap-4">
        <span
          className={cn(
            "numeric grid size-12 shrink-0 animate-pop place-items-center rounded-full text-lg font-semibold",
            area === undefined && "bg-surface text-ink-secondary shadow-[inset_0_0_0_1px_var(--hairline-strong)]",
            day.date === today() && "outline-2 outline-offset-2 outline-accent",
          )}
          style={area === undefined ? undefined : tint(area.name)}
        >
          {day.dayNumber}
        </span>
        <div className="min-w-0 flex-1">
          <h1 className="numeric text-title text-balance text-accent-text">{dayLabel(day)}</h1>
          <p className="numeric mt-1 flex flex-wrap items-center gap-2 text-sm text-ink-secondary">
            Day {day.dayNumber} of {days.length}
            {day.date === today() && <Badge color="blue">today</Badge>}
            <span aria-hidden className="text-ink-tertiary">
              ·
            </span>
            <DayDate day={day} days={days} startDate={startDate} onPick={(date) => act(() => api.patchDay(tripId, day.id, { date }))} className="px-1 text-ink-secondary">
              {day.date === null ? "Give it a date" : "Change the date"}
            </DayDate>
          </p>
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" aria-label="Day options">
              <MoreHorizontal />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem
              danger
              onSelect={() =>
                setConfirming({
                  title: `Delete ${dayLabel(day)}?`,
                  description: day.entries.length === 0 ? "The days after it move up one." : `Its ${day.entries.length === 1 ? "plan goes" : `${day.entries.length} plans go`} with it, and the days after it move up one.`,
                  label: "Delete day",
                  run: () => act(() => api.removeDay(tripId, day.id)).then((ok) => ok && navigate(tripPath(tripId), { replace: true })),
                })
              }
            >
              <Trash2 />
              Delete day
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </header>

      <DayFacts tripId={tripId} day={day} locations={locations} bookings={bookings} act={act} className="mt-5 -ml-1" />

      <section className="mt-9">
        <h2 className={SECTION}>Plans</h2>
        {day.entries.length > 0 && (
          <ul className="grid gap-0.5">
            {day.entries.map((entry) => (
              <EntryRow
                key={entry.id}
                entry={entry}
                photoCount={photos.filter((p) => p.entryId === entry.id).length}
                participantCount={participants.length}
                onDone={() => act(() => api.setEntryStatus(tripId, entry.id, "done"))}
                onSkip={() => act(() => api.setEntryStatus(tripId, entry.id, "skipped"))}
                onDelete={() => act(() => api.removeEntry(tripId, entry.id))}
              />
            ))}
          </ul>
        )}
        <AddEntry className="mt-2" onAdd={(entry) => act(() => api.addEntry(tripId, day.id, entry))} />
      </section>

      <section className="mt-9 -ml-12 max-md:-ml-10">
        <h2 className={`${SECTION} pl-12 max-md:pl-10`}>Notes</h2>
        {/* Keyed by day: moving to the next day starts its own document. */}
        <DocumentEditor key={day.id} owner={{ tripId, kind: "days", id: day.id }} />
      </section>

      <section className="mt-9">
        <h2 className={SECTION}>Photos</h2>
        <PhotoStrip tripId={tripId} size="lg" photos={dayPhotos} onOpen={(photo) => setViewing(photo.id)}>
          <button
            type="button"
            onClick={() => setAdding(true)}
            aria-label="Add photos"
            // Next to photos it is a square slot of their height; alone, a plain button.
            className={cn(
              "flex items-center justify-center gap-1.5 rounded-control text-sm text-ink-tertiary transition-colors hover:bg-tint-hover hover:text-ink",
              dayPhotos.length === 0 ? "h-9 px-3 shadow-[inset_0_0_0_1px_var(--hairline)]" : `${STRIP_SIZES.lg} aspect-square flex-col border border-dashed border-hairline-strong`,
            )}
          >
            <ImagePlus className="size-5" />
            {dayPhotos.length === 0 ? "Add photos" : "Add"}
          </button>
        </PhotoStrip>
      </section>

      <section className="mt-9">
        <h2 className={SECTION}>Spent</h2>
        <Costs tripId={tripId} participants={participants} myParticipantId={myParticipantId} against={{ label: dayLabel(day), dayId: day.id }} version={version} onChange={onChange} />
      </section>

      {error !== null && <p className="mt-6 text-sm text-danger">{error}</p>}

      <PhotoUploader
        key={day.id}
        tripId={tripId}
        day={{ id: day.id, label: dayLabel(day) }}
        open={adding}
        onOpenChange={setAdding}
        onAdded={reload}
        onChooseExisting={() => {
          setAdding(false);
          setChoosing(true);
        }}
      />
      <ChooseTripPhotos
        tripId={tripId}
        day={{ id: day.id, label: dayLabel(day) }}
        days={days}
        open={choosing}
        onOpenChange={setChoosing}
        onAdded={() => {
          reload();
          onChange();
        }}
      />

      <PhotoViewer
        tripId={tripId}
        photos={dayPhotos}
        days={days}
        openId={viewing}
        onOpenChange={setViewing}
        onChange={() => {
          reload();
          onChange();
        }}
      />

      <ConfirmDialog request={confirming} onClose={() => setConfirming(null)} />
    </article>
  );
}

import { useEffect, useRef, useState } from "react";
import { ArrowUpRight, CalendarDays, ImagePlus, MapPin, Plus, Sparkles, Trash2 } from "lucide-react";
import { FirstDayDialog } from "./FirstDayDialog.tsx";
import { api, type Participant } from "./api.ts";
import { Link, tripPath } from "./routing.ts";
import { cn } from "@kujoforall/paper-ui/lib/utils";
import { useItinerary } from "@/hooks/use-itinerary.ts";
import { Badge, Button, Callout, DatePicker, EmptyState, Input, ProgressBar, Tooltip, useToast } from "@kujoforall/paper-ui";
import { useConfirmed } from "@/components/confirm-dialog.tsx";
import { AddEntry, DayDate, DayFacts, EntryRow, dayLabel, tint, today } from "@/components/day-parts.tsx";
import { PhotoStrip } from "@/components/photo-strip.tsx";
import { PhotoViewer } from "@/components/photo-viewer.tsx";
import { ChooseTripPhotos } from "@/components/choose-trip-photos.tsx";
import { PhotoUploader } from "@/components/photo-uploader.tsx";
import { Panel, PanelBody, PanelHeader } from "@/components/section.tsx";
import { ListPlaceholder, LoadFailed } from "@/components/placeholders.tsx";

/** The whole trip, day by day: the overview each day's own page opens from. */
export function Itinerary({
  tripId,
  participants,
  startDate,
  endDate,
  guide,
  version,
  onChange,
}: {
  tripId: string;
  participants: Participant[];
  startDate: string | null;
  endDate: string | null;
  /** Open the first-day walkthrough unasked: this trip was made a moment ago. */
  guide: boolean;
  version: number;
  onChange: () => void;
}) {
  const { data, error, setError, reload } = useItinerary(tripId, version);
  /** The photo open in the viewer, and the day whose photos it steps through. */
  const [viewing, setViewing] = useState<{ photoId: string; dayId: string } | null>(null);
  /**
   * The day photos are being added to. Kept after the dialog is hidden, because
   * the queue lives in the dialog and a batch still sending must not be dropped.
   */
  const [addingTo, setAddingTo] = useState<{ id: string; label: string } | null>(null);
  const [addingOpen, setAddingOpen] = useState(false);
  const [choosing, setChoosing] = useState(false);
  const [newArea, setNewArea] = useState("");
  const [newDayDate, setNewDayDate] = useState("");
  const [firstDay, setFirstDay] = useState(false);
  const ask = useConfirmed();

  // Once, when a just-made trip turns out to be empty, which it always is.
  const guided = useRef(false);
  useEffect(() => {
    if (!guide || guided.current || data === null) return;
    guided.current = true;
    if (data.days.length === 0) setFirstDay(true);
  }, [guide, data]);

  const toast = useToast();
  // An action that fails says so beside you, in the kit's toast, not at the foot of the page.
  const act = async (fn: () => Promise<unknown>) => {
    try {
      await fn();
      reload();
      onChange();
      return true;
    } catch (e: unknown) {
      toast({ tone: "error", message: e instanceof Error ? e.message : String(e) });
      return false;
    }
  };

  if (data === null) return error === null ? <ListPlaceholder rows={4} /> : <LoadFailed what="The days" error={error} retry={() => { setError(null); reload(); }} />;
  const { days, locations, bookings, photos } = data;

  const now = today();
  const done = days.reduce((n, d) => n + d.entries.filter((e) => e.status === "done").length, 0);
  const planned = days.reduce((n, d) => n + d.entries.filter((e) => e.status === "planned" || e.status === "done").length, 0);

  return (
    <div className="grid animate-rise-in gap-7">
      <Panel>
        <PanelHeader title="Where" description="Rough areas, not addresses. Day counts come from the itinerary, so nothing here commits you to anything." />
        <PanelBody className="flex flex-wrap items-center gap-2">
          {locations.map((area) => (
            <span key={area.id} className="group inline-flex h-7 animate-pop items-center gap-1.5 rounded-control px-2.5 text-sm font-medium" style={tint(area.name)}>
              <MapPin className="size-3.5 shrink-0" />
              <span>{area.name}</span>
              <span className="tabular-nums text-caption font-normal opacity-75">
                {area.dayCount} {area.dayCount === 1 ? "day" : "days"}
              </span>
              {area.dayCount === 0 && (
                <Button
                  variant="ghost"
                  size="icon"
                  // Pulled into the chip's own padding, so a chip with nothing to remove is even on both sides.
                  className="-mr-1.5 size-5 opacity-0 group-hover:opacity-100 max-md:opacity-100"
                  aria-label={`Remove ${area.name}`}
                  onClick={() => act(() => api.removeLocation(tripId, area.id))}
                >
                  <Trash2 className="size-3" />
                </Button>
              )}
            </span>
          ))}

          <form
            className="flex items-center gap-1.5"
            onSubmit={(e) => {
              e.preventDefault();
              const name = newArea;
              setNewArea("");
              void act(() => api.addLocation(tripId, name)).then((ok) => !ok && setNewArea(name));
            }}
          >
            <Input value={newArea} onChange={(e) => setNewArea(e.target.value)} placeholder={locations.length === 0 ? "Seoul" : "Add an area"} size="sm" className="w-32" />
            <Button type="submit" size="icon" variant="ghost" aria-label="Add area" disabled={newArea.trim() === ""}>
              <Plus />
            </Button>
          </form>
        </PanelBody>
      </Panel>

      <section>
        <header className="mb-4 flex flex-wrap items-baseline justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <h2 className="text-lead font-medium text-ink">Day by day</h2>
            {planned > 0 && (
              // How much of the plan has happened, once any of it has been planned.
              <span className="flex items-center gap-2 text-caption text-ink-secondary">
                <ProgressBar value={done} max={planned} label="Plans done" className="w-20" />
                <span className="tabular-nums">
                  {done} of {planned} done
                </span>
              </span>
            )}
          </div>
          {days.length > 0 && (
            <div className="flex items-center gap-2 text-sm">
              <span className="text-ink-secondary">Trip moved?</span>
              <div role="group" aria-label="Move every day" className="flex">
                {[
                  { label: "−1w", by: -7, said: "A week earlier" },
                  { label: "−1d", by: -1, said: "A day earlier" },
                  { label: "+1d", by: 1, said: "A day later" },
                  { label: "+1w", by: 7, said: "A week later" },
                ].map((shift) => (
                  <Button key={shift.label} variant="ghost" size="sm" aria-label={shift.said} onClick={() => act(() => api.shiftDays(tripId, shift.by))} className="px-2 tabular-nums text-ink-secondary">
                    {shift.label}
                  </Button>
                ))}
              </div>
            </div>
          )}
        </header>

        {days.length === 0 ? (
          <Panel>
            <EmptyState
              icon={CalendarDays}
              title="No days yet"
              description="Days are the backbone of a trip. Add one for each day you will be away — a date is optional, so an unscheduled trip still gets an itinerary."
              action={
                <div className="flex flex-wrap gap-2">
                  <Button variant="primary" onClick={() => setFirstDay(true)}>
                    <Sparkles />
                    Plan day one
                  </Button>
                  <Button variant="ghost" onClick={() => act(() => api.addDay(tripId, { date: null }))}>
                    Just add an empty day
                  </Button>
                </div>
              }
            />
          </Panel>
        ) : (
          <ol className="grid">
            {days.map((day, index) => {
              const last = index === days.length - 1;
              const dayPhotos = photos.filter((p) => p.dayId === day.id);
              const page = tripPath(tripId, "days", day.id);

              return (
                <li key={day.id} className="group/day relative grid animate-rise-in grid-cols-[2rem_1fr] gap-x-4 pb-7 max-sm:gap-x-2.5">
                  {/* The spine: a continuous rule that stops at the last day. */}
                  {!last && <span className="absolute top-8 bottom-0 left-4 -ml-px w-px bg-hairline" aria-hidden />}

                  {/* The day's number, in the colour of where it is spent. Today is ringed. */}
                  <span
                    className={cn(
                      "tabular-nums z-10 grid size-8 place-items-center self-start rounded-full text-sm font-medium",
                      day.locations.length === 0 && "bg-surface text-ink-secondary inset-shadow-field",
                      day.date === now && "outline-2 outline-offset-2 outline-accent",
                    )}
                    style={day.locations[0] === undefined ? undefined : tint(day.locations[0].name)}
                  >
                    {day.dayNumber}
                  </span>

                  <div className="min-w-0">
                    {/* The day's line is the circle's height and centred on it, so the date reads level with its number. */}
                    <div className="flex min-h-8 flex-wrap items-center justify-between gap-x-3">
                      <h3 className="tabular-nums flex items-center gap-2 font-medium text-ink">
                        <Link href={page} className="-mx-1 rounded-control px-1 underline-offset-[3px] transition-colors hover:bg-tint-hover hover:underline hover:decoration-hairline-strong">
                          {dayLabel(day)}
                        </Link>
                        {day.date === now && <Badge color="blue">today</Badge>}
                        {day.date !== null && ((startDate !== null && day.date < startDate) || (endDate !== null && day.date > endDate)) && <Badge color="orange">outside the trip's dates</Badge>}
                      </h3>
                      <div className="flex items-center opacity-0 transition-opacity group-hover/day:opacity-100 has-[:focus-visible]:opacity-100 max-md:opacity-100 [@media(hover:none)]:opacity-100">
                        <DayDate day={day} days={days} startDate={startDate} onPick={(date) => act(() => api.patchDay(tripId, day.id, { date }))} className="flex size-8 items-center justify-center text-ink-secondary">
                          <CalendarDays className="size-4" />
                        </DayDate>
                        <Tooltip content="Insert a day before this one">
                          <Button variant="ghost" size="icon" aria-label="Insert a day before this one" onClick={() => act(() => api.addDay(tripId, { atDayNumber: day.dayNumber }))}>
                          <Plus />
                        </Button>
                        </Tooltip>
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={`Delete day ${day.dayNumber}`}
                          onClick={() => {
                            const remove = () => act(() => api.removeDay(tripId, day.id));
                            // An empty day is one click to put back; its plans are not.
                            if (day.entries.length === 0) return void remove();
                            void ask({
                              title: `Delete ${dayLabel(day)}?`,
                              description: `Its ${day.entries.length === 1 ? "plan goes" : `${day.entries.length} plans go`} with it.`,
                              label: "Delete day",
                              run: remove,
                            });
                          }}
                        >
                          <Trash2 />
                        </Button>
                        <Button variant="ghost" size="sm" asChild className="ml-1 text-ink-secondary">
                          <Link href={page}>
                            Open
                            <ArrowUpRight />
                          </Link>
                        </Button>
                      </div>
                    </div>

                    <DayFacts tripId={tripId} day={day} locations={locations} bookings={bookings} act={act} className="mt-1.5" />

                    <ul className="mt-3 grid gap-0.5">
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

                    <AddEntry className="mt-2" onAdd={(entry) => act(() => api.addEntry(tripId, day.id, entry))} />

                    {/* The day's photos, with the way to add more at the end of the row. A day
                        with none shows only the button, and only when the day is hovered. */}
                    <PhotoStrip tripId={tripId} size="square" photos={dayPhotos} onOpen={(photo) => setViewing({ photoId: photo.id, dayId: day.id })} className="mt-3">
                      <button
                        type="button"
                        aria-label={`Add photos to ${dayLabel(day)}`}
                        onClick={() => {
                          setAddingTo({ id: day.id, label: dayLabel(day) });
                          setAddingOpen(true);
                        }}
                        className={cn(
                          "flex items-center justify-center gap-1.5 rounded-control text-sm text-ink-tertiary transition-[color,background-color,opacity] hover:bg-tint-hover hover:text-ink disabled:pointer-events-none",
                          dayPhotos.length === 0
                            ? "h-7 px-2 opacity-0 group-hover/day:opacity-100 focus-visible:opacity-100 max-md:opacity-100"
                            : "size-24 flex-col gap-1 border border-dashed border-hairline-strong text-caption",
                        )}
                      >
                        <ImagePlus className={dayPhotos.length === 0 ? "size-4" : "size-5"} />
                        {dayPhotos.length === 0 ? "Add photos" : "Add"}
                      </button>
                    </PhotoStrip>
                  </div>
                </li>
              );
            })}
          </ol>
        )}

        {days.length > 0 && (
          <form
            className="ml-12 flex flex-wrap items-center gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              const date = newDayDate;
              setNewDayDate("");
              void act(() => api.addDay(tripId, { date: date === "" ? null : date })).then((ok) => !ok && setNewDayDate(date));
            }}
          >
            <DatePicker
              value={newDayDate === "" ? null : newDayDate}
              onChange={(next) => setNewDayDate(next ?? "")}
              // Opens where the trip has got to, not on today's month.
              openTo={days.findLast((d) => d.date !== null)?.date ?? startDate}
              placeholder="No date"
              aria-label="Date for the new day"
              className="w-48"
            />
            <Button variant="secondary" type="submit" size="sm">
              <Plus />
              Add day
            </Button>
          </form>
        )}
      </section>

      {error !== null && (
        <Callout tone="danger" role="alert">
          {error}
        </Callout>
      )}

      {/* One per day, so a batch for one day cannot be finished under another's name. */}
      {addingTo !== null && (
        <PhotoUploader
          key={addingTo.id}
          tripId={tripId}
          day={addingTo}
          open={addingOpen}
          onOpenChange={setAddingOpen}
          onAdded={reload}
          onChooseExisting={() => {
            setAddingOpen(false);
            setChoosing(true);
          }}
        />
      )}
      {addingTo !== null && (
        <ChooseTripPhotos
          tripId={tripId}
          day={addingTo}
          days={days}
          open={choosing}
          onOpenChange={setChoosing}
          onAdded={() => {
            reload();
            onChange();
          }}
        />
      )}

      <PhotoViewer
        tripId={tripId}
        photos={viewing === null ? [] : photos.filter((p) => p.dayId === viewing.dayId)}
        days={days}
        openId={viewing?.photoId ?? null}
        onOpenChange={(id) => setViewing(id === null || viewing === null ? null : { ...viewing, photoId: id })}
        onChange={() => {
          reload();
          onChange();
        }}
      />

      <FirstDayDialog
        tripId={tripId}
        startDate={startDate}
        locations={locations}
        open={firstDay}
        onOpenChange={setFirstDay}
        onDone={() => {
          reload();
          onChange();
        }}
      />
    </div>
  );
}

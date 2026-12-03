import { useEffect, useRef, useState } from "react";
import {
  BedDouble,
  Ban,
  CalendarDays,
  Camera,
  Check,
  ImagePlus,
  CornerDownRight,
  MapPin,
  MoreHorizontal,
  Plane,
  Plus,
  Sparkles,
  Trash2,
} from "lucide-react";
import { FirstDayDialog } from "./FirstDayDialog.tsx";
import {
  api,
  type Booking,
  type Day,
  type Entry,
  type EntryKind,
  type ItineraryLocation,
  type Photo,
  type Participant,
} from "./api.ts";
import { cn } from "@/lib/utils.ts";
import { Badge, tagColorFor } from "@/ui/badge.tsx";
import { ConfirmDialog, type Confirmation } from "@/components/confirm-dialog.tsx";
import { IconTile } from "@/components/icon-tile.tsx";
import { ENTRY_KINDS, KindPicker } from "@/components/kind-picker.tsx";
import { PhotoStrip } from "@/components/photo-strip.tsx";
import { PhotoViewer } from "@/components/photo-viewer.tsx";
import { UploadStatus } from "@/components/upload-status.tsx";
import { usePhotoUpload } from "@/lib/photo-upload.ts";
import { Button } from "@/ui/button.tsx";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/ui/dropdown-menu.tsx";
import { Calendar, focusCalendarDay } from "@/ui/calendar.tsx";
import { DatePicker } from "@/ui/date-picker.tsx";
import { Input } from "@/ui/input.tsx";
import { Popover, PopoverContent, PopoverTrigger } from "@/ui/popover.tsx";
import { TimePicker } from "@/ui/time-picker.tsx";
import { fromISODate, toISODate } from "@/lib/dates.ts";
import { Empty, Panel, PanelBody, PanelHeader } from "@/components/section.tsx";
import { ListPlaceholder } from "@/components/placeholders.tsx";

const tint = (name: string) => {
  const color = tagColorFor(name);
  return { backgroundColor: `var(--tag-${color}-bg)`, color: `var(--tag-${color}-ink)` };
};

/** Today, as the same `YYYY-MM-DD` a day's date is stored in. */
const today = (): string => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
};

const weekday = (iso: string): string =>
  new Date(`${iso}T00:00:00`).toLocaleDateString("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
  });

type Draft = { title: string; kind: EntryKind; startsAt: string };
const emptyDraft: Draft = { title: "", kind: "activity", startsAt: "" };

/** Radix forbids an empty-string option value, so absence needs a name. */
const NOWHERE = "__nowhere__";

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
  const [days, setDays] = useState<Day[] | null>(null);
  const [locations, setLocations] = useState<ItineraryLocation[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [photos, setPhotos] = useState<Photo[]>([]);
  /** The photo open in the viewer, and the day whose photos it steps through. */
  const [viewing, setViewing] = useState<{ photoId: string; dayId: string } | null>(null);
  /** The day the file chooser was opened from. */
  const addingTo = useRef<string | null>(null);
  const picker = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [newArea, setNewArea] = useState("");
  const [newDayDate, setNewDayDate] = useState("");
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [firstDay, setFirstDay] = useState(false);
  /** The day whose date calendar is open. */
  const [dating, setDating] = useState<string | null>(null);
  const [confirming, setConfirming] = useState<Confirmation | null>(null);

  // Once, when a just-made trip turns out to be empty, which it always is.
  const guided = useRef(false);
  useEffect(() => {
    if (!guide || guided.current || days === null) return;
    guided.current = true;
    if (days.length === 0) setFirstDay(true);
  }, [guide, days]);

  const load = () => {
    Promise.all([api.days(tripId), api.locations(tripId), api.bookings(tripId), api.photos(tripId)])
      .then(([d, l, b, p]) => {
        setDays(d);
        setLocations(l);
        setBookings(b);
        setPhotos(p);
      })
      .catch((e: unknown) => setError(e instanceof Error ? e.message : String(e)));
  };

  useEffect(load, [tripId, version]);

  const act = async (fn: () => Promise<unknown>) => {
    setError(null);
    try {
      await fn();
      load();
      onChange();
      return true;
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : String(e));
      return false;
    }
  };

  /**
   * For the add fields: empties the field before the request rather than
   * after, so the next thing typed while it is in flight is not glued to it,
   * and puts the text back if the request fails.
   */
  const submit = (clear: () => void, restore: () => void, fn: () => Promise<unknown>) => {
    clear();
    void act(fn).then((ok) => !ok && restore());
  };

  const upload = usePhotoUpload(tripId, load);

  const draftFor = (dayId: string) => drafts[dayId] ?? emptyDraft;
  const lodgings = bookings.filter((b) => b.kind === "lodging");
  const travel = bookings.filter((b) => b.kind !== "lodging");

  if (days === null) return <ListPlaceholder rows={4} />;

  const now = today();
  const done = days.reduce((n, d) => n + d.entries.filter((e) => e.status === "done").length, 0);
  const planned = days.reduce((n, d) => n + d.entries.filter((e) => e.status === "planned" || e.status === "done").length, 0);

  return (
    <div className="grid animate-rise-in gap-7">
      <Panel>
        <PanelHeader
          title="Where"
          description="Rough areas, not addresses. Day counts come from the itinerary, so nothing here commits you to anything."
        />
        <PanelBody className="flex flex-wrap items-center gap-2">
          {locations.map((area) => (
            <span
              key={area.id}
              className="group inline-flex h-7 animate-pop items-center gap-1.5 rounded-control px-2.5 text-sm font-medium"
              style={tint(area.name)}
            >
              <MapPin className="size-3.5 shrink-0" />
              <span>{area.name}</span>
              <span className="numeric text-caption font-normal opacity-75">
                {area.dayCount} {area.dayCount === 1 ? "day" : "days"}
              </span>
              {area.dayCount === 0 && (
                <Button
                  variant="ghost"
                  size="icon"
                  // Pulled into the chip's own padding, so a chip with nothing to remove is even on both sides.
                  className="-mr-1.5 size-5 opacity-0 max-md:opacity-100 group-hover:opacity-100"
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
              submit(() => setNewArea(""), () => setNewArea(name), () => api.addLocation(tripId, name));
            }}
          >
            <Input
              value={newArea}
              onChange={(e) => setNewArea(e.target.value)}
              placeholder={locations.length === 0 ? "Seoul" : "Add an area"}
              className="h-7 w-32 py-0.5 text-sm"
            />
            <Button type="submit" size="icon" variant="ghost" aria-label="Add area" disabled={newArea.trim() === ""}>
              <Plus />
            </Button>
          </form>
        </PanelBody>
      </Panel>

      <section>
        <header className="mb-4 flex flex-wrap items-baseline justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <h2 className="text-lg font-medium text-ink">Day by day</h2>
            {planned > 0 && (
              // How much of the plan has happened, once any of it has been planned.
              <span className="flex items-center gap-2 text-caption text-ink-secondary">
                <span className="h-1.5 w-20 overflow-hidden rounded-full bg-tint-active">
                  <span className="block h-full rounded-full bg-accent transition-[width] duration-500 ease-out-notion" style={{ width: `${(done / planned) * 100}%` }} />
                </span>
                <span className="numeric">
                  {done} of {planned} done
                </span>
              </span>
            )}
          </div>
          {days.length > 0 && (
            <div className="flex items-center gap-2 text-sm">
              <span className="text-ink-secondary">Trip moved?</span>
              <div className="flex overflow-hidden rounded-control border border-hairline">
                {[
                  { label: "−1w", by: -7 },
                  { label: "−1d", by: -1 },
                  { label: "+1d", by: 1 },
                  { label: "+1w", by: 7 },
                ].map((shift) => (
                  <button
                    key={shift.label}
                    type="button"
                    onClick={() => act(() => api.shiftDays(tripId, shift.by))}
                    className="numeric border-r border-hairline px-2 py-1 text-caption text-ink-secondary transition-colors last:border-r-0 hover:bg-tint-hover hover:text-ink"
                  >
                    {shift.label}
                  </button>
                ))}
              </div>
            </div>
          )}
        </header>

        {days.length === 0 ? (
          <Panel>
            <Empty
              icon={CalendarDays}
              color="orange"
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
            >
              Days are the backbone of a trip. Add one for each day you will be away — a date is
              optional, so an unscheduled trip still gets an itinerary.
            </Empty>
          </Panel>
        ) : (
          <ol className="grid">
            {days.map((day, index) => {
              const draft = draftFor(day.id);
              const last = index === days.length - 1;

              return (
                <li key={day.id} className="group/day relative grid animate-rise-in grid-cols-[2rem_1fr] gap-x-4 pb-7">
                  {/* The spine: a continuous rule that stops at the last day. */}
                  {!last && (
                    <span className="absolute top-8 bottom-0 left-4 -ml-px w-px bg-border" aria-hidden />
                  )}

                  {/* The day's number, in the colour of where it is spent. Today is ringed. */}
                  <span
                    className={cn(
                      "numeric z-10 grid size-8 place-items-center self-start rounded-full text-sm font-medium",
                      day.locations.length === 0 && "bg-surface text-ink-secondary shadow-[inset_0_0_0_1px_var(--hairline-strong)]",
                      day.date === now && "outline-2 outline-offset-2 outline-accent",
                    )}
                    style={day.locations[0] === undefined ? undefined : tint(day.locations[0].name)}
                  >
                    {day.dayNumber}
                  </span>

                  <div className="min-w-0 pt-1">
                    <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                      <h3 className="numeric flex items-center gap-2 font-medium text-ink">
                        <Popover open={dating === day.id} onOpenChange={(open) => setDating(open ? day.id : null)}>
                          <PopoverTrigger asChild>
                            <button
                              type="button"
                              title="Change the date"
                              className="-mx-1 rounded-control px-1 transition-colors hover:bg-tint-hover data-[state=open]:bg-tint-hover"
                            >
                              {day.date === null ? `Day ${day.dayNumber}` : weekday(day.date)}
                            </button>
                          </PopoverTrigger>
                          <PopoverContent className="w-auto" onOpenAutoFocus={focusCalendarDay}>
                            <Calendar
                              mode="single"
                              required
                              selected={fromISODate(day.date)}
                              defaultMonth={fromISODate(day.date) ?? fromISODate(days.findLast((d) => d.date !== null)?.date) ?? fromISODate(startDate)}
                              // A date another day already has cannot be taken.
                              disabled={days.flatMap((d) => (d.id === day.id ? [] : (fromISODate(d.date) ?? [])))}
                              onSelect={(picked: Date) => {
                                setDating(null);
                                const next = toISODate(picked);
                                if (next !== day.date) void act(() => api.patchDay(tripId, day.id, { date: next }));
                              }}
                            />
                            {day.date !== null && (
                              <div className="flex justify-end border-t border-hairline p-1.5">
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => {
                                    setDating(null);
                                    void act(() => api.patchDay(tripId, day.id, { date: null }));
                                  }}
                                >
                                  Remove the date
                                </Button>
                              </div>
                            )}
                          </PopoverContent>
                        </Popover>
                        {day.date === now && <Badge color="blue">today</Badge>}
                        {day.date !== null && ((startDate !== null && day.date < startDate) || (endDate !== null && day.date > endDate)) && (
                          <Badge color="orange">outside the trip's dates</Badge>
                        )}
                      </h3>
                      <div className="flex items-center gap-1">
                        <div className="flex opacity-0 max-md:opacity-100 transition-opacity group-hover/day:opacity-100 focus-within:opacity-100">
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label="Insert a day before this one"
                            title="Insert a day before this one"
                            onClick={() => act(() => api.addDay(tripId, { atDayNumber: day.dayNumber }))}
                          >
                            <Plus />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label={`Delete day ${day.dayNumber}`}
                            onClick={() => {
                              const remove = () => act(() => api.removeDay(tripId, day.id));
                              // An empty day is one click to put back; its plans are not.
                              if (day.entries.length === 0) return void remove();
                              setConfirming({
                                title: `Delete ${day.date === null ? `day ${day.dayNumber}` : weekday(day.date)}?`,
                                description: `Its ${day.entries.length === 1 ? "plan goes" : `${day.entries.length} plans go`} with it.`,
                                label: "Delete day",
                                run: remove,
                              });
                            }}
                          >
                            <Trash2 />
                          </Button>
                        </div>
                      </div>
                    </div>

                    {/*
                      Both of these used to be form controls repeated on every
                      day — a select and a checkbox per trip-wide booking —
                      which read as a form rather than an itinerary. They are
                      now the answer in plain text, with the control behind it.
                    */}
                    <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
                      {locations.length > 0 && (
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <button type="button" className="flex items-center gap-1.5 rounded-control px-1 py-0.5 text-ink-secondary transition-colors hover:bg-tint-hover hover:text-ink">
                              <MapPin className="size-3.5 shrink-0 text-tag-green-ink" />
                              {day.locations.length === 0 ? (
                                <span className="text-ink-tertiary">Add where you are</span>
                              ) : (
                                <span className="flex flex-wrap gap-1">
                                  {day.locations.map((l) => (
                                    <span key={l.id} className="animate-pop rounded-[0.1875rem] px-1.5 text-caption font-medium" style={tint(l.name)}>
                                      {l.name}
                                    </span>
                                  ))}
                                </span>
                              )}
                            </button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="start">
                            <DropdownMenuLabel>Where you are today</DropdownMenuLabel>
                            {locations.map((l) => {
                              const on = day.locations.some((d) => d.id === l.id);
                              const ids = day.locations.map((d) => d.id);
                              return (
                                <DropdownMenuCheckboxItem
                                  key={l.id}
                                  checked={on}
                                  onCheckedChange={() => act(() => api.patchDay(tripId, day.id, { locationIds: on ? ids.filter((id) => id !== l.id) : [...ids, l.id] }))}
                                >
                                  {l.name}
                                </DropdownMenuCheckboxItem>
                              );
                            })}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      )}

                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <button
                            type="button"
                            className="flex items-center gap-1.5 rounded-control px-1 py-0.5 text-ink-secondary transition-colors hover:bg-tint-hover hover:text-ink"
                          >
                            <BedDouble className="size-3.5 shrink-0 text-tag-purple-ink" />
                            {day.lodging === null ? (
                              <span className="text-ink-tertiary">Add where you sleep</span>
                            ) : (
                              <span className="text-ink">
                                {day.lodging.title}
                                {day.lodging.status !== "booked" && ` (${day.lodging.status})`}
                              </span>
                            )}
                          </button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="start">
                          <DropdownMenuLabel>Where you sleep tonight</DropdownMenuLabel>
                          <DropdownMenuRadioGroup
                            value={day.lodging?.id ?? NOWHERE}
                            onValueChange={(value) =>
                              act(() => api.setDayLodging(tripId, day.id, value === NOWHERE ? null : value))
                            }
                          >
                            <DropdownMenuRadioItem value={NOWHERE}>Nowhere booked</DropdownMenuRadioItem>
                            {lodgings.map((b) => (
                              <DropdownMenuRadioItem key={b.id} value={b.id}>
                                {b.title}
                                {b.status !== "booked" && ` (${b.status})`}
                              </DropdownMenuRadioItem>
                            ))}
                          </DropdownMenuRadioGroup>
                        </DropdownMenuContent>
                      </DropdownMenu>

                      {travel.length > 0 && (
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <button
                              type="button"
                              className={cn(
                                "flex items-center gap-1.5 rounded-control px-1 py-0.5 text-ink-secondary transition-opacity transition-colors hover:bg-tint-hover hover:text-ink",
                                // Absent entirely on a day with no travel —
                                // which is most of them — rather than leaving a
                                // stray icon behind. Still reachable by keyboard.
                                day.bookings.length === 0 &&
                                  "opacity-0 max-md:opacity-100 group-hover/day:opacity-100 focus-visible:opacity-100",
                              )}
                            >
                              <Plane className="size-3.5 shrink-0 text-tag-blue-ink" />
                              {day.bookings.length === 0 ? (
                                <span className="text-ink-tertiary">Add travel</span>
                              ) : (
                                <span className="text-ink">
                                  {day.bookings.map((b) => b.title).join(", ")}
                                </span>
                              )}
                            </button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="start">
                            <DropdownMenuLabel>Travel used today</DropdownMenuLabel>
                            {travel.map((b) => {
                              const on = day.bookings.some((d) => d.id === b.id);
                              return (
                                <DropdownMenuCheckboxItem
                                  key={b.id}
                                  checked={on}
                                  onCheckedChange={() =>
                                    act(() =>
                                      api.setDayBookings(
                                        tripId,
                                        day.id,
                                        on
                                          ? day.bookings.filter((d) => d.id !== b.id).map((d) => d.id)
                                          : [...day.bookings.map((d) => d.id), b.id],
                                      ),
                                    )
                                  }
                                >
                                  {b.title}
                                </DropdownMenuCheckboxItem>
                              );
                            })}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      )}
                    </div>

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

                    <form
                      className="mt-2 flex flex-wrap items-center gap-1.5"
                      onSubmit={(e) => {
                        e.preventDefault();
                        submit(
                          () => setDrafts((prev) => ({ ...prev, [day.id]: { ...emptyDraft, kind: draft.kind } })),
                          () => setDrafts((prev) => ({ ...prev, [day.id]: draft })),
                          () =>
                            api.addEntry(tripId, day.id, {
                              kind: draft.kind,
                              title: draft.title,
                              startsAt: draft.startsAt === "" ? null : draft.startsAt,
                            }),
                        );
                      }}
                    >
                      <KindPicker value={draft.kind} onChange={(kind) => setDrafts((prev) => ({ ...prev, [day.id]: { ...draft, kind } }))} />
                      <TimePicker
                        value={draft.startsAt === "" ? null : draft.startsAt}
                        onChange={(next) => setDrafts((prev) => ({ ...prev, [day.id]: { ...draft, startsAt: next ?? "" } }))}
                        placeholder="Time"
                        aria-label="Time"
                        className="w-28 [&>button]:h-7"
                      />
                      <Input
                        value={draft.title}
                        onChange={(e) =>
                          setDrafts((prev) => ({ ...prev, [day.id]: { ...draft, title: e.target.value } }))
                        }
                        placeholder="What are you doing?"
                        className="h-7 min-w-44 flex-1 py-0.5 text-sm"
                      />
                      <Button type="submit" size="sm" variant="ghost" disabled={draft.title.trim() === ""}>
                        Add
                      </Button>
                    </form>

                    {/* The day's photos, with the way to add more at the end of the row. A day
                        with none shows only the button, and only when the day is hovered. */}
                    <div className="mt-3 flex flex-wrap items-center gap-1.5">
                      <PhotoStrip
                        tripId={tripId}
                        size="sm"
                        photos={photos.filter((p) => p.dayId === day.id)}
                        onOpen={(photo) => setViewing({ photoId: photo.id, dayId: day.id })}
                      />
                      <button
                        type="button"
                        aria-label={`Add photos to ${day.date === null ? `day ${day.dayNumber}` : weekday(day.date)}`}
                        title="Add photos to this day"
                        disabled={upload.report?.running === true}
                        onClick={() => {
                          addingTo.current = day.id;
                          picker.current?.click();
                        }}
                        className={cn(
                          "flex h-16 items-center gap-1.5 rounded-control px-3 text-sm text-ink-tertiary shadow-[inset_0_0_0_1px_var(--hairline)] transition-[color,background-color,opacity] hover:bg-tint-hover hover:text-ink disabled:pointer-events-none",
                          photos.every((p) => p.dayId !== day.id) &&
                            "h-7 px-2 opacity-0 shadow-none max-md:opacity-100 group-hover/day:opacity-100 focus-visible:opacity-100",
                        )}
                      >
                        <ImagePlus className="size-4" />
                        {photos.every((p) => p.dayId !== day.id) && "Add photos"}
                      </button>
                    </div>
                  </div>
                </li>
              );
            })}
          </ol>
        )}

        {days.length > 0 && (
          <form
            className="ml-[3rem] flex flex-wrap items-center gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              const date = newDayDate;
              submit(() => setNewDayDate(""), () => setNewDayDate(date), () => api.addDay(tripId, { date: date === "" ? null : date }));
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

      {error !== null && <p className="text-sm text-danger">{error}</p>}

      {/* Fixed to the corner: the day being added to may be far down the page. */}
      {upload.report !== null && (
        <div className="fixed right-4 bottom-4 z-40 w-80 max-w-[calc(100vw-2rem)] shadow-popover">
          <UploadStatus report={upload.report} onDismiss={upload.dismiss} />
        </div>
      )}

      <input
        ref={picker}
        type="file"
        accept="image/*"
        multiple
        hidden
        onChange={(event) => {
          // Added from a day, they go on that day whatever the camera's clock says.
          void upload.add([...(event.target.files ?? [])].filter((f) => f.type.startsWith("image/")), addingTo.current ?? undefined);
          event.target.value = "";
        }}
      />

      <PhotoViewer
        tripId={tripId}
        photos={viewing === null ? [] : photos.filter((p) => p.dayId === viewing.dayId)}
        days={days}
        openId={viewing?.photoId ?? null}
        onOpenChange={(id) => setViewing(id === null || viewing === null ? null : { ...viewing, photoId: id })}
        onChange={() => {
          load();
          onChange();
        }}
      />

      <ConfirmDialog request={confirming} onClose={() => setConfirming(null)} />

      <FirstDayDialog
        tripId={tripId}
        startDate={startDate}
        locations={locations}
        open={firstDay}
        onOpenChange={setFirstDay}
        onDone={() => {
          load();
          onChange();
        }}
      />
    </div>
  );
}

function EntryRow({
  entry,
  photoCount,
  participantCount,
  onDone,
  onSkip,
  onDelete,
}: {
  entry: Entry;
  /** Photos that go with this plan in particular. */
  photoCount: number;
  participantCount: number;
  onDone: () => void;
  onSkip: () => void;
  onDelete: () => void;
}) {
  const kind = ENTRY_KINDS[entry.kind];
  const struck = entry.status === "skipped" || entry.status === "cancelled";
  /** Only worth naming people when the group split up for this. */
  const partial = entry.attendees.length > 0 && entry.attendees.length < participantCount;

  return (
    <li className="group/entry flex min-h-9 animate-rise-in items-center gap-2 rounded-control px-1.5 py-1 transition-colors hover:bg-tint-hover">
      {/* The tick: an empty circle to press while it is still to come, filled once
          it has happened. */}
      {entry.status === "planned" ? (
        <button
          type="button"
          aria-label={`Mark ${entry.title} done`}
          onClick={onDone}
          className="group/tick flex size-4.5 shrink-0 items-center justify-center rounded-full text-transparent shadow-[inset_0_0_0_1.5px_var(--hairline-strong)] transition-[color,box-shadow,transform] duration-150 hover:text-accent-text hover:shadow-[inset_0_0_0_1.5px_var(--accent)] active:scale-90"
        >
          <Check className="size-3" strokeWidth={3} />
        </button>
      ) : entry.status === "done" ? (
        <span key="done" className="flex size-4.5 shrink-0 animate-pop items-center justify-center rounded-full bg-accent text-accent-ink">
          <Check className="size-3" strokeWidth={3.5} />
        </span>
      ) : (
        <span className="flex size-4.5 shrink-0 items-center justify-center text-ink-tertiary">
          {entry.status === "skipped" ? <CornerDownRight className="size-3.5" /> : <Ban className="size-3.5" />}
        </span>
      )}

      <IconTile icon={kind.icon} color={kind.color} size="sm" className={cn("transition-[opacity,filter] duration-200", entry.status !== "planned" && "opacity-60", struck && "saturate-0")} />

      {entry.startsAt !== null && <span className="numeric shrink-0 text-sm text-ink-secondary">{entry.startsAt.slice(0, 5)}</span>}

      <span className="min-w-0 flex-1">
        <span className={cn("text-ink transition-colors duration-200", struck && "text-ink-tertiary line-through", entry.status === "done" && "text-ink-secondary")}>{entry.title}</span>
        {entry.placeName !== null && (
          <span className="ml-2 text-sm text-ink-secondary">{entry.placeName}</span>
        )}
        {partial && (
          <span className="ml-2 text-sm text-ink-secondary">
            {entry.attendees.map((a) => a.displayName).join(", ")}
          </span>
        )}
        {photoCount > 0 && (
          <span className="numeric ml-2 inline-flex items-center gap-1 align-middle text-caption text-ink-tertiary" title={`${photoCount} ${photoCount === 1 ? "photo" : "photos"}`}>
            <Camera className="size-3.5" />
            {photoCount}
          </span>
        )}
        {entry.replacedByEntryId !== null && (
          <Badge color="orange" className="ml-2">
            replaced
          </Badge>
        )}
      </span>

      {/* With a mouse the actions appear on the row. A finger cannot hover, and held
          in reserve they took a third of a phone's width from the title, so there
          they live behind one button. */}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon-sm" aria-label={`Actions for ${entry.title}`} className="shrink-0 self-center text-ink-tertiary md:hidden">
            <MoreHorizontal />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {entry.status !== "done" && <DropdownMenuItem onSelect={onDone}>Done</DropdownMenuItem>}
          {entry.status === "planned" && <DropdownMenuItem onSelect={onSkip}>Skip</DropdownMenuItem>}
          <DropdownMenuItem danger onSelect={onDelete}>
            Delete
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      {/* Centred, and the bin the same height as the words beside it: a taller icon
          button in a row that stretches its children sat a pixel or two off. */}
      <span className="hidden shrink-0 items-center opacity-0 transition-opacity group-hover/entry:opacity-100 focus-within:opacity-100 md:flex">
        {entry.status !== "done" && (
          <Button variant="ghost" size="sm" onClick={onDone}>
            Done
          </Button>
        )}
        {entry.status === "planned" && (
          <Button variant="ghost" size="sm" onClick={onSkip}>
            Skip
          </Button>
        )}
        <Button variant="ghost" size="icon-sm" aria-label={`Delete ${entry.title}`} onClick={onDelete}>
          <Trash2 />
        </Button>
      </span>
    </li>
  );
}

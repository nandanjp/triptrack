import { useEffect, useState } from "react";
import {
  BedDouble,
  Ban,
  CalendarPlus,
  Check,
  Circle,
  CornerDownRight,
  MoreHorizontal,
  Plane,
  Plus,
  Trash2,
} from "lucide-react";
import {
  api,
  type Booking,
  type Day,
  type Entry,
  type EntryKind,
  type ItineraryLocation,
  type Participant,
} from "./api.ts";
import { cn } from "@/lib/utils.ts";
import { Badge } from "@/ui/badge.tsx";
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
import { Input } from "@/ui/input.tsx";
import { Empty, Panel, PanelBody, PanelHeader } from "@/components/section.tsx";
import { ListPlaceholder } from "@/components/placeholders.tsx";
import { OptionSelect } from "@/components/option-select.tsx";

const KIND_LABEL: Record<EntryKind, string> = { activity: "Activity", meal: "Meal", place: "Place" };

const STATUS_ICON = {
  planned: Circle,
  done: Check,
  skipped: CornerDownRight,
  cancelled: Ban,
} as const;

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
  version,
  onChange,
}: {
  tripId: string;
  participants: Participant[];
  version: number;
  onChange: () => void;
}) {
  const [days, setDays] = useState<Day[] | null>(null);
  const [locations, setLocations] = useState<ItineraryLocation[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [newArea, setNewArea] = useState("");
  const [newDayDate, setNewDayDate] = useState("");
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});

  const load = () => {
    Promise.all([api.days(tripId), api.locations(tripId), api.bookings(tripId)])
      .then(([d, l, b]) => {
        setDays(d);
        setLocations(l);
        setBookings(b);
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
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : String(e));
    }
  };

  const draftFor = (dayId: string) => drafts[dayId] ?? emptyDraft;
  const lodgings = bookings.filter((b) => b.kind === "lodging");
  const travel = bookings.filter((b) => b.kind !== "lodging");

  if (days === null) return <ListPlaceholder rows={4} />;

  return (
    <div className="grid gap-7">
      <Panel>
        <PanelHeader
          title="Where"
          description="Rough areas, not addresses. Day counts come from the itinerary, so nothing here commits you to anything."
        />
        <PanelBody className="flex flex-wrap items-center gap-2">
          {locations.map((area) => (
            <span
              key={area.id}
              className="group inline-flex h-7 items-center gap-2 rounded-control bg-surface-sunken px-2.5 text-sm shadow-[inset_0_0_0_1px_var(--hairline)]"
            >
              <span className="text-ink">{area.name}</span>
              <span className="numeric text-caption text-ink-secondary">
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
              void act(async () => {
                await api.addLocation(tripId, newArea);
                setNewArea("");
              });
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
          <h2 className="text-lg font-medium text-ink">Day by day</h2>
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
              action={
                <Button variant="primary" onClick={() => act(() => api.addDay(tripId, { date: null }))}>
                  <CalendarPlus />
                  Add the first day
                </Button>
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
                <li key={day.id} className="group/day relative grid grid-cols-[2rem_1fr] gap-x-4 pb-7">
                  {/* The spine: a continuous rule that stops at the last day. */}
                  {!last && (
                    <span className="absolute top-8 bottom-0 left-4 -ml-px w-px bg-border" aria-hidden />
                  )}

                  <span className="numeric z-10 grid size-8 place-items-center self-start rounded-full border border-hairline bg-surface-raised text-sm text-ink-secondary">
                    {day.dayNumber}
                  </span>

                  <div className="min-w-0 pt-1">
                    <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                      <h3 className="numeric font-medium text-ink">
                        {day.date === null ? `Day ${day.dayNumber}` : weekday(day.date)}
                      </h3>
                      <div className="flex items-center gap-1">
                        {day.locations.length > 0 && (
                          <span className="text-sm text-ink-secondary">
                            {day.locations.map((l) => l.name).join(" → ")}
                          </span>
                        )}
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
                            onClick={() => act(() => api.removeDay(tripId, day.id))}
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
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <button
                            type="button"
                            className="flex items-center gap-1.5 rounded-control px-1 py-0.5 text-ink-secondary transition-colors hover:bg-tint-hover hover:text-ink"
                          >
                            <BedDouble className="size-3.5 shrink-0 text-ink-tertiary" />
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
                              <Plane className="size-3.5 shrink-0 text-ink-tertiary" />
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
                        void act(async () => {
                          await api.addEntry(tripId, day.id, {
                            kind: draft.kind,
                            title: draft.title,
                            startsAt: draft.startsAt === "" ? null : draft.startsAt,
                          });
                          setDrafts((prev) => ({ ...prev, [day.id]: { ...emptyDraft, kind: draft.kind } }));
                        });
                      }}
                    >
                      <OptionSelect
                        aria-label="Kind"
                        size="sm"
                        className="w-auto"
                        value={draft.kind}
                        onValueChange={(value) =>
                          setDrafts((prev) => ({ ...prev, [day.id]: { ...draft, kind: value as EntryKind } }))
                        }
                        options={(Object.keys(KIND_LABEL) as EntryKind[]).map((k) => ({
                          value: k,
                          label: KIND_LABEL[k],
                        }))}
                      />
                      <Input
                        type="time"
                        value={draft.startsAt}
                        onChange={(e) =>
                          setDrafts((prev) => ({ ...prev, [day.id]: { ...draft, startsAt: e.target.value } }))
                        }
                        className="numeric h-7 w-30 py-0.5 text-sm"
                        aria-label="Time"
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
              void act(async () => {
                await api.addDay(tripId, { date: newDayDate === "" ? null : newDayDate });
                setNewDayDate("");
              });
            }}
          >
            <Input
              type="date"
              value={newDayDate}
              onChange={(e) => setNewDayDate(e.target.value)}
              className="numeric h-8 w-40 text-sm"
              aria-label="Date for the new day"
            />
            <Button variant="secondary" type="submit" size="sm">
              <Plus />
              Add day
            </Button>
          </form>
        )}
      </section>

      {error !== null && <p className="text-sm text-danger">{error}</p>}
    </div>
  );
}

function EntryRow({
  entry,
  participantCount,
  onDone,
  onSkip,
  onDelete,
}: {
  entry: Entry;
  participantCount: number;
  onDone: () => void;
  onSkip: () => void;
  onDelete: () => void;
}) {
  const Icon = STATUS_ICON[entry.status];
  const struck = entry.status === "skipped" || entry.status === "cancelled";
  /** Only worth naming people when the group split up for this. */
  const partial = entry.attendees.length > 0 && entry.attendees.length < participantCount;

  return (
    <li className="group/entry flex items-baseline gap-2 rounded-control px-1.5 py-1 transition-colors hover:bg-tint-hover">
      <Icon
        className={cn(
          "mt-0.5 size-3.5 shrink-0",
          entry.status === "done" ? "text-accent-text" : "text-ink-tertiary",
        )}
        strokeWidth={entry.status === "done" ? 3 : 2}
      />

      <span className="numeric w-11 shrink-0 text-sm text-ink-secondary">
        {entry.startsAt?.slice(0, 5) ?? ""}
      </span>

      <span className="min-w-0 flex-1">
        <span className={cn("text-ink", struck && "text-ink-tertiary line-through")}>{entry.title}</span>
        {entry.placeName !== null && (
          <span className="ml-2 text-sm text-ink-secondary">{entry.placeName}</span>
        )}
        {partial && (
          <span className="ml-2 text-sm text-ink-secondary">
            {entry.attendees.map((a) => a.displayName).join(", ")}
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

      <span className="hidden shrink-0 opacity-0 transition-opacity group-hover/entry:opacity-100 focus-within:opacity-100 md:flex">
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
        <Button variant="ghost" size="icon" aria-label={`Delete ${entry.title}`} onClick={onDelete}>
          <Trash2 />
        </Button>
      </span>
    </li>
  );
}

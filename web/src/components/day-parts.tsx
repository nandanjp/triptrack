import { useState, type ReactNode } from "react";
import { Ban, BedDouble, Camera, Check, CornerDownRight, MapPin, MoreHorizontal, Plane, Trash2 } from "lucide-react";
import { api, type Booking, type Day, type Entry, type EntryKind, type ItineraryLocation } from "../api.ts";
import { cn } from "@kujoforall/paper-ui/lib/utils";
import { fromISODate, toISODate } from "@kujoforall/paper-ui/lib/dates";
import { Badge, Button, Calendar, DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuTrigger, focusCalendarDay, Input, Popover, PopoverContent, PopoverTrigger, tagColorFor, TimePicker } from "@kujoforall/paper-ui";
import { IconTile } from "@/components/icon-tile.tsx";
import { ENTRY_KINDS, KindPicker } from "@/components/kind-picker.tsx";

/* The pieces a day is drawn from, shared by the itinerary and a day's own page. */

/** An area's pastel, the same wherever the area's name appears. */
export const tint = (name: string) => {
  const color = tagColorFor(name);
  return { backgroundColor: `var(--tag-${color}-bg)`, color: `var(--tag-${color}-ink)` };
};

/** Today, as the same `YYYY-MM-DD` a day's date is stored in: the kit's. */
export { today } from "@kujoforall/paper-ui/lib/dates";

export const weekday = (iso: string): string =>
  new Date(`${iso}T00:00:00`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });

/** "Tue 14 Apr", or "Day 3" for a day with no date. */
export const dayLabel = (day: Pick<Day, "date" | "dayNumber">): string => (day.date === null ? `Day ${day.dayNumber}` : weekday(day.date));

/** Radix forbids an empty-string option value, so absence needs a name. */
const NOWHERE = "__nowhere__";

const CHIP = "flex items-center gap-1.5 rounded-control px-1 py-0.5 text-ink-secondary transition-colors hover:bg-tint-hover hover:text-ink";

/** The day's date, which opens a calendar to change it. A date another day has cannot be taken. */
export function DayDate({
  day,
  days,
  startDate,
  onPick,
  className,
  children,
}: {
  day: Day;
  days: Day[];
  startDate: string | null;
  onPick: (date: string | null) => void;
  className?: string;
  /** What to press; the day's label when absent. */
  children?: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button type="button" aria-label={children === undefined ? undefined : "Change the date"} className={cn("rounded-control transition-colors hover:bg-tint-hover data-[state=open]:bg-tint-hover", className)}>
          {children ?? dayLabel(day)}
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-auto" onOpenAutoFocus={focusCalendarDay}>
        <Calendar
          mode="single"
          required
          selected={fromISODate(day.date)}
          defaultMonth={fromISODate(day.date) ?? fromISODate(days.findLast((d) => d.date !== null)?.date) ?? fromISODate(startDate)}
          disabled={days.flatMap((d) => (d.id === day.id ? [] : (fromISODate(d.date) ?? [])))}
          onSelect={(picked: Date) => {
            setOpen(false);
            const next = toISODate(picked);
            if (next !== day.date) onPick(next);
          }}
        />
        {day.date !== null && (
          <div className="flex justify-end border-t border-hairline p-1.5">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setOpen(false);
                onPick(null);
              }}
            >
              Remove the date
            </Button>
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}

/**
 * Where the day is spent, where it ends, and the travel it uses. Each is the
 * answer in plain text with its control behind it, rather than a form repeated
 * on every day.
 */
export function DayFacts({
  tripId,
  day,
  locations,
  bookings,
  act,
  className,
}: {
  tripId: string;
  day: Day;
  locations: ItineraryLocation[];
  bookings: Booking[];
  act: (fn: () => Promise<unknown>) => unknown;
  className?: string;
}) {
  const lodgings = bookings.filter((b) => b.kind === "lodging");
  const travel = bookings.filter((b) => b.kind !== "lodging");

  return (
    <div className={cn("flex flex-wrap items-center gap-x-4 gap-y-1 text-sm", className)}>
      {locations.length > 0 && (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button type="button" className={CHIP}>
              <MapPin className="size-3.5 shrink-0 text-tag-green-ink" />
              {day.locations.length === 0 ? (
                <span className="text-ink-tertiary">Add where you are</span>
              ) : (
                <span className="flex flex-wrap gap-1">
                  {day.locations.map((l) => (
                    <Badge key={l.id} color={tagColorFor(l.name)} className="animate-pop">
                      {l.name}
                    </Badge>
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
          <button type="button" className={CHIP}>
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
          <DropdownMenuRadioGroup value={day.lodging?.id ?? NOWHERE} onValueChange={(value) => act(() => api.setDayLodging(tripId, day.id, value === NOWHERE ? null : value))}>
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
                CHIP,
                "transition-opacity",
                // Absent on a day with no travel, which is most of them, rather than
                // leaving a stray icon behind. Still reachable by keyboard.
                day.bookings.length === 0 && "opacity-0 group-hover/day:opacity-100 focus-visible:opacity-100 max-md:opacity-100",
              )}
            >
              <Plane className="size-3.5 shrink-0 text-tag-blue-ink" />
              {day.bookings.length === 0 ? <span className="text-ink-tertiary">Add travel</span> : <span className="text-ink">{day.bookings.map((b) => b.title).join(", ")}</span>}
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start">
            <DropdownMenuLabel>Travel used today</DropdownMenuLabel>
            {travel.map((b) => {
              const on = day.bookings.some((d) => d.id === b.id);
              const ids = day.bookings.map((d) => d.id);
              return (
                <DropdownMenuCheckboxItem key={b.id} checked={on} onCheckedChange={() => act(() => api.setDayBookings(tripId, day.id, on ? ids.filter((id) => id !== b.id) : [...ids, b.id]))}>
                  {b.title}
                </DropdownMenuCheckboxItem>
              );
            })}
          </DropdownMenuContent>
        </DropdownMenu>
      )}
    </div>
  );
}

type Draft = { title: string; kind: EntryKind; startsAt: string };
const emptyDraft: Draft = { title: "", kind: "activity", startsAt: "" };

/**
 * The line that adds a plan. It empties before the request rather than after,
 * so the next thing typed while it is in flight is not glued to it, and puts the
 * text back if the request fails.
 */
export function AddEntry({ onAdd, className }: { onAdd: (entry: { kind: EntryKind; title: string; startsAt: string | null }) => Promise<boolean>; className?: string }) {
  const [draft, setDraft] = useState<Draft>(emptyDraft);
  return (
    <form
      className={cn("flex flex-wrap items-center gap-1.5", className)}
      onSubmit={(e) => {
        e.preventDefault();
        const sent = draft;
        setDraft({ ...emptyDraft, kind: sent.kind });
        void onAdd({ kind: sent.kind, title: sent.title, startsAt: sent.startsAt === "" ? null : sent.startsAt }).then((ok) => !ok && setDraft(sent));
      }}
    >
      <KindPicker value={draft.kind} onChange={(kind) => setDraft({ ...draft, kind })} />
      <TimePicker
        value={draft.startsAt === "" ? null : draft.startsAt}
        onChange={(next) => setDraft({ ...draft, startsAt: next ?? "" })}
        placeholder="Time"
        aria-label="Time"
        size="sm"
        className="w-28"
      />
      <Input value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} placeholder="What are you doing?" size="sm" className="min-w-44 flex-1" />
      <Button type="submit" size="sm" variant="ghost" disabled={draft.title.trim() === ""}>
        Add
      </Button>
    </form>
  );
}

export function EntryRow({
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
          className="group/tick flex size-4.5 shrink-0 items-center justify-center rounded-full text-transparent shadow-[inset_0_0_0_1.5px_var(--hairline-strong)] transition-[color,box-shadow,transform] duration-(--duration-base) hover:text-accent-text hover:shadow-[inset_0_0_0_1.5px_var(--accent)] active:scale-90"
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

      <IconTile icon={kind.icon} color={kind.color} size="sm" className={cn("transition-[opacity,filter] duration-(--duration-slow) max-sm:hidden", entry.status !== "planned" && "opacity-60", struck && "saturate-0")} />

      {entry.startsAt !== null && <span className="tabular-nums shrink-0 text-sm text-ink-secondary max-sm:hidden">{entry.startsAt.slice(0, 5)}</span>}

      <span className="min-w-0 flex-1">
        {/* On a phone the kind and the time are a line of their own above the title, which
            then has the row's width: beside them, a long title wrapped five lines deep. */}
        <span className="tabular-nums flex items-center gap-1.5 text-caption text-ink-secondary sm:hidden">
          <kind.icon className={cn("size-3.5", `text-tag-${kind.color}-ink`)} aria-hidden />
          {entry.startsAt?.slice(0, 5)}
        </span>
        <span className={cn("text-ink transition-colors duration-(--duration-slow)", struck && "text-ink-tertiary line-through", entry.status === "done" && "text-ink-secondary")}>{entry.title}</span>
        {entry.placeName !== null && <span className="ml-2 text-sm text-ink-secondary">{entry.placeName}</span>}
        {partial && <span className="ml-2 text-sm text-ink-secondary">{entry.attendees.map((a) => a.displayName).join(", ")}</span>}
        {photoCount > 0 && (
          <span className="tabular-nums ml-2 inline-flex items-center gap-1 align-middle text-caption text-ink-tertiary" title={`${photoCount} ${photoCount === 1 ? "photo" : "photos"}`}>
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

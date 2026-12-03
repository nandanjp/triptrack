import { useState } from "react";
import { CalendarDays, ChevronLeft, CircleDot, Clock, Hash, MoreHorizontal, Shapes, Store, Trash2 } from "lucide-react";
import { api, type BookingStatus, type NewBooking, type Participant } from "./api.ts";
import { Link, navigate, tripPath, useCrumbs } from "./routing.ts";
import { useItinerary } from "@/hooks/use-itinerary.ts";
import { cn } from "@/lib/utils.ts";
import { Badge } from "@/ui/badge.tsx";
import { Button } from "@/ui/button.tsx";
import { DateTimePicker } from "@/ui/date-time-picker.tsx";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/ui/dropdown-menu.tsx";
import { Property, PropertyList, QuietInput, quietField } from "@/ui/property.tsx";
import { BOOKING_KINDS, bookingKind, nightsBooked, toLocalInput } from "@/components/booking-kinds.ts";
import { ConfirmDialog, type Confirmation } from "@/components/confirm-dialog.tsx";
import { Costs } from "@/components/costs.tsx";
import { DocumentEditor } from "@/editor/document-editor.tsx";
import { dayLabel } from "@/components/day-parts.tsx";
import { IconTile } from "@/components/icon-tile.tsx";
import { PagePlaceholder } from "@/components/placeholders.tsx";

const SECTION = "mb-2 text-caption font-medium text-accent-text/80";
const STATUSES: BookingStatus[] = ["booked", "cancelled", "refunded"];

/** A local `YYYY-MM-DDTHH:MM` from the picker, as the instant the API stores. */
const instant = (local: string): string => new Date(local).toISOString();

/**
 * One booking as a page: every field it has, edited where it is shown, the
 * days it is used on, and what it cost.
 */
export function BookingPage({
  tripId,
  tripName,
  bookingId,
  participants,
  myParticipantId,
  startDate,
  version,
  onChange,
}: {
  tripId: string;
  tripName: string;
  bookingId: string;
  participants: Participant[];
  myParticipantId: string;
  startDate: string | null;
  version: number;
  onChange: () => void;
}) {
  const { data, error, setError, reload } = useItinerary(tripId, version);
  const [confirming, setConfirming] = useState<Confirmation | null>(null);
  const booking = data?.bookings.find((b) => b.id === bookingId);

  useCrumbs([
    { label: "Trips", href: "/" },
    { label: tripName, href: tripPath(tripId) },
    { label: "Bookings", href: tripPath(tripId, "bookings") },
    { label: booking?.title ?? "Booking" },
  ]);

  const save = (patch: Partial<NewBooking> & { status?: BookingStatus }) => {
    setError(null);
    api
      .patchBooking(tripId, bookingId, patch)
      .then(() => {
        reload();
        onChange();
      })
      .catch((e: unknown) => setError(e instanceof Error ? e.message : String(e)));
  };

  if (data === null) return error === null ? <PagePlaceholder /> : <p className="text-danger">{error}</p>;

  if (booking === undefined) {
    return (
      <div className="max-w-prose">
        <h1 className="text-h1 text-ink">This booking is not on the trip any more</h1>
        <p className="mt-2 text-ink-secondary">It may have been deleted by someone else on the trip.</p>
        <Button variant="secondary" className="mt-5" asChild>
          <Link href={tripPath(tripId, "bookings")}>
            <ChevronLeft />
            All bookings
          </Link>
        </Button>
      </div>
    );
  }

  const kind = bookingKind(booking.kind);
  const lodging = booking.kind === "lodging";
  const usedOn = data.days.filter((d) => d.lodging?.id === booking.id || d.bookings.some((b) => b.id === booking.id));
  const nights = nightsBooked(booking);
  const text = (field: "provider" | "confirmationCode") => (value: string) => {
    const next = value.trim() === "" ? null : value.trim();
    if (next !== booking[field]) save({ [field]: next });
  };

  return (
    <article className="mx-auto w-full max-w-[52rem] @7xl:max-w-[58rem] animate-rise-in">
      <Button variant="ghost" size="sm" asChild className="mb-8 text-ink-secondary">
        <Link href={tripPath(tripId, "bookings")}>
          <ChevronLeft />
          All bookings
        </Link>
      </Button>

      <header className="flex items-start gap-4">
        <IconTile key={kind.value} icon={kind.icon} color={kind.color} size="lg" className={cn("animate-pop", booking.status === "cancelled" && "opacity-40 saturate-0")} />
        <div className="min-w-0 flex-1">
          {/* Keyed by the saved title, so a save from elsewhere replaces what is shown. */}
          <input
            key={booking.title}
            aria-label="Title"
            defaultValue={booking.title}
            onBlur={(e) => {
              const next = e.target.value.trim();
              if (next === "") e.target.value = booking.title;
              else if (next !== booking.title) save({ title: next });
            }}
            onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
            // The colour sits outside cn: tailwind-merge takes text-title for a colour and would keep only one.
            className={`${cn("w-full bg-transparent text-title outline-none", booking.status === "cancelled" && "line-through decoration-2")} text-accent-text`}
          />
          <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-ink-secondary">
            {kind.label}
            {booking.status !== "booked" && <Badge color="orange">{booking.status}</Badge>}
          </p>
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" aria-label="Booking options">
              <MoreHorizontal />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem
              danger
              onSelect={() =>
                setConfirming({
                  title: `Delete ${booking.title}?`,
                  description:
                    usedOn.length > 0
                      ? `It comes off the ${usedOn.length === 1 ? "day" : `${usedOn.length} days`} it is assigned to. If it was only called off, set its status to cancelled to keep the record.`
                      : "If it was only called off, set its status to cancelled to keep the record.",
                  label: "Delete booking",
                  run: () =>
                    api.removeBooking(tripId, booking.id).then(() => {
                      onChange();
                      navigate(tripPath(tripId, "bookings"), { replace: true });
                    }),
                })
              }
            >
              <Trash2 />
              Delete booking
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </header>

      <PropertyList className="mt-7">
        <Property icon={Shapes} label="Kind">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button type="button" className={cn(quietField, "w-auto")}>
                {kind.label}
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start">
              <DropdownMenuRadioGroup value={booking.kind} onValueChange={(value) => save({ kind: value as NewBooking["kind"] })}>
                {BOOKING_KINDS.map((k) => (
                  <DropdownMenuRadioItem key={k.value} value={k.value}>
                    {k.label}
                  </DropdownMenuRadioItem>
                ))}
              </DropdownMenuRadioGroup>
            </DropdownMenuContent>
          </DropdownMenu>
        </Property>
        <Property icon={CircleDot} label="Status">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button type="button" className={cn(quietField, "w-auto capitalize")}>
                {booking.status}
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start">
              <DropdownMenuRadioGroup value={booking.status} onValueChange={(value) => save({ status: value as BookingStatus })}>
                {STATUSES.map((status) => (
                  <DropdownMenuRadioItem key={status} value={status} className="capitalize">
                    {status}
                  </DropdownMenuRadioItem>
                ))}
              </DropdownMenuRadioGroup>
            </DropdownMenuContent>
          </DropdownMenu>
        </Property>
        <Property icon={Clock} label={lodging ? "Check in" : "Departs"}>
          <DateTimePicker
            value={toLocalInput(booking.startsAt)}
            onChange={(next) => next !== null && save({ startsAt: instant(next) })}
            openTo={startDate}
            clearable={false}
            className="max-w-72"
          />
        </Property>
        <Property icon={Clock} label={lodging ? "Check out" : "Arrives"}>
          <DateTimePicker
            value={booking.endsAt === null ? null : toLocalInput(booking.endsAt)}
            onChange={(next) => save({ endsAt: next === null ? null : instant(next) })}
            min={toLocalInput(booking.startsAt).slice(0, 10)}
            openTo={toLocalInput(booking.startsAt).slice(0, 10)}
            defaultTime={lodging ? "11:00" : "12:00"}
            placeholder="Optional"
            className="max-w-72"
          />
        </Property>
        <Property icon={Store} label="Booked with">
          <QuietInput key={booking.provider ?? ""} defaultValue={booking.provider ?? ""} placeholder="Empty" onBlur={(e) => text("provider")(e.target.value)} onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()} />
        </Property>
        <Property icon={Hash} label="Confirmation">
          <QuietInput
            key={booking.confirmationCode ?? ""}
            defaultValue={booking.confirmationCode ?? ""}
            placeholder="Empty"
            className="font-mono"
            onBlur={(e) => text("confirmationCode")(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
          />
        </Property>
        <Property icon={CalendarDays} label="Used on">
          {usedOn.length === 0 ? (
            <span className="px-1.5 py-1 text-sm text-ink-tertiary">No days yet. Pick it from a day's {lodging ? "“where you sleep”" : "“travel”"}.</span>
          ) : (
            usedOn.map((d) => (
              <Link key={d.id} href={tripPath(tripId, "days", d.id)} className="numeric rounded-control px-1.5 py-1 text-sm transition-colors hover:bg-tint-hover">
                {dayLabel(d)}
              </Link>
            ))
          )}
          {nights !== null && usedOn.length > 0 && usedOn.length < nights && (
            // Information, not a correction: booking long and using briefly is a
            // legitimate thing to have done.
            <span className="numeric px-1.5 text-sm text-tag-orange-ink">
              {nights} nights booked, {usedOn.length} used
            </span>
          )}
        </Property>
      </PropertyList>

      <section className="mt-9 -ml-12 max-md:-ml-10">
        <h2 className={`${SECTION} pl-12 max-md:pl-10`}>Notes</h2>
        <DocumentEditor key={booking.id} owner={{ tripId, kind: "bookings", id: booking.id }} />
      </section>

      <section className="mt-9">
        <h2 className={SECTION}>Cost</h2>
        <Costs tripId={tripId} participants={participants} myParticipantId={myParticipantId} against={{ label: booking.title, bookingId: booking.id }} version={version} onChange={onChange} />
      </section>

      {error !== null && <p className="mt-6 text-sm text-danger">{error}</p>}

      <ConfirmDialog request={confirming} onClose={() => setConfirming(null)} />
    </article>
  );
}

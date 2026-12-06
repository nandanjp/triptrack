import { useEffect, useState } from "react";
import { ArrowLeft, MoreHorizontal, Plus, Ticket, Trash2 } from "lucide-react";
import { api, type Booking, type NewBooking } from "./api.ts";
import { Link, tripPath } from "./routing.ts";
import { cn } from "@kujoforall/paper-ui/lib/utils";
import {
  Badge,
  Button,
  Callout,
  DateTimePicker,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  EmptyState,
  Field,
  Input,
  StepDialog,
  useToast,
} from "@kujoforall/paper-ui";
import { IconTile } from "@/components/icon-tile.tsx";
import { BOOKING_KINDS, nightsBooked, when } from "@/components/booking-kinds.ts";
import { finePointer } from "@kujoforall/paper-ui/lib/pointer";
import { useConfirmed } from "@/components/confirm-dialog.tsx";
import { Panel, PanelHeader } from "@/components/section.tsx";
import { ListPlaceholder, LoadFailed } from "@/components/placeholders.tsx";

const STEPS = ["Kind", "Details"] as const;

const emptyDraft: NewBooking = { kind: "lodging", title: "", startsAt: "" };

export function Bookings({
  tripId,
  startDate,
  version,
  onChange,
}: {
  tripId: string;
  /** Where the calendars open: a booking is nearly always for the trip's own dates. */
  startDate: string | null;
  version: number;
  onChange: () => void;
}) {
  const [bookings, setBookings] = useState<Booking[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<NewBooking>(emptyDraft);
  const [busy, setBusy] = useState(false);
  const [step, setStep] = useState(0);
  const ask = useConfirmed();

  const load = () => {
    api
      .bookings(tripId)
      .then(setBookings)
      .catch((e: unknown) => setError(e instanceof Error ? e.message : String(e)));
  };

  useEffect(load, [tripId, version]);

  const toast = useToast();
  // An action that fails says so beside you, in the kit's toast, not at the foot of the page.
  const act = async (fn: () => Promise<unknown>) => {
    try {
      await fn();
      load();
      onChange();
    } catch (e: unknown) {
      toast({ tone: "error", message: e instanceof Error ? e.message : String(e) });
    }
  };

  if (bookings === null) return error === null ? <ListPlaceholder /> : <LoadFailed what="The bookings" error={error} retry={() => { setError(null); load(); }} />;

  const lodging = draft.kind === "lodging";
  const chosen = BOOKING_KINDS.find((kind) => kind.value === draft.kind) ?? BOOKING_KINDS[0]!;

  return (
    <div className="grid animate-rise-in gap-7">
      <Panel>
        <PanelHeader
          title="Bookings"
          description="Stays, travel and anything booked ahead. Open one for everything about it, and assign it to days from the days themselves — what you paid for and what you used are allowed to differ."
          action={
            <Button
              variant="primary"
              size="sm"
              onClick={() => {
                setStep(0);
                setOpen(true);
              }}
            >
              <Plus />
              Add booking
            </Button>
          }
        />

        {bookings.length === 0 ? (
          <EmptyState compact icon={Ticket} title="Nothing booked yet" description="Add a flight or a first night somewhere, and it will show up against the days you assign it to." />
        ) : (
          <div className="divide-y divide-hairline">
            {BOOKING_KINDS.filter((kind) => bookings.some((b) => b.kind === kind.value)).map((kind) => (
              <section key={kind.value}>
                <h3 className="flex items-center gap-2 px-4 pt-3 pb-1 text-sm font-medium text-ink-secondary">
                  <kind.icon className="size-3.5" style={{ color: `var(--tag-${kind.color}-ink)` }} />
                  {kind.plural}
                </h3>

                <ul>
                  {bookings
                    .filter((b) => b.kind === kind.value)
                    .map((booking) => {
                      const nights = nightsBooked(booking);
                      const partlyUsed =
                        nights !== null && booking.usedDayCount > 0 && booking.usedDayCount < nights;
                      const cancel = () => act(() => api.patchBooking(tripId, booking.id, { status: "cancelled" }));
                      const remove = () =>
                        void ask({
                          title: `Delete ${booking.title}?`,
                          description:
                            booking.usedDayCount > 0
                              ? `It comes off the ${booking.usedDayCount === 1 ? "day" : `${booking.usedDayCount} days`} it is assigned to. If it was only called off, "Cancel" keeps the record.`
                              : "If it was only called off, \"Cancel\" keeps the record.",
                          label: "Delete booking",
                          run: () => act(() => api.removeBooking(tripId, booking.id)),
                        });

                      return (
                        <li
                          key={booking.id}
                          className="group flex animate-rise-in flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2.5 transition-colors hover:bg-tint-hover"
                        >
                          <IconTile icon={kind.icon} color={kind.color} className={cn(booking.status === "cancelled" && "opacity-40 saturate-0")} />
                          <span className="min-w-0 flex-1">
                            <Link
                              href={tripPath(tripId, "bookings", booking.id)}
                              className={cn(
                                "rounded-control font-medium underline-offset-[3px] hover:underline hover:decoration-hairline-strong",
                                booking.status === "cancelled" ? "text-ink-tertiary line-through" : "text-ink",
                              )}
                            >
                              {booking.title}
                            </Link>
                            {booking.status !== "booked" && (
                              <Badge color="orange" className="ml-2">
                                {booking.status}
                              </Badge>
                            )}
                            <span className="tabular-nums mt-0.5 flex flex-wrap items-center gap-x-3 text-sm text-ink-secondary">
                              <span>{when(booking)}</span>
                              {booking.provider !== null && <span>{booking.provider}</span>}
                              {booking.confirmationCode !== null && (
                                <Badge color="gray" className="font-mono">
                                  {booking.confirmationCode}
                                </Badge>
                              )}
                            </span>
                            {partlyUsed && (
                              // Information, not a correction: booking long and
                              // using briefly is a legitimate thing to have done.
                              <span className="tabular-nums mt-0.5 block text-sm text-tag-orange-ink">
                                {nights} nights booked, {booking.usedDayCount} assigned to days
                              </span>
                            )}
                          </span>

                          {/* With a mouse the actions appear on the row. On a phone they took a
                              quarter of the width from the title, so there they are behind one button,
                              as in the day plan. */}
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" size="icon-sm" aria-label={`Actions for ${booking.title}`} className="shrink-0 text-ink-tertiary md:hidden">
                                <MoreHorizontal />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              {booking.status === "booked" && <DropdownMenuItem onSelect={cancel}>Cancel booking</DropdownMenuItem>}
                              <DropdownMenuItem danger onSelect={remove}>
                                Delete
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                          <span className="flex shrink-0 gap-1 opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100 max-md:hidden">
                            {booking.status === "booked" && (
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={cancel}
                              >
                                Cancel
                              </Button>
                            )}
                            <Button
                              variant="ghost"
                              size="icon"
                              aria-label={`Delete ${booking.title}`}
                              onClick={remove}
                            >
                              <Trash2 />
                            </Button>
                          </span>
                        </li>
                      );
                    })}
                </ul>
              </section>
            ))}
          </div>
        )}
      </Panel>

      {error !== null && (
        <Callout tone="danger" role="alert">
          {error}
        </Callout>
      )}

      <StepDialog
        open={open}
        onOpenChange={setOpen}
        steps={STEPS}
        step={step}
        title={step === 0 ? "What did you book?" : `Add ${chosen.label.toLowerCase()}`}
        description={step === 0 ? "Pick one, and the form asks the right questions." : "What it cost goes under Money, so a refund can be recorded against it later."}
        className="h-[min(31rem,90dvh)] max-w-xl"
        footer={
          <>
            {step === 1 && (
              <Button variant="ghost" onClick={() => setStep(0)}>
                <ArrowLeft />
                Back
              </Button>
            )}
            <span className="flex-1" />
            <Button variant="secondary" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            {step === 1 && (
              <Button variant="primary" type="submit" form="new-booking" loading={busy} disabled={draft.title.trim() === "" || draft.startsAt === ""}>
                Add booking
              </Button>
            )}
          </>
        }
      >
        {step === 0 ? (
          <div className="grid gap-2 sm:grid-cols-3">
            {BOOKING_KINDS.map((kind, i) => (
              <button
                key={kind.value}
                type="button"
                onClick={() => {
                  setDraft({ ...draft, kind: kind.value });
                  setStep(1);
                }}
                className="group flex animate-rise-in items-center gap-3 rounded-surface p-3 text-left font-medium shadow-edge transition-[background-color,transform] duration-(--duration-base) ease-out-notion hover:bg-tint-hover active:scale-[0.98] sm:flex-col sm:items-start sm:py-5"
                style={{ animationDelay: `${i * 50}ms`, animationFillMode: "both" }}
              >
                <IconTile icon={kind.icon} color={kind.color} size="lg" className="transition-transform duration-(--duration-slow) ease-out-notion group-hover:scale-110 group-hover:-rotate-6" />
                {kind.label}
              </button>
            ))}
          </div>
        ) : (
          <form
            id="new-booking"
            className="grid gap-4"
            onSubmit={(e) => {
              e.preventDefault();
              setBusy(true);
              void act(async () => {
                await api.addBooking(tripId, {
                  ...draft,
                  startsAt: new Date(draft.startsAt).toISOString(),
                  endsAt: draft.endsAt == null || draft.endsAt === "" ? null : new Date(draft.endsAt).toISOString(),
                });
                setDraft({ ...emptyDraft, kind: draft.kind });
                setOpen(false);
              }).finally(() => setBusy(false));
            }}
          >
            <Field label="What it is">
              <Input value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} placeholder={lodging ? "Seoul apartment" : "Toronto to Seoul"} required autoFocus={finePointer()} />
            </Field>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field label={lodging ? "Check in" : "Departs"}>
                <DateTimePicker
                  value={draft.startsAt === "" ? null : draft.startsAt}
                  onChange={(next) => setDraft({ ...draft, startsAt: next ?? "" })}
                  openTo={startDate}
                  defaultTime={lodging ? "15:00" : "12:00"}
                  placeholder="Pick a day"
                />
              </Field>
              <Field label={lodging ? "Check out" : "Arrives"}>
                <DateTimePicker
                  value={draft.endsAt == null || draft.endsAt === "" ? null : draft.endsAt}
                  onChange={(next) => setDraft({ ...draft, endsAt: next })}
                  // It cannot end before it starts, and it opens on the month it starts in.
                  min={draft.startsAt === "" ? null : draft.startsAt.slice(0, 10)}
                  openTo={draft.startsAt === "" ? startDate : draft.startsAt.slice(0, 10)}
                  defaultTime={lodging ? "11:00" : "12:00"}
                  placeholder="Optional"
                />
              </Field>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Booked with">
                <Input
                  value={draft.provider ?? ""}
                  onChange={(e) => setDraft({ ...draft, provider: e.target.value === "" ? null : e.target.value })}
                  placeholder="Airbnb"
                />
              </Field>
              <Field label="Confirmation">
                <Input
                  value={draft.confirmationCode ?? ""}
                  onChange={(e) =>
                    setDraft({ ...draft, confirmationCode: e.target.value === "" ? null : e.target.value })
                  }
                  className="font-mono"
                />
              </Field>
            </div>
          </form>
        )}
      </StepDialog>
    </div>
  );
}

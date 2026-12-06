import { ArrowRight, Plus } from "lucide-react";
import type { TripSummary } from "./api.ts";
import { Link, tripPath } from "./routing.ts";
import { Badge, Button } from "@kujoforall/paper-ui";
import { TRIP_ICON, tripLook } from "@/lib/trip-look.ts";
import { IconTile } from "@/components/icon-tile.tsx";
import { RouteArt } from "@/components/route-art.tsx";
import { formatShortDay, fromISODate } from "@kujoforall/paper-ui/lib/dates";

/** "14 Dec 2026" */
const longDate = (iso: string): string => formatShortDay(fromISODate(iso)!);

const MONTH = new Intl.DateTimeFormat("en-GB", { month: "short" });

/** The dates, saying the month and year once where they are shared: "12–20 Mar 2027", "28 Oct – 6 Nov 2027". */
const range = (trip: TripSummary): string => {
  if (trip.startDate === null) return "No dates yet";
  if (trip.endDate === null) return longDate(trip.startDate);
  const [a, b] = [fromISODate(trip.startDate)!, fromISODate(trip.endDate)!];
  if (a.getFullYear() !== b.getFullYear()) return `${longDate(trip.startDate)} – ${longDate(trip.endDate)}`;
  if (a.getMonth() !== b.getMonth()) return `${a.getDate()} ${MONTH.format(a)} – ${longDate(trip.endDate)}`;
  return a.getDate() === b.getDate() ? longDate(trip.endDate) : `${a.getDate()}–${longDate(trip.endDate)}`;
};

/** What to say about a trip at a glance: how soon, if it is not still being planned, and whether it is someone else's. */
function Facts({ trip }: { trip: TripSummary }) {
  const soon = countdown(trip);
  return (
    <>
      {soon !== null && <Badge color={soon.color}>{soon.label}</Badge>}
      {trip.status !== "planning" && <Badge color="gray">{trip.status}</Badge>}
      {/* Most trips on the list are yours; the ones that are not are what needs saying. */}
      {trip.role !== "owner" && <Badge color="purple">shared with you</Badge>}
    </>
  );
}

const nights = (trip: TripSummary): string | null => {
  if (trip.startDate === null || trip.endDate === null) return null;
  const count = Math.round(
    (new Date(trip.endDate).getTime() - new Date(trip.startDate).getTime()) / 86_400_000,
  );
  return count <= 0 ? null : `${count} ${count === 1 ? "night" : "nights"}`;
};

const DAY = 86_400_000;

/** Where a dated trip stands against today: coming, under way, or behind you. */
const countdown = (trip: TripSummary): { label: string; color: "green" | "blue" | "gray" } | null => {
  if (trip.startDate === null) return null;
  const today = new Date(new Date().toDateString()).getTime();
  const starts = new Date(`${trip.startDate}T00:00:00`).getTime();
  const ends = new Date(`${trip.endDate ?? trip.startDate}T00:00:00`).getTime();
  if (today > ends) return { label: "been", color: "gray" };
  if (today >= starts) return { label: "on now", color: "green" };
  const days = Math.round((starts - today) / DAY);
  return { label: days === 1 ? "tomorrow" : `in ${days} days`, color: "blue" };
};

export function TripsHome({
  trips,
  onNewTrip,
}: {
  trips: TripSummary[];
  onNewTrip: () => void;
}) {
  if (trips.length === 0) {
    return (
      <div className="max-w-prose">
        <RouteArt color="blue" className="mb-8 h-20 w-80 max-w-full" />
        <h1 className="text-title text-accent-text">Start a trip</h1>
        <p className="mt-2 text-ink-secondary">
          Name somewhere you are going, then build it up day by day. The plan becomes the record
          as you go, so there is nothing to write up afterwards.
        </p>
        <Button variant="primary" size="lg" className="mt-6" onClick={onNewTrip}>
          <Plus />
          New trip
        </Button>
      </div>
    );
  }

  return (
    <div>
      <div className="flex items-end justify-between gap-6">
        <div>
          <h1 className="text-title text-accent-text">Trips</h1>
          <p className="mt-1 text-ink-secondary">Soonest first. Past trips follow, then the undated ones.</p>
        </div>
        <RouteArt color="blue" className="h-16 w-64 shrink-0 max-md:hidden" />
      </div>

      {/* A container, so a row lays itself out by the room the list has: on a phone the
          facts go under the dates, from 32rem they sit at the row's end. */}
      <ul className="@container mt-7 grid gap-px overflow-hidden rounded-surface border border-hairline bg-hairline">
        {trips.map((trip, i) => (
          <li key={trip.id} className="animate-rise-in" style={{ animationDelay: `${Math.min(i, 8) * 40}ms`, animationFillMode: "both" }}>
            <Link href={tripPath(trip.id)} className="group flex w-full items-center gap-4 bg-surface-raised px-4 py-3.5 text-left transition-colors hover:bg-tint-hover">
              <IconTile icon={TRIP_ICON[tripLook(trip).icon]} color={tripLook(trip).color} className="transition-transform duration-(--duration-slow) ease-out-notion group-hover:scale-110 group-hover:-rotate-6" />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium text-ink">{trip.name}</span>
                <span className="tabular-nums mt-0.5 flex flex-wrap items-center gap-x-3 text-sm text-ink-secondary">
                  <span className="whitespace-nowrap">{range(trip)}</span>
                  {nights(trip) !== null && <span>{nights(trip)}</span>}
                </span>
                <span className="mt-1.5 flex flex-wrap gap-1.5 empty:hidden @lg:hidden">
                  <Facts trip={trip} />
                </span>
              </span>

              <span className="hidden shrink-0 items-center gap-1.5 @lg:flex">
                <Facts trip={trip} />
              </span>
              <ArrowRight className="size-4 shrink-0 text-ink-tertiary transition-transform group-hover:translate-x-0.5" />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

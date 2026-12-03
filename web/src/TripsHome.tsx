import { ArrowRight, Plus } from "lucide-react";
import type { TripSummary } from "./api.ts";
import { navigate } from "./routing.ts";
import { Button } from "@/ui/button.tsx";
import { Badge } from "@/ui/badge.tsx";
import { TRIP_ICON, tripLook } from "@/lib/trip-look.ts";
import { IconTile } from "@/components/icon-tile.tsx";
import { RouteArt } from "@/components/route-art.tsx";

const longDate = (iso: string): string =>
  new Date(`${iso}T00:00:00`).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

const range = (trip: TripSummary): string => {
  if (trip.startDate === null) return "No dates yet";
  if (trip.endDate === null) return longDate(trip.startDate);
  return `${longDate(trip.startDate)} – ${longDate(trip.endDate)}`;
};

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

      <ul className="mt-7 grid gap-px overflow-hidden rounded-surface border border-hairline bg-border">
        {trips.map((trip, i) => (
          <li key={trip.id} className="animate-rise-in" style={{ animationDelay: `${Math.min(i, 8) * 40}ms`, animationFillMode: "both" }}>
            <button
              type="button"
              onClick={() => navigate(`/trips/${trip.id}`)}
              className="group flex w-full items-center gap-4 bg-surface-raised px-4 py-3.5 text-left transition-colors hover:bg-tint-hover"
            >
              <IconTile icon={TRIP_ICON[tripLook(trip).icon]} color={tripLook(trip).color} className="transition-transform duration-200 ease-out-notion group-hover:scale-110 group-hover:-rotate-6" />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium text-ink">{trip.name}</span>
                <span className="numeric mt-0.5 flex flex-wrap items-center gap-x-3 text-sm text-ink-secondary">
                  <span>{range(trip)}</span>
                  {nights(trip) !== null && <span>{nights(trip)}</span>}
                </span>
              </span>

              {countdown(trip) !== null && <Badge color={countdown(trip)!.color}>{countdown(trip)!.label}</Badge>}
              {trip.status !== "planning" && <Badge color="gray">{trip.status}</Badge>}
              {trip.role === "owner" && <Badge color="blue">owner</Badge>}

              <ArrowRight className="size-4 shrink-0 text-ink-tertiary transition-transform group-hover:translate-x-0.5" />
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

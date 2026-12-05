import { useEffect, useMemo, useState } from "react";
import { CalendarDays, Home, Scale } from "lucide-react";
import { api, type Booking, type Day, type TripSummary } from "../api.ts";
import { navigate, tripPath } from "../routing.ts";
import { bookingKind } from "@/components/booking-kinds.ts";
import { dayLabel } from "@/components/day-parts.tsx";
import { SECTIONS } from "@/components/trip-sections.ts";
import { TRIP_ICON, tripLook } from "@/lib/trip-look.ts";
import { Spotlight, type SpotlightItem } from "@kujoforall/paper-ui";

/** Other words people use for a section, so "expenses" finds Money. */
const SECTION_WORDS: Record<string, string[]> = {
  days: ["itinerary", "plan", "schedule"],
  bookings: ["reservations", "hotels", "flights"],
  money: ["expenses", "spending", "costs", "splitwise"],
  photos: ["pictures", "gallery", "bento"],
  people: ["travellers", "members", "invite"],
};

type Entry = SpotlightItem & { href: string };

/**
 * The Spotlight over this app's pages: every trip and its sections, and the open
 * trip's days and bookings, which are loaded when it opens. With nothing typed the
 * open trip comes first, so its days are a couple of arrow presses away.
 */
export function JumpTo({ open, onOpenChange, trips, tripId }: { open: boolean; onOpenChange: (open: boolean) => void; trips: TripSummary[]; tripId: string | null }) {
  const [detail, setDetail] = useState<{ tripId: string; days: Day[]; bookings: Booking[] } | null>(null);

  // Fresh on every opening, so a day added a moment ago can be jumped to.
  useEffect(() => {
    if (!open || tripId === null) return;
    let live = true;
    Promise.all([api.days(tripId), api.bookings(tripId)])
      .then(([days, bookings]) => live && setDetail({ tripId, days, bookings }))
      .catch(() => live && setDetail(null));
    return () => {
      live = false;
    };
  }, [open, tripId]);

  const entries = useMemo(() => {
    const out: Entry[] = [];
    const current = trips.find((t) => t.id === tripId);
    const ordered = current === undefined ? trips : [current, ...trips.filter((t) => t !== current)];

    for (const trip of ordered) {
      const group = trip.name;
      out.push({ key: trip.id, label: trip.name, hint: "Trip", group, icon: TRIP_ICON[tripLook(trip).icon], href: tripPath(trip.id) });
      for (const section of SECTIONS) {
        out.push({ key: `${trip.id}/${section.value}`, label: section.label, group, icon: section.icon, keywords: SECTION_WORDS[section.value], href: tripPath(trip.id, section.value) });
        if (section.value === "money") {
          out.push({ key: `${trip.id}/settle`, label: "Settle up", group, icon: Scale, keywords: ["balances", "owe", "pay back"], href: tripPath(trip.id, "money", "settle") });
        }
      }
      if (detail !== null && detail.tripId === trip.id) {
        for (const day of detail.days) {
          const areas = day.locations.map((l) => l.name);
          out.push({
            key: day.id,
            label: dayLabel(day),
            hint: [`Day ${day.dayNumber}`, ...areas].join(" · "),
            group,
            icon: CalendarDays,
            // What is planned that day finds it too: "senso-ji" lands on the day it is on.
            keywords: day.entries.map((e) => e.title),
            href: tripPath(trip.id, "days", day.id),
          });
        }
        for (const booking of detail.bookings) {
          const kind = bookingKind(booking.kind);
          out.push({
            key: booking.id,
            label: booking.title,
            hint: kind.label,
            group,
            icon: kind.icon,
            keywords: [booking.provider, booking.confirmationCode].filter((w): w is string => w !== null),
            href: tripPath(trip.id, "bookings", booking.id),
          });
        }
      }
    }
    out.push({ key: "home", label: "All trips", group: "Everywhere", icon: Home, keywords: ["home"], href: "/" });
    return out;
  }, [trips, tripId, detail]);

  return <Spotlight open={open} onOpenChange={onOpenChange} items={entries} onPick={(item) => navigate((item as Entry).href)} placeholder="Jump to a trip, a day, a booking…" />;
}

import { BedDouble, CalendarCheck, Plane, type LucideIcon } from "lucide-react";
import type { Booking, BookingKind } from "../api.ts";
import { type TagColor } from "@kujoforall/paper-ui";

/* What each kind of booking looks like and is called, everywhere one is drawn. */
export const BOOKING_KINDS: { value: BookingKind; label: string; plural: string; icon: LucideIcon; color: TagColor }[] = [
  { value: "lodging", label: "Stay", plural: "Stays", icon: BedDouble, color: "purple" },
  { value: "transit", label: "Travel", plural: "Travel", icon: Plane, color: "blue" },
  { value: "event", label: "Booked ahead", plural: "Booked ahead", icon: CalendarCheck, color: "pink" },
];

export const bookingKind = (kind: BookingKind) => BOOKING_KINDS.find((k) => k.value === kind) ?? BOOKING_KINDS[0]!;

const stamp = (iso: string): string => new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

/** "12 Apr, 15:00 – 15 Apr, 11:00", or just the start when it has no end. */
export const when = (booking: Pick<Booking, "startsAt" | "endsAt">): string => {
  if (booking.endsAt === null) return stamp(booking.startsAt);
  const sameDay = booking.startsAt.slice(0, 10) === booking.endsAt.slice(0, 10);
  const end = sameDay ? new Date(booking.endsAt).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" }) : stamp(booking.endsAt);
  return `${stamp(booking.startsAt)} – ${end}`;
};

/** Nights paid for, from the booking's own range. */
export const nightsBooked = (booking: Booking): number | null => {
  if (booking.kind !== "lodging" || booking.endsAt === null) return null;
  const count = Math.round((new Date(booking.endsAt).getTime() - new Date(booking.startsAt).getTime()) / 86_400_000);
  return count < 1 ? null : count;
};

/** An instant as the local `YYYY-MM-DDTHH:MM` the date-and-time picker holds. */
export const toLocalInput = (iso: string): string => {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

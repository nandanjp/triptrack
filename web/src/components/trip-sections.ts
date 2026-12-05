import { CalendarDays, Camera, Ticket, Users, Wallet, type LucideIcon } from "lucide-react";
import type { TripSection } from "../routing.ts";
import { type TagColor } from "@kujoforall/paper-ui";

/* A trip's sections, in the order they are offered, wherever they are listed. */
export const SECTIONS: { value: TripSection; label: string; icon: LucideIcon; color: TagColor }[] = [
  { value: "days", label: "Days", icon: CalendarDays, color: "orange" },
  { value: "bookings", label: "Bookings", icon: Ticket, color: "purple" },
  { value: "money", label: "Money", icon: Wallet, color: "green" },
  { value: "photos", label: "Photos", icon: Camera, color: "pink" },
  { value: "people", label: "People", icon: Users, color: "blue" },
];

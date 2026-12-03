import {
  Backpack,
  Building2,
  Camera,
  Car,
  Heart,
  Landmark,
  Map,
  Mountain,
  Plane,
  Ship,
  Snowflake,
  Sun,
  Tent,
  TrainFront,
  TreePalm,
  Utensils,
  type LucideIcon,
} from "lucide-react";
import { defaultTripColor, type TripColor, type TripCover, type TripIcon } from "../../../src/trips/look.ts";

export const TRIP_ICON: Record<TripIcon, LucideIcon> = {
  map: Map,
  plane: Plane,
  train: TrainFront,
  car: Car,
  ship: Ship,
  backpack: Backpack,
  tent: Tent,
  mountain: Mountain,
  palm: TreePalm,
  snowflake: Snowflake,
  sun: Sun,
  city: Building2,
  landmark: Landmark,
  food: Utensils,
  camera: Camera,
  heart: Heart,
};

export type TripLook = { color: TripColor; icon: TripIcon; cover: TripCover };

/** How a trip is drawn wherever it appears: what its owner chose, or the defaults until they do. */
export function tripLook(trip: { id: string; color: TripColor | null; icon: TripIcon | null; cover: TripCover | null }): TripLook {
  return { color: trip.color ?? defaultTripColor(trip.id), icon: trip.icon ?? "map", cover: trip.cover ?? "route" };
}

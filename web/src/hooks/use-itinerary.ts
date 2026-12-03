import { useCallback, useEffect, useState } from "react";
import { api, type Booking, type Day, type ItineraryLocation, type Photo } from "../api.ts";

export type Itinerary = {
  days: Day[];
  locations: ItineraryLocation[];
  bookings: Booking[];
  photos: Photo[];
};

/**
 * Everything a page about days draws from, loaded together so a day's lodging
 * menu and its photos agree with the day they are on. Null until the first load.
 */
export function useItinerary(tripId: string, version: number) {
  const [data, setData] = useState<Itinerary | null>(null);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(() => {
    Promise.all([api.days(tripId), api.locations(tripId), api.bookings(tripId), api.photos(tripId)])
      .then(([days, locations, bookings, photos]) => setData({ days, locations, bookings, photos }))
      .catch((e: unknown) => setError(e instanceof Error ? e.message : String(e)));
  }, [tripId]);

  useEffect(reload, [reload, version]);

  return { data, error, setError, reload };
}

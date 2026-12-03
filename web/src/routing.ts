import { createContext, createElement, useContext, useEffect, useState, type AnchorHTMLAttributes, type MouseEvent } from "react";

/**
 * A handful of path shapes do not justify a router dependency. History is driven
 * directly; `navigate` is exported so links and redirects share one path.
 */
export function usePath(): string {
  const [path, setPath] = useState(window.location.pathname);

  useEffect(() => {
    const onPop = () => setPath(window.location.pathname);
    window.addEventListener("popstate", onPop);
    window.addEventListener("triptrack:navigate", onPop);
    return () => {
      window.removeEventListener("popstate", onPop);
      window.removeEventListener("triptrack:navigate", onPop);
    };
  }, []);

  return path;
}

export function navigate(path: string, { replace = false }: { replace?: boolean } = {}): void {
  if (replace) window.history.replaceState({}, "", path);
  else window.history.pushState({}, "", path);
  window.dispatchEvent(new Event("triptrack:navigate"));
}

/**
 * A real `<a href>`, so a page can be opened in a new tab or have its address
 * copied, that moves within the app on an ordinary click.
 */
export function Link({ href, onClick, ...props }: AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) {
  return createElement("a", {
    href,
    ...props,
    onClick: (event: MouseEvent<HTMLAnchorElement>) => {
      onClick?.(event);
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      navigate(href);
    },
  });
}

export const TRIP_SECTIONS = ["days", "bookings", "money", "photos", "people"] as const;
export type TripSection = (typeof TRIP_SECTIONS)[number];

/** Where in a trip a path points. `item` is a day or booking id, or the money view. */
export type TripRoute = { tripId: string; section: TripSection; item: string | null };

/**
 * `/trips/:id` is the days, so a trip opens on its itinerary.
 * `/trips/:id/days/:dayId`, `/trips/:id/bookings/:bookingId` and
 * `/trips/:id/money/settle` go one level further.
 */
export function parseTripPath(path: string): TripRoute | null {
  const [, trips, tripId, section = "days", item = null] = path.split("/");
  if (trips !== "trips" || tripId === undefined || tripId === "") return null;
  if (!(TRIP_SECTIONS as readonly string[]).includes(section)) return { tripId, section: "days", item: null };
  return { tripId, section: section as TripSection, item: item === "" ? null : item };
}

export const tripPath = (tripId: string, section: TripSection = "days", item?: string): string =>
  section === "days" && item === undefined ? `/trips/${tripId}` : `/trips/${tripId}/${section}${item === undefined ? "" : `/${item}`}`;

/** One step of the trail in the top bar. Without `href` it is where you are. */
export type Crumb = { label: string; href?: string };

export const CrumbsContext = createContext<(crumbs: Crumb[]) => void>(() => {});

/** Puts a page's trail in the top bar for as long as the page is showing. */
export function useCrumbs(crumbs: Crumb[]): void {
  const set = useContext(CrumbsContext);
  const key = JSON.stringify(crumbs);
  useEffect(() => {
    set(JSON.parse(key) as Crumb[]);
  }, [set, key]);
}

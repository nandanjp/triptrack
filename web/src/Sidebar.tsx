import { ChevronsLeft, LogOut, Plus } from "lucide-react";
import { type Account, type TripSummary } from "./api.ts";
import { navigate, tripPath, type TripRoute } from "./routing.ts";
import { SECTIONS } from "@/components/trip-sections.ts";
import { cn } from "@/lib/utils.ts";
import { TRIP_ICON, tripLook } from "@/lib/trip-look.ts";
import { ColourPicker } from "@/components/colour-picker.tsx";
import { Button } from "@/ui/button.tsx";
import { Tooltip } from "@/ui/tooltip.tsx";

/** Short form, because the sidebar is narrow: "12 Apr" beats "2027-04-12". */
const shortDate = (iso: string): string => new Date(`${iso}T00:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short" });

const ROW = "flex h-7.5 w-full items-center gap-1.5 rounded-control px-2 text-left text-sm font-medium transition-colors duration-100";

export function Sidebar({
  account,
  trips,
  route,
  onNewTrip,
  onSignOut,
  onNavigate,
  onClose,
}: {
  account: Account;
  trips: TripSummary[];
  /** Where the address points, so the open trip shows its sections. */
  route: TripRoute | null;
  onNewTrip: () => void;
  onSignOut: () => void;
  onNavigate?: () => void;
  onClose?: () => void;
}) {
  const go = (path: string) => {
    navigate(path);
    onNavigate?.();
  };

  return (
    <nav aria-label="Trips" className="group/sidebar flex h-full w-full flex-col bg-surface-sunken shadow-[inset_-1px_0_0_var(--hairline)]">
      <div className="flex h-11 shrink-0 items-center gap-2 pr-2 pl-3">
        <button type="button" onClick={() => go("/")} className="flex min-w-0 flex-1 items-center gap-2 rounded-control text-left">
          <span className="flex size-5 shrink-0 items-center justify-center rounded-control bg-accent-tint text-caption font-semibold text-accent-text">T</span>
          <span className="truncate text-sm font-semibold">triptrack</span>
        </button>
        {onClose && (
          <Tooltip content="Close sidebar" shortcut="⌘\" side="bottom">
            <Button variant="ghost" size="icon-sm" aria-label="Close sidebar" onClick={onClose} className="text-ink-secondary opacity-0 transition-opacity duration-100 group-hover/sidebar:opacity-100 focus-visible:opacity-100 max-md:opacity-100">
              <ChevronsLeft />
            </Button>
          </Tooltip>
        )}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-1 pb-6">
        <div className="group/section mt-1 flex items-center pr-1 pb-1 pl-2">
          <h2 className="min-w-0 flex-1 truncate text-caption font-medium text-accent-text/80">Trips</h2>
          <Tooltip content="New trip" side="right">
            <button
              type="button"
              aria-label="New trip"
              onClick={() => {
                onNewTrip();
                onNavigate?.();
              }}
              className="flex size-5 items-center justify-center rounded-[0.1875rem] text-ink-tertiary opacity-0 transition-opacity duration-100 group-hover/section:opacity-100 hover:bg-tint-active hover:text-ink focus-visible:opacity-100 max-md:opacity-100"
            >
              <Plus className="size-3.5" />
            </button>
          </Tooltip>
        </div>

        {trips.length === 0 ? (
          <p className="px-2 py-1 font-hand text-lg text-ink-tertiary">no trips yet</p>
        ) : (
          <ul className="flex flex-col gap-px">
            {trips.map((trip) => {
              const open = trip.id === route?.tripId;
              const look = tripLook(trip);
              const Icon = TRIP_ICON[look.icon];
              return (
                <li key={trip.id}>
                  <button type="button" aria-current={open ? "true" : undefined} onClick={() => go(tripPath(trip.id))} className={cn(ROW, open ? "text-ink" : "text-ink-secondary hover:bg-tint-hover")}>
                    <span className="flex size-5 shrink-0 items-center justify-center">
                      <Icon className="size-4" style={{ color: `var(--tag-${look.color}-ink)` }} />
                    </span>
                    <span className="min-w-0 flex-1 truncate">{trip.name}</span>
                    {trip.startDate !== null && <span className="numeric shrink-0 text-caption font-normal text-ink-tertiary">{shortDate(trip.startDate)}</span>}
                  </button>
                  {/* The open trip's sections, nested under it as a page's sub-pages are. */}
                  {open && (
                    <ul className="mt-px flex animate-rise-in flex-col gap-px">
                      {SECTIONS.map((section) => {
                        const here = route.section === section.value;
                        return (
                          <li key={section.value}>
                            <button
                              type="button"
                              aria-current={here ? "page" : undefined}
                              onClick={() => go(tripPath(trip.id, section.value))}
                              className={cn(ROW, "pl-7", here ? "bg-accent-tint text-accent-text" : "text-ink-secondary hover:bg-tint-hover")}
                            >
                              <span className="flex size-5 shrink-0 items-center justify-center">
                                <section.icon className="size-4" style={{ color: `var(--tag-${section.color}-ink)` }} />
                              </span>
                              <span className="min-w-0 flex-1 truncate">{section.label}</span>
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <div className="shrink-0 p-1 shadow-[inset_0_1px_0_var(--hairline)]">
        <ColourPicker />
        <button type="button" onClick={onSignOut} title={account.email} className={cn(ROW, "gap-2 text-ink-secondary hover:bg-tint-hover")}>
          <span className="flex size-5 shrink-0 items-center justify-center">
            <LogOut className="size-4" />
          </span>
          <span className="min-w-0 flex-1 truncate">Sign out</span>
          <span className="max-w-28 truncate text-caption font-normal text-ink-tertiary">{account.email}</span>
        </button>
      </div>
    </nav>
  );
}

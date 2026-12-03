import { useCallback, useEffect, useState } from "react";
import { CalendarDays, ChevronLeft, Coins, Link2, MoreHorizontal, Palette, Pencil, type LucideIcon } from "lucide-react";
import { SECTIONS } from "@/components/trip-sections.ts";
import { api, photoUrl, type TripDetail as Trip } from "./api.ts";
import { BookingPage } from "./BookingPage.tsx";
import { Bookings } from "./Bookings.tsx";
import { DayPage } from "./DayPage.tsx";
import { EditTripDialog } from "./EditTripDialog.tsx";
import { Expenses } from "./Expenses.tsx";
import { Itinerary } from "./Itinerary.tsx";
import { People } from "./People.tsx";
import { Photos } from "./Photos.tsx";
import { Settlement } from "./Settlement.tsx";
import { ShareDialog } from "./ShareDialog.tsx";
import { Link, navigate, tripPath, useCrumbs, type Crumb, type TripRoute, type TripSection } from "./routing.ts";
import { cn } from "@/lib/utils.ts";
import { Button } from "@/ui/button.tsx";
import { Badge } from "@/ui/badge.tsx";
import { tripLook } from "@/lib/trip-look.ts";
import { TripCover } from "@/components/trip-cover.tsx";
import { TripLookDialog } from "./TripLookDialog.tsx";
import { AvatarStack } from "@/components/avatar.tsx";
import { ConfirmDialog, type Confirmation } from "@/components/confirm-dialog.tsx";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/ui/dropdown-menu.tsx";
import { PagePlaceholder } from "@/components/placeholders.tsx";

const longDate = (iso: string): string =>
  new Date(`${iso}T00:00:00`).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

/** Settling up is a view of Money with an address of its own. */
const SETTLE = "settle";

/**
 * A trip, and whichever of its pages the address names. The trip itself is
 * loaded here once; each page loads what it shows. A section's own page wears
 * the trip's cover and the row of sections; a single day or booking is a page
 * of its own, and the trail in the top bar leads back.
 */
export function TripLayout({ route, fresh, onTripChanged }: { route: TripRoute; fresh: boolean; onTripChanged: () => void }) {
  const { tripId, section, item } = route;
  const [trip, setTrip] = useState<Trip | null>(null);
  const [error, setError] = useState<string | null>(null);
  /** Bumped when a change in one tab alters what another one shows. */
  const [version, setVersion] = useState(0);
  const bump = useCallback(() => setVersion((v) => v + 1), []);
  const [shareOpen, setShareOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [lookOpen, setLookOpen] = useState(false);
  const [confirming, setConfirming] = useState<Confirmation | null>(null);

  // Sections used to be tabs named in the hash. A link saved then still lands on the same one.
  useEffect(() => {
    const hash = window.location.hash.slice(1);
    if (SECTIONS.some((s) => s.value === hash)) navigate(tripPath(tripId, hash as TripSection), { replace: true });
  }, [tripId]);

  const load = useCallback(() => {
    api
      .trip(tripId)
      .then(setTrip)
      .catch((e: unknown) => setError(e instanceof Error ? e.message : String(e)));
  }, [tripId]);

  useEffect(load, [load, version]);

  if (error !== null && trip === null) {
    return (
      <div className="max-w-prose">
        <h1 className="text-h1 text-ink">This trip is not available</h1>
        <p className="mt-2 text-ink-secondary">{error}</p>
        <Button variant="secondary" className="mt-5" onClick={() => navigate("/")}>
          <ChevronLeft />
          All trips
        </Button>
      </div>
    );
  }

  if (trip === null) return <PagePlaceholder />;

  if (section === "days" && item !== null) {
    return <DayPage key={item} tripId={trip.id} tripName={trip.name} dayId={item} participants={trip.participants} myParticipantId={trip.myParticipantId} startDate={trip.startDate} version={version} onChange={bump} />;
  }
  if (section === "bookings" && item !== null) {
    return <BookingPage key={item} tripId={trip.id} tripName={trip.name} bookingId={item} participants={trip.participants} myParticipantId={trip.myParticipantId} startDate={trip.startDate} version={version} onChange={bump} />;
  }

  const isOwner = trip.role === "owner";
  const dates =
    trip.startDate === null
      ? "No dates yet"
      : trip.endDate === null
        ? longDate(trip.startDate)
        : `${longDate(trip.startDate)} – ${longDate(trip.endDate)}`;
  const here = SECTIONS.find((s) => s.value === section)!;

  return (
    <div>
      <Crumbs
        crumbs={[
          { label: "Trips", href: "/" },
          { label: trip.name, href: tripPath(trip.id) },
          ...(section === "money" && item === SETTLE ? [{ label: "Money", href: tripPath(trip.id, "money") }, { label: "Settle up" }] : [{ label: here.label }]),
        ]}
      />
      <TripCover look={tripLook(trip)} photo={trip.coverPhotoId === null ? undefined : photoUrl(trip.id, trip.coverPhotoId, "display")} className="group/cover -mt-4">
        {isOwner && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setLookOpen(true)}
            // A finger cannot hover, so on a phone it is always there. Over a picture it
            // sits on a backing of its own, to be read whatever the picture is.
            className={cn(
              "opacity-0 transition-opacity group-hover/cover:opacity-100 focus-visible:opacity-100 max-md:opacity-100",
              trip.coverPhotoId !== null && "bg-surface/85 backdrop-blur-sm hover:bg-surface",
            )}
          >
            <Palette />
            Change look
          </Button>
        )}
      </TripCover>

      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-title text-balance break-words text-accent-text">{trip.name}</h1>
          <p className="numeric mt-2 flex flex-wrap items-center gap-x-4 gap-y-2 text-ink-secondary">
            <span className="flex items-center gap-1.5">
              <CalendarDays className="size-4 text-tag-blue-ink" />
              {dates}
            </span>
            <span className="flex items-center gap-1.5">
              <Coins className="size-4 text-tag-green-ink" />
              {trip.homeCurrency}
            </span>
            <AvatarStack names={trip.participants.map((p) => p.displayName)} size="sm" />
            {trip.status !== "planning" && <Badge color="gray">{trip.status}</Badge>}
            {trip.share !== null && (
              <Badge color="blue">
                <Link2 />
                shared
              </Badge>
            )}
          </p>
        </div>

        {isOwner && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" aria-label="Trip options">
                <MoreHorizontal />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onSelect={() => setEditOpen(true)}>
                <Pencil />
                Edit trip
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => setLookOpen(true)}>
                <Palette />
                Change look
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => setShareOpen(true)}>
                <Link2 />
                {trip.share === null ? "Share itinerary" : "Sharing settings"}
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                danger
                onSelect={() =>
                  setConfirming({
                    title: `Delete ${trip.name}?`,
                    description: "Its days, plans, bookings and expenses go with it, for everyone on the trip. This cannot be undone.",
                    label: "Delete trip",
                    run: () =>
                      api.deleteTrip(trip.id).then(() => {
                        onTripChanged();
                        navigate("/");
                      }),
                  })
                }
              >
                Delete trip
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>

      <ShareDialog tripId={trip.id} share={trip.share} open={shareOpen} onOpenChange={setShareOpen} onChange={bump} />

      <EditTripDialog
        trip={trip}
        open={editOpen}
        onOpenChange={setEditOpen}
        onSaved={() => {
          bump();
          onTripChanged();
        }}
      />

      <TripLookDialog
        trip={trip}
        open={lookOpen}
        onOpenChange={setLookOpen}
        onSaved={() => {
          bump();
          onTripChanged();
        }}
      />

      <ConfirmDialog request={confirming} onClose={() => setConfirming(null)} />

      <SectionNav
        className="mt-7"
        label="Trip sections"
        current={section}
        links={SECTIONS.map((s) => ({ value: s.value, label: s.label, icon: s.icon, href: tripPath(trip.id, s.value) }))}
      />

      {/* Keyed by section, so each one rises in as it is opened. */}
      <div key={section} className="animate-rise-in pt-6">
        {section === "days" && (
          <Itinerary tripId={trip.id} participants={trip.participants} startDate={trip.startDate} endDate={trip.endDate} guide={fresh} version={version} onChange={bump} />
        )}

        {section === "bookings" && <Bookings tripId={trip.id} startDate={trip.startDate} version={version} onChange={bump} />}

        {section === "money" && (
          <div className="grid gap-6">
            <SectionNav
              label="Money"
              quiet
              current={item === SETTLE ? SETTLE : "spending"}
              links={[
                { value: "spending", label: "Spending", href: tripPath(trip.id, "money") },
                { value: SETTLE, label: "Settle up", href: tripPath(trip.id, "money", SETTLE) },
              ]}
            />
            {item === SETTLE ? (
              <Settlement tripId={trip.id} isOwner={isOwner} version={version} onChange={bump} />
            ) : (
              <Expenses tripId={trip.id} participants={trip.participants} myParticipantId={trip.myParticipantId} version={version} onChange={bump} />
            )}
          </div>
        )}

        {section === "photos" && <Photos tripId={trip.id} version={version} onChange={bump} />}

        {section === "people" && <People tripId={trip.id} participants={trip.participants} myParticipantId={trip.myParticipantId} isOwner={isOwner} onChange={bump} />}
      </div>
    </div>
  );
}

function Crumbs({ crumbs }: { crumbs: Crumb[] }) {
  useCrumbs(crumbs);
  return null;
}

/**
 * The row of a trip's sections, or of the views inside one, as links: each is
 * an address of its own, so it can be opened in a new tab or sent to someone.
 * Quiet, it is a smaller row of words for the views inside a section.
 */
function SectionNav({
  links,
  current,
  label,
  quiet = false,
  className,
}: {
  links: { value: string; label: string; href: string; icon?: LucideIcon }[];
  current: string;
  label: string;
  quiet?: boolean;
  className?: string;
}) {
  return (
    <nav aria-label={label} className={cn("flex gap-1 overflow-x-auto [scrollbar-width:none]", !quiet && "shadow-[inset_0_-1px_0_var(--hairline)] max-sm:[&_svg]:hidden", className)}>
      {links.map((link) => {
        const chosen = link.value === current;
        return (
          <Link
            key={link.value}
            href={link.href}
            aria-current={chosen ? "page" : undefined}
            className={cn(
              "relative flex shrink-0 items-center gap-1.5 rounded-control text-sm font-medium transition-colors duration-100 [&_svg]:size-4",
              quiet ? "h-7 px-2.5" : "h-9 px-2.5",
              chosen ? (quiet ? "bg-tint-active text-ink" : "text-ink") : "text-ink-secondary hover:bg-tint-hover hover:text-ink",
            )}
          >
            {link.icon !== undefined && <link.icon />}
            {link.label}
            {chosen && !quiet && <span aria-hidden className="absolute inset-x-1 bottom-0 h-0.5 rounded-full bg-accent" />}
          </Link>
        );
      })}
    </nav>
  );
}

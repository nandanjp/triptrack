import { useCallback, useEffect, useState } from "react";
import { CalendarDays, Camera, ChevronLeft, Coins, Link2, MoreHorizontal, Palette, Pencil, Ticket, Users, Wallet } from "lucide-react";
import { api, type TripDetail as Trip } from "./api.ts";
import { Bookings } from "./Bookings.tsx";
import { EditTripDialog } from "./EditTripDialog.tsx";
import { Expenses } from "./Expenses.tsx";
import { Itinerary } from "./Itinerary.tsx";
import { People } from "./People.tsx";
import { Photos } from "./Photos.tsx";
import { Settlement } from "./Settlement.tsx";
import { ShareDialog } from "./ShareDialog.tsx";
import { navigate } from "./routing.ts";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/ui/tabs.tsx";
import { PagePlaceholder } from "@/components/placeholders.tsx";

const longDate = (iso: string): string =>
  new Date(`${iso}T00:00:00`).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

const TABS = ["days", "bookings", "money", "photos", "people"];

export function TripDetail({ tripId, fresh, onTripChanged }: { tripId: string; fresh: boolean; onTripChanged: () => void }) {
  const [trip, setTrip] = useState<Trip | null>(null);
  const [error, setError] = useState<string | null>(null);
  /** Bumped when a change in one tab alters what another one shows. */
  const [version, setVersion] = useState(0);
  const bump = useCallback(() => setVersion((v) => v + 1), []);
  const [shareOpen, setShareOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [lookOpen, setLookOpen] = useState(false);
  const [confirming, setConfirming] = useState<Confirmation | null>(null);
  // The tab lives in the hash, so a reload or a pasted link lands on the same one.
  const [tab, setTab] = useState(() => {
    const fromHash = window.location.hash.slice(1);
    return TABS.includes(fromHash) ? fromHash : "days";
  });
  const showTab = (next: string) => {
    setTab(next);
    window.history.replaceState(null, "", next === "days" ? window.location.pathname : `#${next}`);
  };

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

  const isOwner = trip.role === "owner";
  const dates =
    trip.startDate === null
      ? "No dates yet"
      : trip.endDate === null
        ? longDate(trip.startDate)
        : `${longDate(trip.startDate)} – ${longDate(trip.endDate)}`;


  return (
    <div>
      <TripCover look={tripLook(trip)} className="group/cover -mt-4">
        {isOwner && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setLookOpen(true)}
            // A finger cannot hover, so on a phone it is always there.
            className="opacity-0 transition-opacity group-hover/cover:opacity-100 focus-visible:opacity-100 max-md:opacity-100"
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
                    description:
                      "Its days, plans, bookings and expenses go with it, for everyone on the trip. This cannot be undone.",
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

      <ShareDialog
        tripId={trip.id}
        share={trip.share}
        open={shareOpen}
        onOpenChange={setShareOpen}
        onChange={bump}
      />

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

      <Tabs value={tab} onValueChange={showTab} className="mt-7">
        {/* Five tabs do not fit a phone with their icons, and do without. */}
        <TabsList className="max-sm:[&_svg]:hidden">
          <TabsTrigger value="days">
            <CalendarDays />
            Days
          </TabsTrigger>
          <TabsTrigger value="bookings">
            <Ticket />
            Bookings
          </TabsTrigger>
          <TabsTrigger value="money">
            <Wallet />
            Money
          </TabsTrigger>
          <TabsTrigger value="photos">
            <Camera />
            Photos
          </TabsTrigger>
          <TabsTrigger value="people">
            <Users />
            People
          </TabsTrigger>
        </TabsList>

        <TabsContent className="pt-6" value="days">
          <Itinerary
            tripId={trip.id}
            participants={trip.participants}
            startDate={trip.startDate}
            endDate={trip.endDate}
            guide={fresh}
            version={version}
            onChange={bump}
          />
        </TabsContent>

        <TabsContent className="pt-6" value="bookings">
          <Bookings tripId={trip.id} startDate={trip.startDate} version={version} onChange={bump} />
        </TabsContent>

        <TabsContent className="pt-6" value="money">
          <div className="grid gap-8">
            <Expenses
              tripId={trip.id}
              participants={trip.participants}
              myParticipantId={trip.myParticipantId}
              version={version}
              onChange={bump}
            />
            <Settlement tripId={trip.id} isOwner={isOwner} version={version} onChange={bump} />
          </div>
        </TabsContent>

        <TabsContent className="pt-6" value="photos">
          <Photos tripId={trip.id} version={version} onChange={bump} />
        </TabsContent>

        <TabsContent className="pt-6" value="people">
          <People
            tripId={trip.id}
            participants={trip.participants}
            myParticipantId={trip.myParticipantId}
            isOwner={isOwner}
            onChange={bump}
          />
        </TabsContent>
      </Tabs>
    </div>
  );
}

import { LogOut, Plus } from "lucide-react";
import { type Account, type TripSummary } from "./api.ts";
import { Link, tripPath, type TripRoute } from "./routing.ts";
import { SECTIONS } from "@/components/trip-sections.ts";
import { TRIP_ICON, tripLook } from "@/lib/trip-look.ts";
import {
  AccentPicker,
  Sidebar as KitSidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupAction,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
} from "@kujoforall/paper-ui";

/** Short form, because the sidebar is narrow: "12 Apr" beats "2027-04-12". */
const shortDate = (iso: string): string => new Date(`${iso}T00:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short" });

/* The kit's sidebar: the trips, each in the colour and icon its owner chose, and the
   open trip's sections nested under it as a page's sub-pages are. A column on a wide
   screen that ⌘\ folds away, a drawer on a phone that closes once a page is chosen. */
export function Sidebar({ account, trips, loaded, route, onNewTrip, onSignOut }: { account: Account; trips: TripSummary[]; loaded: boolean; route: TripRoute | null; onNewTrip: () => void; onSignOut: () => void }) {
  return (
    <KitSidebar label="Trips">
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton asChild tooltip="triptrack">
              <Link href="/">
                <span className="flex size-5 shrink-0 items-center justify-center rounded-control bg-accent-tint text-caption font-semibold text-accent-text">T</span>
                <span className="truncate font-semibold text-ink">triptrack</span>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Trips</SidebarGroupLabel>
          <SidebarGroupAction aria-label="New trip" onClick={onNewTrip}>
            <Plus />
          </SidebarGroupAction>
          <SidebarGroupContent>
            {!loaded ? null : trips.length === 0 ? (
              <p className="px-2 py-1 font-hand text-lg text-ink-tertiary">no trips yet</p>
            ) : (
              <SidebarMenu>
                {trips.map((trip) => {
                  const open = trip.id === route?.tripId;
                  const look = tripLook(trip);
                  const Icon = TRIP_ICON[look.icon];
                  return (
                    <SidebarMenuItem key={trip.id}>
                      <SidebarMenuButton asChild tooltip={trip.name} aria-current={open ? "true" : undefined}>
                        <Link href={tripPath(trip.id)}>
                          <Icon style={{ color: `var(--tag-${look.color}-ink)` }} />
                          <span>{trip.name}</span>
                        </Link>
                      </SidebarMenuButton>
                      {trip.startDate !== null && <SidebarMenuBadge className="tabular-nums">{shortDate(trip.startDate)}</SidebarMenuBadge>}
                      {open && (
                        <SidebarMenuSub className="animate-rise-in">
                          {SECTIONS.map((section) => (
                            <SidebarMenuSubItem key={section.value}>
                              <SidebarMenuSubButton asChild isActive={route.section === section.value}>
                                <Link href={tripPath(trip.id, section.value)} aria-current={route.section === section.value ? "page" : undefined}>
                                  <section.icon style={{ color: `var(--tag-${section.color}-ink)` }} />
                                  <span>{section.label}</span>
                                </Link>
                              </SidebarMenuSubButton>
                            </SidebarMenuSubItem>
                          ))}
                        </SidebarMenuSub>
                      )}
                    </SidebarMenuItem>
                  );
                })}
              </SidebarMenu>
            )}
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter>
        <AccentPicker />
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton tooltip="Sign out" onClick={onSignOut}>
              <LogOut />
              <span>Sign out</span>
            </SidebarMenuButton>
            <SidebarMenuBadge className="max-w-28 truncate max-md:hidden">{account.email}</SidebarMenuBadge>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </KitSidebar>
  );
}

import { useCallback, useEffect, useState } from "react";
import { Plus, Search } from "lucide-react";
import { api, type Account, type TripSummary } from "./api.ts";
import { AuthScreen } from "./AuthScreen.tsx";
import { InvitePage } from "./InvitePage.tsx";
import { Landing } from "./Landing.tsx";
import { NewTripDialog } from "./NewTripDialog.tsx";
import { SharedTrip } from "./SharedTrip.tsx";
import { Sidebar } from "./Sidebar.tsx";
import { TripLayout } from "./TripLayout.tsx";
import { TripsHome } from "./TripsHome.tsx";
import { CrumbsContext, Link, navigate, parseTripPath, tripPath, usePath, type Crumb } from "./routing.ts";
import { JumpTo } from "@/components/jump-to.tsx";
import { Breadcrumbs, Button, HeaderBar, SidebarInset, SidebarProvider, SidebarTrigger, Spinner, ThemeToggle, Tooltip, useSpotlightShortcut, useToast } from "@kujoforall/paper-ui";
import { Deferred } from "@/components/loading.tsx";

export function App() {
  const [account, setAccount] = useState<Account | null>(null);
  const [checked, setChecked] = useState(false);
  const [trips, setTrips] = useState<TripSummary[]>([]);
  /** Whether `trips` has been loaded: until then an empty list is not "no trips", and the
      first-run page would flash before the list arrived. */
  const [tripsLoaded, setTripsLoaded] = useState(false);
  const [newTripOpen, setNewTripOpen] = useState(false);
  /** The trip made a moment ago in this window: it opens on the first-day walkthrough. */
  const [fresh, setFresh] = useState<string | null>(null);
  const [jumpOpen, setJumpOpen] = useState(false);
  // Signed out there is nowhere to jump to.
  useSpotlightShortcut(() => account !== null && setJumpOpen((o) => !o));
  const path = usePath();
  /** The trail a page put in the top bar, and the address it was put there for. */
  const [trail, setTrail] = useState<{ path: string; crumbs: Crumb[] } | null>(null);
  const setCrumbs = useCallback((crumbs: Crumb[]) => setTrail({ path: window.location.pathname, crumbs }), []);

  // A new page starts at its top, as one loaded fresh would. A block body, not an
  // expression: Chrome's scrollTo now returns a promise, and an effect that
  // returns one has React call it as a cleanup on the next page, which throws.
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [path]);

  const toast = useToast();
  const loadTrips = useCallback(() => {
    api
      .trips()
      .then((list) => {
        setTrips(list);
        setTripsLoaded(true);
      })
      .catch(() => toast({ tone: "error", message: "Your trips could not be loaded.", action: { label: "Try again", onAction: () => loadTrips() } }));
  }, [toast]);

  /** Into the app with the trips already in hand, so it opens on the list rather than
      on the first-run page for the moment the list took to load. If they cannot be
      loaded it opens anyway, and loadTrips says so with a way to try again. */
  const enter = useCallback(
    async (me: Account) => {
      const list = await api.trips().catch(() => null);
      setAccount(me);
      if (list === null) loadTrips();
      else {
        setTrips(list);
        setTripsLoaded(true);
      }
    },
    [loadTrips],
  );

  useEffect(() => {
    // A 401 here is the ordinary signed-out case, not an error to surface.
    api
      .me()
      .then(enter, () => setAccount(null))
      .finally(() => setChecked(true));
  }, [enter]);

  const shareToken = path.startsWith("/s/") ? path.slice("/s/".length) : null;
  const inviteToken = path.startsWith("/invite/") ? path.slice("/invite/".length) : null;

  // Public, and ahead of the auth gate: the whole point is that a reader
  // needs no account.
  if (shareToken !== null) return <SharedTrip token={shareToken} />;
  const route = parseTripPath(path);
  const tripId = route?.tripId ?? null;

  // An invite is readable before signing in, so it is routed ahead of the
  // auth gate and outside the shell.
  if (inviteToken !== null) {
    return <InvitePage token={inviteToken} signedIn={account !== null} />;
  }

  if (!checked) {
    // Nothing at all until the session check is slow enough to notice; then the kit's spinner.
    return (
      <Deferred>
        <div className="grid min-h-dvh place-items-center">
          <Spinner label="Opening triptrack" />
        </div>
      </Deferred>
    );
  }

  if (account === null) {
    // Signed out, the root is the front page; anywhere else was a link into the
    // app, and what it needs is the sign-in page.
    if (path === "/") return <Landing />;
    return (
      <AuthScreen
        onSignedIn={(me) => enter(me).then(() => navigate("/"))}
      />
    );
  }

  const signOut = () => {
    void api.logout().then(() => {
      setAccount(null);
      setTrips([]);
      setTripsLoaded(false);
      navigate("/");
    });
  };

  const current = trips.find((trip) => trip.id === tripId);
  // Until a page names its own trail, the top bar says where the address is.
  const crumbs: Crumb[] =
    trail !== null && trail.path === path
      ? trail.crumbs
      : tripId === null
        ? [{ title: "Trips" }]
        : [{ title: "Trips", href: "/" }, { title: current?.name ?? "Trip", href: tripPath(tripId) }];
  return (
    <SidebarProvider storageKey="triptrack-sidebar">
      <Sidebar account={account} trips={trips} loaded={tripsLoaded} route={route} onNewTrip={() => setNewTripOpen(true)} onSignOut={signOut} />

      {/* The kit's inset is a container, so a page sizes itself to the room it really
          has: the window less the sidebar, whether that is open or not. */}
      <SidebarInset>
        <HeaderBar
          end={
            <>
              <Tooltip content="Jump to" shortcut="mod+k" side="bottom">
                <Button variant="ghost" size="icon-sm" aria-label="Jump to" onClick={() => setJumpOpen(true)}>
                  <Search />
                </Button>
              </Tooltip>
              <ThemeToggle />
              <Button variant="primary" size="sm" onClick={() => setNewTripOpen(true)}>
                <Plus />
                <span className="max-[23.75rem]:sr-only">New trip</span>
              </Button>
            </>
          }
        >
          <SidebarTrigger />
          <Breadcrumbs crumbs={crumbs} link={Link} />
        </HeaderBar>
        {/* Keyed by trip: each one rises in as it is opened, and moving between
            a trip's own pages keeps the trip loaded. */}
        <div key={tripId ?? "home"} className="mx-auto w-full max-w-[63.75rem] animate-rise-in @6xl:max-w-[68rem] @7xl:max-w-[74rem] px-5 pt-10 pb-24 sm:px-12 md:pt-14">
          <CrumbsContext value={setCrumbs}>
            {route !== null ? <TripLayout route={route} fresh={fresh === route.tripId} onTripChanged={loadTrips} /> : <TripsHome trips={trips} loaded={tripsLoaded} onNewTrip={() => setNewTripOpen(true)} />}
          </CrumbsContext>
        </div>
      </SidebarInset>

      <JumpTo open={jumpOpen} onOpenChange={setJumpOpen} trips={trips} tripId={tripId} />

      <NewTripDialog
        open={newTripOpen}
        onOpenChange={setNewTripOpen}
        onCreated={(trip) => {
          setFresh(trip.id);
          loadTrips();
          navigate(`/trips/${trip.id}`);
        }}
      />
    </SidebarProvider>
  );
}

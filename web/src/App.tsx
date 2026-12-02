import { useCallback, useEffect, useState } from "react";
import { Menu as MenuIcon, Plus } from "lucide-react";
import { api, type Account, type TripSummary } from "./api.ts";
import { AuthScreen } from "./AuthScreen.tsx";
import { InvitePage } from "./InvitePage.tsx";
import { Landing } from "./Landing.tsx";
import { NewTripDialog } from "./NewTripDialog.tsx";
import { SharedTrip } from "./SharedTrip.tsx";
import { Sidebar } from "./Sidebar.tsx";
import { TripDetail } from "./TripDetail.tsx";
import { TripsHome } from "./TripsHome.tsx";
import { navigate, usePath } from "./routing.ts";
import { cn } from "@/lib/utils.ts";
import { Sheet } from "@/components/sheet.tsx";
import { ThemeToggle } from "@/components/theme-toggle.tsx";
import { Button } from "@/ui/button.tsx";
import { Tooltip } from "@/ui/tooltip.tsx";

export function App() {
  const [account, setAccount] = useState<Account | null>(null);
  const [checked, setChecked] = useState(false);
  const [trips, setTrips] = useState<TripSummary[]>([]);
  const [newTripOpen, setNewTripOpen] = useState(false);
  /** The trip made a moment ago in this window: it opens on the first-day walkthrough. */
  const [fresh, setFresh] = useState<string | null>(null);
  // The sidebar is a column on a wide screen and a drawer on a phone, so "is it
  // showing" has two answers.
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const path = usePath();

  const loadTrips = useCallback(() => {
    api
      .trips()
      .then(setTrips)
      .catch(() => setTrips([]));
  }, []);

  useEffect(() => {
    // A 401 here is the ordinary signed-out case, not an error to surface.
    api
      .me()
      .then((me) => {
        setAccount(me);
        loadTrips();
      })
      .catch(() => setAccount(null))
      .finally(() => setChecked(true));
  }, [loadTrips]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "\\") {
        e.preventDefault();
        setSidebarOpen((open) => !open);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const shareToken = path.startsWith("/s/") ? path.slice("/s/".length) : null;
  const inviteToken = path.startsWith("/invite/") ? path.slice("/invite/".length) : null;

  // Public, and ahead of the auth gate: the whole point is that a reader
  // needs no account.
  if (shareToken !== null) return <SharedTrip token={shareToken} />;
  const tripId = path.startsWith("/trips/") ? path.slice("/trips/".length) : null;

  // An invite is readable before signing in, so it is routed ahead of the
  // auth gate and outside the shell.
  if (inviteToken !== null) {
    return <InvitePage token={inviteToken} signedIn={account !== null} />;
  }

  if (!checked) {
    // Nothing at all until the session check is slow enough to notice.
    return null;
  }

  if (account === null) {
    // Signed out, the root is the front page; anywhere else was a link into the
    // app, and what it needs is the sign-in page.
    if (path === "/") return <Landing />;
    return (
      <AuthScreen
        onSignedIn={(me) => {
          setAccount(me);
          loadTrips();
          navigate("/");
        }}
      />
    );
  }

  const signOut = () => {
    void api.logout().then(() => {
      setAccount(null);
      setTrips([]);
      navigate("/");
    });
  };

  const current = trips.find((trip) => trip.id === tripId);
  const sidebar = (onClose: () => void, onNavigate?: () => void) => (
    <Sidebar account={account} trips={trips} currentTripId={tripId} onNewTrip={() => setNewTripOpen(true)} onSignOut={signOut} onNavigate={onNavigate} onClose={onClose} />
  );

  return (
    <div className="flex h-dvh">
      {/* Wide screens: a column that collapses to nothing. */}
      <div className={cn("hidden shrink-0 overflow-hidden transition-[width] duration-150 ease-out-notion md:block", sidebarOpen ? "w-60" : "w-0")} inert={!sidebarOpen}>
        <div className="h-full w-60">{sidebar(() => setSidebarOpen(false))}</div>
      </div>

      <Sheet open={drawerOpen} onOpenChange={setDrawerOpen} title="Trips">
        {sidebar(
          () => setDrawerOpen(false),
          () => setDrawerOpen(false),
        )}
      </Sheet>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-11 shrink-0 items-center gap-1 px-3">
          <Tooltip content="Open sidebar" shortcut="⌘\" side="bottom">
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label="Open sidebar"
              // One button, two meanings: the drawer on a phone, the column otherwise.
              onClick={() => (window.matchMedia("(min-width: 768px)").matches ? setSidebarOpen(true) : setDrawerOpen(true))}
              className={cn("text-ink-secondary", sidebarOpen && "md:hidden")}
            >
              <MenuIcon />
            </Button>
          </Tooltip>
          <nav aria-label="Breadcrumb" className="flex min-w-0 items-center text-sm">
            {tripId === null ? (
              <span className="truncate px-1.5 py-0.5 text-ink-secondary">Trips</span>
            ) : (
              <>
                <button type="button" onClick={() => navigate("/")} className="truncate rounded-control px-1.5 py-0.5 transition-colors duration-100 hover:bg-tint-hover">
                  Trips
                </button>
                <span className="px-0.5 text-ink-tertiary">/</span>
                <span className="truncate px-1.5 py-0.5 text-ink-secondary">{current?.name ?? "Trip"}</span>
              </>
            )}
          </nav>
          <div className="ml-auto flex items-center gap-1 text-ink-secondary">
            <ThemeToggle />
            <Button variant="primary" size="sm" onClick={() => setNewTripOpen(true)}>
              <Plus />
              <span className="max-[23.75rem]:sr-only">New trip</span>
            </Button>
          </div>
        </header>

        {/* A container, so a page can size itself to the room it really has: the
            window less the sidebar, whether that is open or not. */}
        <main className="@container min-h-0 flex-1 overflow-y-auto">
          {/* Keyed by route: each page rises in as it is opened. */}
          <div key={tripId ?? "home"} className="mx-auto w-full max-w-[63.75rem] animate-rise-in px-5 pt-10 pb-24 sm:px-10 md:pt-14">
            {tripId !== null ? <TripDetail tripId={tripId} fresh={fresh === tripId} onTripChanged={loadTrips} /> : <TripsHome trips={trips} onNewTrip={() => setNewTripOpen(true)} />}
          </div>
        </main>
      </div>

      <NewTripDialog
        open={newTripOpen}
        onOpenChange={setNewTripOpen}
        onCreated={(trip) => {
          setFresh(trip.id);
          loadTrips();
          navigate(`/trips/${trip.id}`);
        }}
      />
    </div>
  );
}

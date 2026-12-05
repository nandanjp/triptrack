import { useEffect, useState } from "react";
import { api, type InvitePreview } from "./api.ts";
import { Link, navigate } from "./routing.ts";
import { TicketX } from "lucide-react";
import { Deferred } from "@/components/loading.tsx";
import { Wordmark } from "@/components/wordmark.tsx";
import { Button, EmptyState, FocusShell, Skeleton, SkeletonText } from "@kujoforall/paper-ui";

const UNAVAILABLE: Record<Exclude<InvitePreview["state"], "valid">, string> = {
  revoked: "The trip owner has revoked this invite. Ask them for a new link.",
  claimed: "This invite has already been used. If that was you, sign in instead.",
  expired: "This invite has expired. Ask the trip owner for a new link.",
};

export function InvitePage({ token, signedIn }: { token: string; signedIn: boolean }) {
  const [preview, setPreview] = useState<InvitePreview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api
      .previewInvite(token)
      .then(setPreview)
      .catch((e: unknown) => setError(e instanceof Error ? e.message : String(e)));
  }, [token]);

  return (
    // The kit's FocusShell: the mark, a way to the front page, and the one task.
    <FocusShell
      brand={
        <Link href="/" className="rounded-control">
          <Wordmark />
        </Link>
      }
    >
      {error !== null ? (
        <EmptyState
          icon={TicketX}
          title="This invite is not available"
          description="The link may be mistyped, or the invite was taken back. Ask the trip owner for a new one."
          action={
            <Button variant="secondary" asChild>
              <Link href="/">Go to triptrack</Link>
            </Button>
          }
        />
      ) : preview === null ? (
        <Deferred>
          <Skeleton className="h-10 w-3/4" />
          <SkeletonText lines={2} className="mt-3" />
        </Deferred>
      ) : preview.state !== "valid" ? (
        <EmptyState
          icon={TicketX}
          title="This invite is not available"
          description={UNAVAILABLE[preview.state]}
          action={
            <Button variant="secondary" asChild>
              <Link href="/">Go to triptrack</Link>
            </Button>
          }
        />
      ) : (
        <div className="animate-rise-in">
          <h1 className="text-title text-ink">Join {preview.tripName}</h1>
          <p className="mt-2 text-ink-secondary">
            You have been invited as <span className="text-ink">{preview.seatName}</span>. You will be able to see the itinerary and add to the shared costs.
          </p>

          {signedIn || preview.signedIn ? (
            <Button
              variant="primary"
              size="lg"
              className="mt-6"
              loading={busy}
              onClick={() => {
                setBusy(true);
                api
                  .acceptInvite(token)
                  .then(({ tripId }) => navigate(`/trips/${tripId}`))
                  .catch((e: unknown) => {
                    setError(e instanceof Error ? e.message : String(e));
                    setBusy(false);
                  });
              }}
            >
              Join as {preview.seatName}
            </Button>
          ) : (
            <>
              <Button variant="primary" size="lg" className="mt-6" asChild>
                <Link href="/">Sign in to join</Link>
              </Button>
              {/* The link survives sign-in: this path is still here afterwards. */}
              <p className="mt-3 text-sm text-ink-secondary">Come back to this link once you are signed in and the invite will still be here.</p>
            </>
          )}
        </div>
      )}
    </FocusShell>
  );
}
